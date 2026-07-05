const OFFICIAL_FETCH_TIMEOUT_MS = Number(process.env.OFFICIAL_FETCH_TIMEOUT_MS || 12_000);
const OFFICIAL_CACHE_TTL_MS = Number(process.env.OFFICIAL_CACHE_TTL_MS || 30 * 60 * 1000);
const OFFICIAL_USER_AGENT =
  process.env.OFFICIAL_USER_AGENT || 'ZAN-AI-OfficialLookup/0.1 (+https://example.kz)';

const LANG_PATH = {
  ru: 'rus',
  kk: 'kaz',
};

const ADILET_DOCS = {
  constitution: { docId: 'K950001000_', title: 'Конституция Республики Казахстан' },
  'civil-code': { docId: 'K940001000_', title: 'Гражданский кодекс РК' },
  'civil-code-2': { docId: 'K990000409_', title: 'Гражданский кодекс РК, особенная часть' },
  'labor-code': { docId: 'K1500000414', title: 'Трудовой кодекс РК' },
  'entrepreneurial-code': { docId: 'K1500000375', title: 'Предпринимательский кодекс РК' },
  'family-code': { docId: 'K1100000518', title: 'Кодекс о браке и семье РК' },
  'admin-code': { docId: 'K1400000235', title: 'Кодекс РК об административных правонарушениях' },
  'public-services': { docId: 'Z1300000088', title: 'Закон РК о государственных услугах' },
  'admin-procedure': { docId: 'K2000000350', title: 'Административный процедурно-процессуальный кодекс РК' },
  appeals: { docId: 'Z070000221_', title: 'Закон РК о порядке рассмотрения обращений' },
  'access-info': { docId: 'Z1500000401', title: 'Закон РК о доступе к информации' },
  advocacy: { docId: 'Z1800000176', title: 'Закон РК об адвокатской деятельности и юридической помощи' },
  police: { docId: 'Z1400000199', title: 'Закон РК о полиции' },
};

const PROFILE_DOCS = {
  safety: ['constitution', 'police', 'admin-procedure', 'appeals'],
  labor: ['constitution', 'labor-code'],
  govAppeal: ['constitution', 'appeals', 'admin-procedure', 'access-info'],
  family: ['constitution', 'family-code'],
  consumer: ['constitution', 'civil-code', 'civil-code-2', 'public-services'],
  general: ['constitution', 'civil-code', 'admin-procedure', 'advocacy'],
};

const AKORDA_MARKERS = [
  'акорда',
  'президент',
  'токаев',
  'указ',
  'послание',
  'реформа',
  'akorda',
  'president',
];

const cache = new Map();

const normalize = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const tokenize = (value) => normalize(value).split(/\s+/).filter((word) => word.length >= 3);

const isAllowedOfficialUrl = (url) => {
  try {
    const parsed = new URL(url);
    return ['adilet.zan.kz', 'akorda.kz', 'www.akorda.kz'].includes(parsed.hostname);
  } catch {
    return false;
  }
};

const fetchOfficialText = async (url) => {
  if (!isAllowedOfficialUrl(url)) throw new Error(`Blocked non-official URL: ${url}`);

  const cached = cache.get(url);
  if (cached && Date.now() - cached.savedAt < OFFICIAL_CACHE_TTL_MS) return cached.body;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), OFFICIAL_FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': OFFICIAL_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,text/plain',
        'Accept-Language': 'ru,kk',
      },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Official source HTTP ${response.status}`);
    const body = await response.text();
    cache.set(url, { body, savedAt: Date.now() });
    return body;
  } finally {
    clearTimeout(timer);
  }
};

const stripHtml = (html) =>
  String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<\/(p|div|li|h[1-6]|tr|article|section)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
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

const parseAdiletArticles = (text, language) => {
  const headingRe =
    language === 'kk'
      ? /^\s*([0-9]+(?:-[0-9]+)?)-бап\.?\s*(.*)$/gim
      : /^\s*Статья\s+([0-9]+(?:-[0-9]+)?)\s*\.?\s*(.*)$/gim;
  const matches = [...text.matchAll(headingRe)];
  const articles = [];

  for (let i = 0; i < matches.length; i += 1) {
    const match = matches[i];
    const articleNo = match[1];
    const title = (match[2] || '').trim();
    const start = match.index + match[0].length;
    const end = i + 1 < matches.length ? matches[i + 1].index : text.length;
    const body = text.slice(start, end).trim();
    if (body.length < 40) continue;
    articles.push({
      articleNo,
      articleNum: Number(articleNo.split('-')[0]) || 0,
      title,
      body,
    });
  }
  return articles;
};

const lexicalScore = (query, text) => {
  const terms = tokenize(query);
  if (terms.length === 0) return 0;
  const haystack = normalize(text);
  const hits = terms.reduce((score, term) => score + (haystack.includes(term) ? 1 : 0), 0);
  return hits / terms.length;
};

const adiletUrl = (doc, language) =>
  `https://adilet.zan.kz/${LANG_PATH[language] || 'rus'}/docs/${doc.docId}`;

const fetchAdiletRows = async ({ query, language, profile, limit }) => {
  const docIds = [...new Set(PROFILE_DOCS[profile] || PROFILE_DOCS.general)];
  const rows = [];

  await Promise.all(
    docIds.map(async (sourceId) => {
      const doc = ADILET_DOCS[sourceId];
      if (!doc) return;

      const sourceUrl = adiletUrl(doc, language);
      try {
        const html = await fetchOfficialText(sourceUrl);
        const text = stripHtml(html);
        const articles = parseAdiletArticles(text, language);
        for (const article of articles) {
          const title = [doc.title, article.title].filter(Boolean).join(' — ');
          const score = lexicalScore(query, `${title}\n${article.body}`);
          if (score <= 0) continue;
          rows.push({
            id: `official-adilet:${sourceId}:${language}:${article.articleNo}:0`,
            source_id: sourceId,
            doc_id: doc.docId,
            language,
            title,
            article_no: article.articleNo,
            article_num: article.articleNum,
            chunk_index: 0,
            text: article.body.slice(0, 3200),
            source_url: sourceUrl,
            vector_score: Math.max(0.01, score),
            bm25_score: score,
            official_live: true,
          });
        }
      } catch (error) {
        console.warn(`[ZAN AI] official Adilet lookup failed for ${sourceId}: ${error.message}`);
      }
    }),
  );

  return rows.sort((a, b) => b.bm25_score - a.bm25_score).slice(0, limit);
};

const extractOfficialLinks = (html) => {
  const links = [];
  const linkRe = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  for (const match of html.matchAll(linkRe)) {
    try {
      const url = new URL(match[1], 'https://www.akorda.kz').toString();
      if (!isAllowedOfficialUrl(url)) continue;
      if (links.includes(url)) continue;
      links.push(url);
    } catch {
      // Skip malformed links.
    }
  }
  return links.slice(0, 4);
};

const fetchAkordaRows = async ({ query, language, limit }) => {
  if (!AKORDA_MARKERS.some((marker) => normalize(query).includes(marker))) return [];

  const encoded = encodeURIComponent(query);
  const searchUrls = [
    `https://www.akorda.kz/${language === 'kk' ? 'kz' : 'ru'}/search?query=${encoded}`,
    `https://akorda.kz/${language === 'kk' ? 'kz' : 'ru'}/search?query=${encoded}`,
  ];

  const rows = [];
  for (const searchUrl of searchUrls) {
    try {
      const html = await fetchOfficialText(searchUrl);
      const links = extractOfficialLinks(html);
      for (const [index, link] of links.entries()) {
        const pageHtml = await fetchOfficialText(link);
        const text = stripHtml(pageHtml);
        const score = lexicalScore(query, text);
        if (score <= 0) continue;
        rows.push({
          id: `official-akorda:${language}:${index}:${Buffer.from(link).toString('base64url').slice(0, 16)}`,
          source_id: 'akorda',
          doc_id: link,
          language,
          title: 'Akorda.kz — официальный источник',
          article_no: 'official',
          article_num: 0,
          chunk_index: index,
          text: text.slice(0, 2200),
          source_url: link,
          vector_score: Math.max(0.01, score),
          bm25_score: score,
          official_live: true,
        });
      }
      if (rows.length > 0) break;
    } catch (error) {
      console.warn(`[ZAN AI] official Akorda lookup failed: ${error.message}`);
    }
  }

  return rows.sort((a, b) => b.bm25_score - a.bm25_score).slice(0, limit);
};

export async function retrieveOfficialWebContext({ query, language = 'ru', profile = 'general', limit = 6 }) {
  const [adiletRows, akordaRows] = await Promise.all([
    fetchAdiletRows({ query, language, profile, limit }),
    fetchAkordaRows({ query, language, limit: 2 }),
  ]);

  return [...adiletRows, ...akordaRows].slice(0, limit);
}
