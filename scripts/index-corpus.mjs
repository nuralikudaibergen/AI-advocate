// Индексация data/corpus/*.json в Postgres + pgvector.
//
// Перед запуском:
//   1. примените server/schema.sql к базе;
//   2. задайте DATABASE_URL и OPENAI_API_KEY в .env;
//   3. скачайте корпус: node scripts/fetch-adilet.mjs.

import dotenv from 'dotenv';
import { readdir, readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { embedTexts } from '../src/lib/llmClient.js';
import { closePool, formatVector, getPool, searchConfigForLanguage } from '../server/db.mjs';

dotenv.config({ quiet: true });

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const CORPUS_DIR = resolve(ROOT, 'data', 'corpus');

const BATCH_SIZE = Number(process.env.RAG_INDEX_BATCH_SIZE || 8);
const MAX_CHARS = Number(process.env.RAG_CHUNK_MAX_CHARS || 3200);
const OVERLAP_CHARS = Number(process.env.RAG_CHUNK_OVERLAP_CHARS || 400);

const LANG_PATH = {
  ru: 'rus',
  kk: 'kaz',
};

const chunkText = (text) => {
  const clean = text.replace(/\s+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!clean) return [];
  if (clean.length <= MAX_CHARS) return [clean];

  const chunks = [];
  let cursor = 0;
  while (cursor < clean.length) {
    const hardEnd = Math.min(cursor + MAX_CHARS, clean.length);
    const slice = clean.slice(cursor, hardEnd);
    const paragraphBreak = slice.lastIndexOf('\n\n');
    const end = paragraphBreak > MAX_CHARS * 0.55 ? cursor + paragraphBreak : hardEnd;
    chunks.push(clean.slice(cursor, end).trim());
    if (end >= clean.length) break;
    cursor = Math.max(0, end - OVERLAP_CHARS);
  }
  return chunks.filter(Boolean);
};

const loadCorpusDocuments = async () => {
  const files = (await readdir(CORPUS_DIR)).filter((file) => file.endsWith('.json') && file !== '_index.json');
  const docs = [];
  for (const file of files) {
    const raw = await readFile(resolve(CORPUS_DIR, file), 'utf8');
    docs.push(JSON.parse(raw));
  }
  return docs;
};

const buildRows = (docs) => {
  const rows = [];
  for (const doc of docs) {
    for (const [language, payload] of Object.entries(doc.languages || {})) {
      if (!payload?.ok || !Array.isArray(payload.articles)) continue;
      const sourceUrl = payload.sourceUrl || `https://adilet.zan.kz/${LANG_PATH[language]}/docs/${doc.docId}`;
      for (const article of payload.articles) {
        const title = [doc[language === 'kk' ? 'titleKk' : 'titleRu'], article.title].filter(Boolean).join(' — ');
        const chunks = chunkText(article.body);
        chunks.forEach((chunk, chunkIndex) => {
          rows.push({
            sourceId: doc.id,
            docId: doc.docId,
            language,
            title,
            articleNo: article.articleNo,
            articleNum: article.article,
            chunkIndex,
            text: chunk,
            sourceUrl,
          });
        });
      }
    }
  }
  return rows;
};

const insertBatch = async (pool, batch) => {
  const embeddings = await embedTexts(batch.map((row) => `${row.title}\n\n${row.text}`));
  for (let i = 0; i < batch.length; i += 1) {
    const row = batch[i];
    await pool.query(
      `
        INSERT INTO legal_chunks (
          source_id, doc_id, language, title, article_no, article_num,
          chunk_index, text, source_url, embedding, search_vector, updated_at
        )
        VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10::extensions.vector,
          to_tsvector($11::regconfig, $8),
          now()
        )
        ON CONFLICT (source_id, language, article_no, chunk_index)
        DO UPDATE SET
          doc_id = EXCLUDED.doc_id,
          title = EXCLUDED.title,
          article_num = EXCLUDED.article_num,
          text = EXCLUDED.text,
          source_url = EXCLUDED.source_url,
          embedding = EXCLUDED.embedding,
          search_vector = EXCLUDED.search_vector,
          updated_at = now()
      `,
      [
        row.sourceId,
        row.docId,
        row.language,
        row.title,
        row.articleNo,
        row.articleNum,
        row.chunkIndex,
        row.text,
        row.sourceUrl,
        formatVector(embeddings[i]),
        searchConfigForLanguage(row.language),
      ],
    );
  }
};

const main = async () => {
  const docs = await loadCorpusDocuments();
  const rows = buildRows(docs);
  if (rows.length === 0) {
    throw new Error('Корпус пуст: нет data/corpus/*.json с ok=true и распарсенными статьями.');
  }

  const pool = getPool();
  let indexed = 0;
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = rows.slice(i, i + BATCH_SIZE);
    await insertBatch(pool, batch);
    indexed += batch.length;
    console.log(`indexed ${indexed}/${rows.length}`);
  }
  await closePool();
  console.log(`Готово: проиндексировано chunks: ${indexed}`);
};

main().catch(async (error) => {
  await closePool();
  console.error(error);
  process.exit(1);
});
