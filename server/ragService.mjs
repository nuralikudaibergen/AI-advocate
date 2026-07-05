import { embedText, chatComplete } from '../src/lib/llmClient.js';
import { buildLegalAnswer as buildLocalLegalAnswer } from '../src/lib/legalEngine.js';
import { formatVector, getPool, searchConfigForLanguage } from './db.mjs';
import { retrieveOfficialWebContext } from './officialWebSearch.mjs';

const VECTOR_LIMIT = Number(process.env.RAG_VECTOR_LIMIT || 14);
const BM25_LIMIT = Number(process.env.RAG_BM25_LIMIT || 14);
const CONSTITUTION_LIMIT = Number(process.env.RAG_CONSTITUTION_LIMIT || 5);
const CONTEXT_LIMIT = Number(process.env.RAG_CONTEXT_LIMIT || 10);
const OFFICIAL_WEB_FALLBACK = process.env.OFFICIAL_WEB_FALLBACK !== '0';
const OFFICIAL_WEB_MIN_CONTEXT = Number(process.env.OFFICIAL_WEB_MIN_CONTEXT || 5);

const RU = {
  legalTitle: '\u041f\u0440\u0430\u0432\u043e\u0432\u043e\u0439 \u043e\u0440\u0438\u0435\u043d\u0442\u0438\u0440',
  noSourceTitle: '\u041d\u043e\u0440\u043c\u044b \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u044b',
  noSource:
    '\u0412 \u043f\u043e\u0434\u043a\u043b\u044e\u0447\u0435\u043d\u043d\u043e\u043c \u043a\u043e\u0440\u043f\u0443\u0441\u0435 \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u043e \u0434\u043e\u0441\u0442\u0430\u0442\u043e\u0447\u043d\u044b\u0445 \u043d\u043e\u0440\u043c \u0434\u043b\u044f \u0442\u043e\u0447\u043d\u043e\u0433\u043e \u043e\u0442\u0432\u0435\u0442\u0430. \u041e\u043f\u0438\u0448\u0438\u0442\u0435 \u0444\u0430\u043a\u0442\u044b: \u043a\u0442\u043e, \u0447\u0442\u043e \u0441\u0434\u0435\u043b\u0430\u043b, \u043a\u043e\u0433\u0434\u0430, \u0433\u0434\u0435 \u0438 \u043a\u0430\u043a\u043e\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442 \u043d\u0443\u0436\u0435\u043d.',
};

const KK = {
  legalTitle: '\u049a\u04b1\u049b\u044b\u049b\u0442\u044b\u049b \u0431\u0430\u0493\u0434\u0430\u0440',
  noSourceTitle: '\u041d\u043e\u0440\u043c\u0430\u043b\u0430\u0440 \u0442\u0430\u0431\u044b\u043b\u043c\u0430\u0434\u044b',
  noSource:
    '\u049a\u043e\u0441\u044b\u043b\u0493\u0430\u043d \u043a\u043e\u0440\u043f\u0443\u0441\u0442\u0430 \u043d\u0430\u049b\u0442\u044b \u0436\u0430\u0443\u0430\u043f \u04af\u0448\u0456\u043d \u0436\u0435\u0442\u043a\u0456\u043b\u0456\u043a\u0442\u0456 \u043d\u043e\u0440\u043c\u0430\u043b\u0430\u0440 \u0442\u0430\u0431\u044b\u043b\u043c\u0430\u0434\u044b. \u0424\u0430\u043a\u0442\u0456\u043b\u0435\u0440\u0434\u0456 \u0436\u0430\u0437\u044b\u04a3\u044b\u0437: \u043a\u0456\u043c, \u043d\u0435 \u0456\u0441\u0442\u0435\u0434\u0456, \u049b\u0430\u0448\u0430\u043d, \u049b\u0430\u0439\u0434\u0430 \u0436\u04d9\u043d\u0435 \u049b\u0430\u043d\u0434\u0430\u0439 \u043d\u04d9\u0442\u0438\u0436\u0435 \u043a\u0435\u0440\u0435\u043a.',
};

const normalizeQuery = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const hasAny = (normalized, markers) => markers.some((marker) => normalized.includes(marker));

const situationProfiles = [
  {
    name: 'safety',
    markers: [
      '\u0438\u0437\u0431\u0438\u043b',
      '\u0438\u0437\u0431\u0437\u0438\u043b',
      '\u043f\u043e\u0431\u0438\u043b',
      '\u0443\u0434\u0430\u0440\u0438\u043b',
      '\u043d\u0430\u043f\u0430\u043b',
      '\u043f\u043e\u0431\u043e\u0438',
      '\u0442\u0435\u043b\u0435\u0441\u043d',
      '\u043d\u0430\u0441\u0438\u043b',
      '\u0443\u0433\u0440\u043e\u0436',
      '\u0443\u0433\u0440\u043e\u0437',
      '\u0441\u043e\u049b\u0442\u044b',
      '\u04b1\u0440\u044b\u043f',
      '\u0437\u043e\u0440\u043b\u044b\u049b',
      '\u049b\u043e\u0440\u049b\u044b\u0442',
    ],
    ru:
      '\u0431\u0435\u0437\u043e\u043f\u0430\u0441\u043d\u043e\u0441\u0442\u044c \u0436\u0438\u0437\u043d\u044c \u0437\u0434\u043e\u0440\u043e\u0432\u044c\u0435 \u0434\u043e\u0441\u0442\u043e\u0438\u043d\u0441\u0442\u0432\u043e \u043f\u043e\u043b\u0438\u0446\u0438\u044f \u043e\u0440\u0433\u0430\u043d\u044b \u0432\u043d\u0443\u0442\u0440\u0435\u043d\u043d\u0438\u0445 \u0434\u0435\u043b \u0437\u0430\u044f\u0432\u043b\u0435\u043d\u0438\u0435 \u0441\u043e\u043e\u0431\u0449\u0435\u043d\u0438\u0435 \u043f\u0440\u0430\u0432\u043e \u043d\u0430 \u0437\u0430\u0449\u0438\u0442\u0443 \u0432\u0440\u0430\u0447 \u0442\u0440\u0430\u0432\u043c\u044b',
    kk:
      '\u049b\u0430\u0443\u0456\u043f\u0441\u0456\u0437\u0434\u0456\u043a \u04e9\u043c\u0456\u0440 \u0434\u0435\u043d\u0441\u0430\u0443\u043b\u044b\u049b \u049b\u0430\u0434\u0456\u0440-\u049b\u0430\u0441\u0438\u0435\u0442 \u043f\u043e\u043b\u0438\u0446\u0438\u044f \u04e9\u0442\u0456\u043d\u0456\u0448 \u0445\u0430\u0431\u0430\u0440\u043b\u0430\u043c\u0430 \u049b\u043e\u0440\u0493\u0430\u0443 \u0434\u04d9\u0440\u0456\u0433\u0435\u0440',
  },
  {
    name: 'labor',
    markers: [
      '\u0437\u0430\u0440\u043f\u043b\u0430\u0442',
      '\u0437\u0430\u0440\u0430\u0431\u043e\u0442',
      '\u0440\u0430\u0431\u043e\u0442\u043e\u0434\u0430\u0442\u0435\u043b',
      '\u0443\u0432\u043e\u043b',
      '\u0442\u0440\u0443\u0434\u043e\u0432',
      '\u043e\u0442\u043f\u0443\u0441\u043a',
      '\u0436\u04b1\u043c\u044b\u0441',
      '\u0436\u0430\u043b\u0430\u049b\u044b',
      '\u0435\u04a3\u0431\u0435\u043a',
    ],
    ru:
      '\u0442\u0440\u0443\u0434\u043e\u0432\u044b\u0435 \u043f\u0440\u0430\u0432\u0430 \u0442\u0440\u0443\u0434 \u0437\u0430\u0440\u043f\u043b\u0430\u0442\u0430 \u0440\u0430\u0431\u043e\u0442\u043e\u0434\u0430\u0442\u0435\u043b\u044c \u0443\u0432\u043e\u043b\u044c\u043d\u0435\u043d\u0438\u0435 \u0442\u0440\u0443\u0434\u043e\u0432\u043e\u0439 \u043a\u043e\u0434\u0435\u043a\u0441',
    kk:
      '\u0435\u04a3\u0431\u0435\u043a \u049b\u04b1\u049b\u044b\u049b\u0442\u0430\u0440\u044b \u0436\u04b1\u043c\u044b\u0441 \u0436\u0430\u043b\u0430\u049b\u044b \u0436\u04b1\u043c\u044b\u0441 \u0431\u0435\u0440\u0443\u0448\u0456 \u0435\u04a3\u0431\u0435\u043a \u043a\u043e\u0434\u0435\u043a\u0441\u0456',
  },
  {
    name: 'govAppeal',
    markers: [
      '\u0433\u043e\u0441\u043e\u0440\u0433\u0430\u043d',
      '\u0430\u043a\u0438\u043c\u0430\u0442',
      '\u043e\u0431\u0440\u0430\u0449\u0435\u043d',
      '\u0436\u0430\u043b\u043e\u0431',
      '\u0437\u0430\u044f\u0432\u043b\u0435\u043d',
      '\u043d\u0435 \u043e\u0442\u0432\u0435\u0447',
      '\u043c\u0435\u043c\u043e\u0440\u0433\u0430\u043d',
      '\u04e9\u0442\u0456\u043d\u0456\u0448',
      '\u0448\u0430\u0493\u044b\u043c',
    ],
    ru:
      '\u043e\u0431\u0440\u0430\u0449\u0435\u043d\u0438\u044f \u0432 \u0433\u043e\u0441\u043e\u0440\u0433\u0430\u043d\u044b \u0436\u0430\u043b\u043e\u0431\u0430 \u0430\u0434\u043c\u0438\u043d\u0438\u0441\u0442\u0440\u0430\u0442\u0438\u0432\u043d\u0430\u044f \u043f\u0440\u043e\u0446\u0435\u0434\u0443\u0440\u0430 \u0441\u0440\u043e\u043a \u043e\u0442\u0432\u0435\u0442 \u043e\u0431\u044f\u0437\u0430\u043d\u043d\u043e\u0441\u0442\u044c',
    kk:
      '\u043c\u0435\u043c\u043b\u0435\u043a\u0435\u0442\u0442\u0456\u043a \u043e\u0440\u0433\u0430\u043d \u04e9\u0442\u0456\u043d\u0456\u0448 \u0448\u0430\u0493\u044b\u043c \u04d9\u043a\u0456\u043c\u0448\u0456\u043b\u0456\u043a \u0440\u04d9\u0441\u0456\u043c \u0436\u0430\u0443\u0430\u043f \u043c\u0435\u0440\u0437\u0456\u043c',
  },
  {
    name: 'family',
    markers: [
      '\u0440\u0430\u0437\u0432\u043e\u0434',
      '\u0430\u043b\u0438\u043c\u0435\u043d\u0442',
      '\u0431\u0440\u0430\u043a',
      '\u0440\u0435\u0431\u0435\u043d',
      '\u0434\u0435\u0442',
      '\u043e\u043f\u0435\u043a',
      '\u0430\u0436\u044b\u0440\u0430\u0441',
      '\u0431\u0430\u043b\u0430',
      '\u043d\u0435\u043a\u0435',
    ],
    ru:
      '\u0441\u0435\u043c\u044c\u044f \u0431\u0440\u0430\u043a \u0440\u0430\u0437\u0432\u043e\u0434 \u0434\u0435\u0442\u0438 \u0430\u043b\u0438\u043c\u0435\u043d\u0442\u044b \u0441\u0435\u043c\u0435\u0439\u043d\u044b\u0439 \u043a\u043e\u0434\u0435\u043a\u0441',
    kk:
      '\u043e\u0442\u0431\u0430\u0441\u044b \u043d\u0435\u043a\u0435 \u0430\u0436\u044b\u0440\u0430\u0441\u0443 \u0431\u0430\u043b\u0430 \u0430\u043b\u0438\u043c\u0435\u043d\u0442 \u043e\u0442\u0431\u0430\u0441\u044b \u043a\u043e\u0434\u0435\u043a\u0441\u0456',
  },
  {
    name: 'consumer',
    markers: [
      '\u043c\u0430\u0433\u0430\u0437\u0438\u043d',
      '\u0442\u043e\u0432\u0430\u0440',
      '\u043f\u043e\u043a\u0443\u043f',
      '\u0432\u0435\u0440\u043d\u0443\u0442\u044c',
      '\u0433\u0430\u0440\u0430\u043d\u0442',
      '\u0443\u0441\u043b\u0443\u0433',
      '\u0442\u04b1\u0442\u044b\u043d\u0443\u0448\u044b',
      '\u0442\u0430\u0443\u0430\u0440',
      '\u049b\u044b\u0437\u043c\u0435\u0442',
    ],
    ru:
      '\u043f\u0440\u0430\u0432\u0430 \u043f\u043e\u0442\u0440\u0435\u0431\u0438\u0442\u0435\u043b\u0435\u0439 \u0442\u043e\u0432\u0430\u0440 \u0443\u0441\u043b\u0443\u0433\u0430 \u0432\u043e\u0437\u0432\u0440\u0430\u0442 \u043a\u0430\u0447\u0435\u0441\u0442\u0432\u043e \u043f\u0440\u0435\u0442\u0435\u043d\u0437\u0438\u044f',
    kk:
      '\u0442\u04b1\u0442\u044b\u043d\u0443\u0448\u044b \u049b\u04b1\u049b\u044b\u0493\u044b \u0442\u0430\u0443\u0430\u0440 \u049b\u044b\u0437\u043c\u0435\u0442 \u049b\u0430\u0439\u0442\u0430\u0440\u0443 \u0441\u0430\u043f\u0430 \u043d\u0430\u0440\u0430\u0437\u044b\u043b\u044b\u049b',
  },
];

const detectSituationProfile = (query) => {
  const normalized = normalizeQuery(query);
  return situationProfiles.find((profile) => hasAny(normalized, profile.markers))?.name || 'general';
};

const profileByName = (name) => situationProfiles.find((profile) => profile.name === name);

const profileSourceIds = {
  safety: ['police', 'admin-procedure', 'appeals'],
  labor: ['labor-code', 'labor'],
  govAppeal: ['appeals', 'admin-procedure', 'access-info'],
  family: ['family-code', 'marriage-family'],
  consumer: ['consumer-rights', 'civil-code', 'public-services'],
};

const constitutionExpansion = (language) =>
  language === 'kk'
    ? '\u049a\u0430\u0437\u0430\u049b\u0441\u0442\u0430\u043d \u0420\u0435\u0441\u043f\u0443\u0431\u043b\u0438\u043a\u0430\u0441\u044b\u043d\u044b\u04a3 \u041a\u043e\u043d\u0441\u0442\u0438\u0442\u0443\u0446\u0438\u044f\u0441\u044b \u0430\u0434\u0430\u043c \u049b\u04b1\u049b\u044b\u049b\u0442\u0430\u0440\u044b \u0431\u043e\u0441\u0442\u0430\u043d\u0434\u044b\u049b\u0442\u0430\u0440\u044b \u049b\u043e\u0440\u0493\u0430\u0443 \u0441\u043e\u0442\u049b\u0430 \u0436\u04af\u0433\u0456\u043d\u0443 \u0430\u0440-\u043d\u0430\u043c\u044b\u0441'
    : '\u041a\u043e\u043d\u0441\u0442\u0438\u0442\u0443\u0446\u0438\u044f \u0420\u0435\u0441\u043f\u0443\u0431\u043b\u0438\u043a\u0438 \u041a\u0430\u0437\u0430\u0445\u0441\u0442\u0430\u043d \u043f\u0440\u0430\u0432\u0430 \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u0430 \u0441\u0432\u043e\u0431\u043e\u0434\u044b \u0437\u0430\u0449\u0438\u0442\u0430 \u0441\u0443\u0434 \u0434\u043e\u0441\u0442\u043e\u0438\u043d\u0441\u0442\u0432\u043e \u0436\u0438\u0437\u043d\u044c \u0437\u0434\u043e\u0440\u043e\u0432\u044c\u0435';

const expandQueryForRetrieval = (query, language, profile) => {
  const profileExpansion = profileByName(profile)?.[language === 'kk' ? 'kk' : 'ru'] || '';
  return [query, constitutionExpansion(language), profileExpansion].filter(Boolean).join('\n');
};

const citationRe = /\[\u0441\u0442\.\s*([0-9]+(?:-[0-9]+)?)\]/gi;

const tokenize = (value) =>
  normalizeQuery(value)
    .split(/\s+/)
    .filter((word) => word.length >= 3);

const maxBy = (items, field) => Math.max(0.000001, ...items.map((item) => Number(item[field] || 0)));

const normalizeRows = (rows, scoreField) => {
  const maxScore = maxBy(rows, scoreField);
  return rows.map((row) => ({ ...row, [scoreField]: Number(row[scoreField] || 0) / maxScore }));
};

const lexicalScore = (query, row) => {
  const terms = tokenize(query);
  if (terms.length === 0) return 0;
  const haystack = normalizeQuery(`${row.title} ${row.text}`);
  const hits = terms.reduce((count, term) => count + (haystack.includes(term) ? 1 : 0), 0);
  return hits / terms.length;
};

const citationLabel = (articleNo) => `[\u0441\u0442. ${articleNo}]`;

const sourceBoost = (sources, row, amount) => (sources.includes(row.source_id) ? amount : 0);

const profileBoost = (profile, row) => {
  let boost = row.source_id === 'constitution' ? 0.22 : 0;
  const articleNo = String(row.article_no);

  if (profile === 'safety') {
    boost += sourceBoost(['police'], row, ['1', '4', '5', '6', '19'].includes(articleNo) ? 0.5 : 0.24);
    boost += sourceBoost(['admin-procedure', 'appeals'], row, 0.12);
  }
  if (profile === 'labor') boost += sourceBoost(['labor-code', 'labor'], row, 0.32);
  if (profile === 'govAppeal') boost += sourceBoost(['appeals', 'admin-procedure', 'access-info'], row, 0.32);
  if (profile === 'family') boost += sourceBoost(['family-code', 'marriage-family'], row, 0.32);
  if (profile === 'consumer') boost += sourceBoost(['consumer-rights', 'civil-code', 'public-services'], row, 0.28);

  return boost;
};

const mergeAndRerank = (query, vectorRows, bm25Rows, profile = 'general') => {
  const merged = new Map();
  for (const row of normalizeRows(vectorRows, 'vector_score')) {
    merged.set(row.id, { ...row, bm25_score: 0 });
  }
  for (const row of normalizeRows(bm25Rows, 'bm25_score')) {
    const existing = merged.get(row.id);
    merged.set(row.id, existing ? { ...existing, bm25_score: row.bm25_score } : { ...row, vector_score: 0 });
  }

  return [...merged.values()]
    .map((row) => {
      const lexical = lexicalScore(query, row);
      return {
        ...row,
        rerank_score:
          Number(row.vector_score || 0) * 0.52 +
          Number(row.bm25_score || 0) * 0.28 +
          lexical * 0.2 +
          profileBoost(profile, row),
      };
    })
    .sort((a, b) => b.rerank_score - a.rerank_score)
    .slice(0, CONTEXT_LIMIT);
};

const forceRowsIntoContext = (rankedRows, forcedRows, limit) => {
  const result = [];
  const seen = new Set();
  for (const row of [...forcedRows, ...rankedRows]) {
    if (!row || seen.has(row.id)) continue;
    seen.add(row.id);
    result.push(row);
    if (result.length >= limit) break;
  }
  return result;
};

const shouldUseOfficialWebFallback = (rows) => {
  if (!OFFICIAL_WEB_FALLBACK) return false;
  if (rows.length < OFFICIAL_WEB_MIN_CONTEXT) return true;
  const legalRows = rows.filter((row) => row.source_id !== 'constitution' && row.source_id !== 'akorda');
  return legalRows.length < 2;
};

const mapRowToArticle = (row) => ({
  key: `${row.source_id}:${row.language}:${row.article_no}:${row.chunk_index}`,
  article: Number(String(row.article_no).split('-')[0]),
  articleNo: row.article_no,
  titleRu: row.title,
  titleKk: row.title,
  textRu: row.text,
  textKk: row.text,
  plainRu: `${row.title}, ${citationLabel(row.article_no)}`,
  plainKk: `${row.title}, ${citationLabel(row.article_no)}`,
  keywordsRu: [row.source_id, row.doc_id, row.title].filter(Boolean),
  keywordsKk: [row.source_id, row.doc_id, row.title].filter(Boolean),
  sourceUrl: row.source_url,
});

const dedupeArticles = (rows) => {
  const seen = new Set();
  const articles = [];
  for (const row of rows) {
    if (!/^[0-9]+(?:-[0-9]+)?$/.test(String(row.article_no))) continue;
    const key = `${row.source_id}:${row.language}:${row.article_no}`;
    if (seen.has(key)) continue;
    seen.add(key);
    articles.push(mapRowToArticle(row));
  }
  return articles;
};

const parseJsonResponse = (text) => {
  const cleaned = text
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('LLM returned non-JSON output.');
  }
  return JSON.parse(cleaned.slice(start, end + 1));
};

const extractCitations = (result) => {
  const values = [
    result.shortAnswer,
    result.explanation,
    result.answer,
    ...(Array.isArray(result.steps) ? result.steps : []),
    ...(Array.isArray(result.citations) ? result.citations : []),
  ]
    .filter(Boolean)
    .join('\n');
  return [...values.matchAll(citationRe)].map((match) => citationLabel(match[1]));
};

const sanitizeCitationText = (value) =>
  typeof value === 'string'
    ? value.replace(/\[\u0441\u0442\.\s*([0-9]+(?:-[0-9]+)?)[^\]]*\]/gi, (_match, articleNo) =>
        citationLabel(articleNo),
      )
    : value;

const sanitizeResultCitations = (result) => ({
  ...result,
  shortAnswer: sanitizeCitationText(result.shortAnswer),
  explanation: sanitizeCitationText(result.explanation),
  answer: sanitizeCitationText(result.answer),
  citations: Array.isArray(result.citations) ? result.citations.map(sanitizeCitationText) : [],
  steps: Array.isArray(result.steps) ? result.steps.map(sanitizeCitationText) : [],
});

const noSourceResult = (language, articles = []) => {
  const text = language === 'kk' ? KK : RU;
  return {
    type: 'no-source',
    title: text.noSourceTitle,
    shortAnswer: text.noSource,
    explanation: text.noSource,
    answer: text.noSource,
    citations: [],
    steps: [],
    articles,
    topic: null,
  };
};

const validateCitations = (result, contextRows) => {
  const allowed = new Set(contextRows.map((row) => citationLabel(row.article_no)));
  const found = [...new Set(extractCitations(result))];
  if (found.length === 0) return { ok: false, reason: 'No citations in answer.' };
  const invalid = found.filter((label) => !allowed.has(label));
  if (invalid.length > 0) return { ok: false, reason: `Citations outside retrieved context: ${invalid.join(', ')}` };
  return { ok: true, citations: found };
};

const compactContextText = (text) => String(text || '').replace(/\s+/g, ' ').trim().slice(0, 2200);

const buildPrompt = ({ query, language, contextRows, profile }) => {
  const answerLanguage = language === 'kk' ? 'Kazakh' : 'Russian';
  const profileLine =
    profile === 'general'
      ? 'General legal question.'
      : `Detected user situation profile: ${profile}. Use this only to understand intent; do not force facts that the user did not state.`;
  const context = contextRows
    .map(
      (row, index) =>
        `[${index + 1}] ${row.title}\n` +
        `Document: ${row.source_id}; ${
          /^[0-9]+(?:-[0-9]+)?$/.test(String(row.article_no))
            ? `article: ${row.article_no}`
            : 'official source, not a legal article'
        }; source: ${row.source_url}${row.official_live ? '; retrieved live from official website' : ''}\n` +
        compactContextText(row.text),
    )
    .join('\n\n---\n\n');

  return `You are ZAN AI, a Kazakhstan legal information assistant.
Answer in ${answerLanguage}.

Task:
1. First understand the user's real-life situation or question.
2. Then use the retrieved legal context to explain which rights, duties, and practical steps follow from Kazakhstan law.
3. If Constitution of Kazakhstan context is available, start the legal reasoning from the constitutional principle, then connect it to the relevant code/law articles.
4. Do not use a canned answer. Build the answer for this exact question.
5. If the context is partial, still answer from the available norms and list what facts are missing. Return "no-source" only if the retrieved context truly cannot support any useful legal explanation.
6. For urgent violence, threats, or injury: begin with safety, 102/112, safe place, medical help, and evidence preservation, then explain the legal norms from context.
7. This is legal information, not a lawyer's consultation.

${profileLine}

Return strict JSON only:
{
  "type": "rag",
  "title": "short specific title",
  "shortAnswer": "direct answer with at least one citation like [ст. N]",
  "explanation": "plain-language legal reasoning with citations like [ст. N]",
  "answer": "complete answer for the user with citations like [ст. N]",
  "citations": ["[ст. N]"],
  "steps": ["practical step with a citation when it is a legal step"]
}

Citation rules:
- Use only citations that appear in the retrieved context article numbers.
- Citation format must be exactly [ст. N].
- Do not cite document names without an article citation.
- Akorda.kz context may be used only as additional official factual context. Do not cite Akorda rows as [ст. N], because they are not article-numbered legal norms.

Retrieved context:
${context}

User question:
${query}`;
};

const articleSelectSql = `
  SELECT id, source_id, doc_id, language, title, article_no, article_num, chunk_index, text, source_url,
         1 - (embedding <=> $1::extensions.vector) AS vector_score
  FROM legal_chunks
`;

export async function retrieveContext(query, language = 'ru', limit = CONTEXT_LIMIT) {
  const profile = detectSituationProfile(query);
  const retrievalQuery = expandQueryForRetrieval(query, language, profile);
  const pool = getPool();
  const queryVector = await embedText(retrievalQuery);
  const vector = formatVector(queryVector);
  const searchConfig = searchConfigForLanguage(language);

  const vectorSearch = pool.query(
    `
      ${articleSelectSql}
      WHERE language = $2 AND embedding IS NOT NULL
      ORDER BY ((embedding <=> $1::extensions.vector) + 0)
      LIMIT $3
    `,
    [vector, language, VECTOR_LIMIT],
  );

  const constitutionSearch = pool.query(
    `
      ${articleSelectSql}
      WHERE language = $2 AND source_id = 'constitution' AND embedding IS NOT NULL
      ORDER BY ((embedding <=> $1::extensions.vector) + 0)
      LIMIT $3
    `,
    [vector, language, CONSTITUTION_LIMIT],
  );

  const sourcesForProfile = profileSourceIds[profile] || [];
  const targetedSearch =
    sourcesForProfile.length > 0
      ? pool.query(
          `
            ${articleSelectSql}
            WHERE language = $2
              AND source_id = ANY($3)
              AND embedding IS NOT NULL
            ORDER BY ((embedding <=> $1::extensions.vector) + 0)
            LIMIT $4
          `,
          [vector, language, sourcesForProfile, 6],
        )
      : Promise.resolve({ rows: [] });

  const bm25Search = pool.query(
    `
      SELECT id, source_id, doc_id, language, title, article_no, article_num, chunk_index, text, source_url,
             ts_rank_cd(search_vector, plainto_tsquery($1::regconfig, $2)) AS bm25_score
      FROM legal_chunks
      WHERE language = $3
        AND search_vector @@ plainto_tsquery($1::regconfig, $2)
      ORDER BY bm25_score DESC
      LIMIT $4
    `,
    [searchConfig, retrievalQuery, language, BM25_LIMIT],
  );

  const [vectorResult, constitutionResult, targetedResult, bm25Result] = await Promise.all([
    vectorSearch,
    constitutionSearch,
    targetedSearch,
    bm25Search,
  ]);

  const vectorRows = [...vectorResult.rows, ...targetedResult.rows, ...constitutionResult.rows];
  const rankedRows = mergeAndRerank(`${query}\n${retrievalQuery}`, vectorRows, bm25Result.rows, profile);
  const forcedRows = [...constitutionResult.rows.slice(0, 2), ...targetedResult.rows.slice(0, 3)];
  const dbRows = forceRowsIntoContext(rankedRows, forcedRows, limit);

  if (!shouldUseOfficialWebFallback(dbRows)) return dbRows;

  const officialRows = await retrieveOfficialWebContext({
    query: retrievalQuery,
    language,
    profile,
    limit: Math.max(4, limit - dbRows.length + 4),
  });
  if (officialRows.length === 0) return dbRows;

  const officialRankedRows = mergeAndRerank(`${query}\n${retrievalQuery}`, [...officialRows, ...dbRows], [], profile);
  return forceRowsIntoContext(officialRankedRows, [...forcedRows, ...officialRows.slice(0, 3)], limit);
}

export async function buildRagAnswer(query, language = 'ru') {
  const guard = buildLocalLegalAnswer(query, language);
  if (['empty', 'out-of-scope'].includes(guard.type)) {
    return guard;
  }

  const profile = detectSituationProfile(query);
  const contextRows = await retrieveContext(query, language, CONTEXT_LIMIT);
  const articles = dedupeArticles(contextRows);
  if (contextRows.length === 0) {
    return noSourceResult(language, articles);
  }

  const prompt = buildPrompt({ query, language, contextRows, profile });
  const raw = await chatComplete(prompt);
  const parsed = parseJsonResponse(raw);
  const result = sanitizeResultCitations({
    type: parsed.type === 'no-source' ? 'no-source' : 'rag',
    title: parsed.title || (language === 'kk' ? KK.legalTitle : RU.legalTitle),
    shortAnswer: parsed.shortAnswer || '',
    explanation: parsed.explanation || '',
    answer: parsed.answer || parsed.explanation || parsed.shortAnswer || '',
    citations: Array.isArray(parsed.citations) ? parsed.citations : [],
    steps: Array.isArray(parsed.steps) ? parsed.steps : [],
    articles,
    topic: null,
  });

  if (result.type === 'no-source') {
    return { ...noSourceResult(language, articles), explanation: result.explanation || noSourceResult(language).explanation };
  }

  const validation = validateCitations(result, contextRows);
  if (!validation.ok) {
    console.warn(`[ZAN AI] citation validation failed: ${validation.reason}`);
    return noSourceResult(language, articles);
  }

  return { ...result, citations: validation.citations };
}

export async function retrieveArticles(query, language = 'ru', limit = 4) {
  const rows = await retrieveContext(query, language, limit);
  return dedupeArticles(rows).slice(0, limit);
}
