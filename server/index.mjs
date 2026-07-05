import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRagAnswer, retrieveArticles } from './ragService.mjs';

dotenv.config({ quiet: true });

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const DIST_DIR = resolve(ROOT, 'dist');
const PORT = Number(process.env.PORT || 3001);

const app = express();

const corsOrigin = process.env.CORS_ORIGIN;
app.use(cors(corsOrigin ? { origin: corsOrigin.split(',').map((item) => item.trim()) } : undefined));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_request, response) => {
  response.json({ ok: true, service: 'zan-ai-rag' });
});

app.post('/api/retrieve', async (request, response, next) => {
  try {
    const { query, language = 'ru', limit = 4 } = request.body || {};
    if (!query || typeof query !== 'string') {
      response.status(400).json({ error: 'query is required' });
      return;
    }
    const articles = await retrieveArticles(query, language, limit);
    response.json({ articles });
  } catch (error) {
    next(error);
  }
});

app.post('/api/legal-answer', async (request, response, next) => {
  try {
    const { query, language = 'ru' } = request.body || {};
    if (!query || typeof query !== 'string') {
      response.status(400).json({ error: 'query is required' });
      return;
    }
    const result = await buildRagAnswer(query, language);
    response.json({ result });
  } catch (error) {
    next(error);
  }
});

if (existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get(/.*/, (_request, response) => {
    response.sendFile(resolve(DIST_DIR, 'index.html'));
  });
}

app.use((error, _request, response, _next) => {
  console.error(error);
  response.status(503).json({
    error: 'rag-unavailable',
    message: error.message,
  });
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`ZAN AI RAG backend listening on http://127.0.0.1:${PORT}`);
});
