// Скрипт-скрейпер для сбора корпуса НПА РК с adilet.zan.kz
// для информационно-справочного сервиса ZAN AI.
//
// Назначение:
//   - Скачать тексты Конституции + кодексов + профильных законов
//     (RU и KK) в виде структурированных JSON-файлов.
//   - Сохранить в data/corpus/ в формате, пригодном для RAG.
//
// Юридические ограничения:
//   - robots.txt запрещает массовый обход списков документов и архивов.
//     Мы НЕ обходим списки — каждый документ качается по прямому URL
//     из заранее известного перечня.
//   - Между запросами — пауза RATE_LIMIT_MS (по умолчанию 2 секунды).
//   - User-Agent содержит контактную почту, чтобы администраторы сайта
//     могли связаться при необходимости.
//
// ВНИМАНИЕ: тексты законов РК — общественное достояние. Скрипт
// предназначен для некоммерческого информационного сервиса. Для
// коммерческого использования свяжитесь с Министерством юстиции РК
// или ГП «Әділет» напрямую.

import { mkdir, writeFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const OUT_DIR = resolve(ROOT, 'data', 'corpus');
const CACHE_DIR = resolve(ROOT, '.cache', 'adilet');

const RATE_LIMIT_MS = Number(process.env.ADILET_RATE_LIMIT_MS || 2000);
const USER_AGENT = process.env.ADILET_USER_AGENT
  || 'ZAN-AI-Collector/0.1 (+mailto:contact@zan-ai.example.kz) Node.js';
const MAX_RETRIES = 3;
const TIMEOUT_MS = Number(process.env.ADILET_TIMEOUT_MS || 30_000);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Список актов из ТЗ (п. 3 «Источник данных»).
// ID — короткий ключ для имени файла, docId — внутренний id в adilet.zan.kz.
const DOCUMENTS = [
  { id: 'constitution', docId: 'K950001000_', titleRu: 'Конституция Республики Казахстан', titleKk: 'Қазақстан Республикасының Конституциясы' },
  { id: 'civil-code', docId: 'K940001000_', titleRu: 'Гражданский кодекс РК (общая часть)', titleKk: 'ҚР Азаматтық кодексі (жалпы бөлім)' },
  { id: 'civil-code-2', docId: 'K990000409_', titleRu: 'Гражданский кодекс РК (особенная часть)', titleKk: 'ҚР Азаматтық кодексі (ерекше бөлім)' },
  { id: 'labor-code', docId: 'K1500000414', titleRu: 'Трудовой кодекс РК', titleKk: 'ҚР Еңбек кодексі' },
  { id: 'entrepreneurial-code', docId: 'K1500000375', titleRu: 'Предпринимательский кодекс РК', titleKk: 'ҚР Кәсіпкерлік кодексі' },
  { id: 'family-code', docId: 'K1100000518', titleRu: 'Кодекс о браке и семье РК', titleKk: 'ҚР Неке және отбасы кодексі' },
  { id: 'admin-code', docId: 'K1400000235', titleRu: 'Кодекс РК об административных правонарушениях', titleKk: 'ҚР Әкімшілік құқық бұзушылық кодексі' },
  { id: 'public-services', docId: 'Z1300000088', titleRu: 'Закон РК о государственных услугах', titleKk: 'ҚР Мемлекеттік қызметтер туралы заңы' },
  { id: 'admin-procedure', docId: 'K2000000350', titleRu: 'Административный процедурно-процессуальный кодекс РК', titleKk: 'ҚР Әкімшілік рәсімдік-процестік кодексі' },
  { id: 'appeals', docId: 'Z070000221_', titleRu: 'Закон РК о порядке рассмотрения обращений физических и юридических лиц', titleKk: 'ҚР Жеке және заңды тұлғалардың өтініштерін қарау тәртібі туралы заңы' },
  { id: 'access-info', docId: 'Z1500000401', titleRu: 'Закон РК о доступе к информации', titleKk: 'ҚР Ақпаратқа қол жеткізу туралы заңы' },
  { id: 'advocacy', docId: 'Z1800000176', titleRu: 'Закон РК об адвокатской деятельности и юридической помощи', titleKk: 'ҚР Адвокаттық қызмет және заң көмегі туралы заңы' },
  { id: 'police', docId: 'Z1400000199', titleRu: 'Закон РК о полиции', titleKk: 'ҚР Полиция туралы заңы' },
];

// Коды статей зависят от версии законодательства. Указанные docId могут
// быть неверными — реальные коды нужно проверить по адресу страницы
// документа на adilet.zan.kz. Скрипт корректно обработает 404 и пометит
// такие документы в выводе.

const LANGS = [
  { code: 'ru', path: 'rus' },
  { code: 'kk', path: 'kaz' },
];

const fetchWithRetry = async (url) => {
  let lastError = null;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
      const response = await fetch(url, {
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Language': 'ru, kk',
        },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (response.status === 429 || response.status === 503) {
        // Бэк-офф при перегрузке.
        const backoff = RATE_LIMIT_MS * attempt * 2;
        console.warn(`  ↳ ${response.status}, backoff ${backoff}ms`);
        await sleep(backoff);
        continue;
      }
      if (!response.ok) {
        return { ok: false, status: response.status, body: null };
      }
      const body = await response.text();
      return { ok: true, status: 200, body };
    } catch (error) {
      lastError = error;
      console.warn(`  ↳ attempt ${attempt} failed: ${error.message}`);
      await sleep(RATE_LIMIT_MS * attempt);
    }
  }
  return { ok: false, status: 0, body: null, error: lastError };
};

const stripHtml = (html) =>
  html
    // Удаляем скрипты и стили целиком.
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    // Переносы строк перед блочными тегами.
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    // Удаляем остальные теги.
    .replace(/<[^>]+>/g, '')
    // Декодируем самые частые HTML-сущности.
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&laquo;/g, '«')
    .replace(/&raquo;/g, '»')
    .replace(/\s+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const parseArticles = (text, lang) => {
  // Заголовки статей на RU: «Статья 1.», «Статья 12-1.» и т. п.
  // На KK: «1-бап.», «12-1-бап.»
  const headingReRu = /^\s*Статья\s+([0-9]+(?:-[0-9]+)?)\s*\.?\s*(.*)$/gm;
  const headingReKk = /^\s*([0-9]+(?:-[0-9]+)?)-бап\.?\s*(.*)$/gm;
  const re = lang === 'kk' ? headingReKk : headingReRu;
  const articles = [];
  const matches = [...text.matchAll(re)];
  for (let i = 0; i < matches.length; i += 1) {
    const match = matches[i];
    const articleNo = match[1];
    const title = (match[2] || '').trim();
    const start = match.index + match[0].length;
    const end = i + 1 < matches.length ? matches[i + 1].index : text.length;
    const body = text.slice(start, end).trim();
    articles.push({
      article: Number(articleNo.split('-')[0]),
      articleNo,
      title,
      body,
    });
  }
  return articles;
};

const loadCache = async (key) => {
  const path = resolve(CACHE_DIR, `${key}.html`);
  if (existsSync(path)) {
    const stats = await stat(path);
    const ageMs = Date.now() - stats.mtimeMs;
    // Кэш живёт 24 часа. Для ежедневного обновления это норма.
    if (ageMs < 24 * 60 * 60 * 1000) {
      const { readFile } = await import('node:fs/promises');
      return readFile(path, 'utf8');
    }
  }
  return null;
};

const saveCache = async (key, body) => {
  const { mkdir: mkdirRaw, writeFile: writeFileRaw } = await import('node:fs/promises');
  await mkdirRaw(CACHE_DIR, { recursive: true });
  await writeFileRaw(resolve(CACHE_DIR, `${key}.html`), body, 'utf8');
};

const fetchDocument = async (doc, lang) => {
  const url = `https://adilet.zan.kz/${lang.path}/docs/${doc.docId}`;
  const cacheKey = `${doc.id}_${lang.code}`;

  let body = await loadCache(cacheKey);
  if (body) {
    console.log(`  [${lang.code}] cache hit`);
    return body;
  }

  console.log(`  [${lang.code}] GET ${url}`);
  const result = await fetchWithRetry(url);
  if (!result.ok) {
    console.warn(`  [${lang.code}] failed: status=${result.status}`);
    return null;
  }
  body = result.body;
  await saveCache(cacheKey, body);
  await sleep(RATE_LIMIT_MS);
  return body;
};

const processDocument = async (doc) => {
  console.log(`\n[${doc.id}] ${doc.titleRu}`);
  const result = { id: doc.id, titleRu: doc.titleRu, titleKk: doc.titleKk, docId: doc.docId, languages: {} };
  for (const lang of LANGS) {
    const html = await fetchDocument(doc, lang);
    if (!html) {
      result.languages[lang.code] = { ok: false };
      continue;
    }
    const text = stripHtml(html);
    const articles = parseArticles(text, lang.code);
    result.languages[lang.code] = {
      ok: true,
      sourceUrl: `https://adilet.zan.kz/${lang.path}/docs/${doc.docId}`,
      articleCount: articles.length,
      articles,
    };
    console.log(`  [${lang.code}] распарсено статей: ${articles.length}`);
  }
  return result;
};

const main = async () => {
  await mkdir(OUT_DIR, { recursive: true });
  await mkdir(CACHE_DIR, { recursive: true });

  const onlyArg = process.argv.find((arg) => arg.startsWith('--only='));
  const onlyIds = onlyArg ? onlyArg.replace('--only=', '').split(',') : null;

  const docs = onlyIds ? DOCUMENTS.filter((d) => onlyIds.includes(d.id)) : DOCUMENTS;
  const summary = [];

  for (const doc of docs) {
    try {
      const result = await processDocument(doc);
      const outPath = resolve(OUT_DIR, `${doc.id}.json`);
      await writeFile(outPath, JSON.stringify(result, null, 2), 'utf8');
      summary.push({
        id: doc.id,
        ru: result.languages.ru?.articleCount || 0,
        kk: result.languages.kk?.articleCount || 0,
        ok: !!(result.languages.ru?.ok || result.languages.kk?.ok),
      });
    } catch (error) {
      console.error(`[${doc.id}] ошибка: ${error.message}`);
      summary.push({ id: doc.id, ok: false, error: error.message });
    }
  }

  await writeFile(
    resolve(OUT_DIR, '_index.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), documents: summary }, null, 2),
    'utf8',
  );

  console.log('\n=== Итог ===');
  for (const row of summary) {
    const articles = row.ok ? `RU: ${row.ru}, KK: ${row.kk}` : (row.error || 'нет данных');
    console.log(`${row.id.padEnd(20)} ${articles}`);
  }
  console.log(`\nСохранено в ${OUT_DIR}`);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
