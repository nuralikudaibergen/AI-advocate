// RAG gateway for ZAN AI.
// The browser talks to VITE_RAG_BACKEND_URL locally, or same-origin /api on Vercel.
// OpenAI keys must stay on the backend in OPENAI_API_KEY.

import {
  buildLegalAnswer as localBuildLegalAnswer,
  findRelevantArticles as localFindRelevantArticles,
  analyzeDocument as localAnalyzeDocument,
  buildDocument as localBuildDocument,
} from './legalEngine.js';

const DEFAULT_BACKEND_TIMEOUT_MS = 30_000;

const stripTrailingSlash = (value) => value.replace(/\/+$/, '');

const readBackendUrl = () => {
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_RAG_BACKEND_URL) {
    return stripTrailingSlash(import.meta.env.VITE_RAG_BACKEND_URL);
  }
  if (typeof process !== 'undefined' && process.env?.RAG_BACKEND_URL) {
    return stripTrailingSlash(process.env.RAG_BACKEND_URL);
  }
  if (typeof window !== 'undefined') {
    return '';
  }
  return null;
};

const hasServerKey = () => (
  typeof process !== 'undefined' && !!process.env?.OPENAI_API_KEY
);

const normalizeAnswerResult = (result, fallback) => {
  if (!result || typeof result !== 'object') return fallback;
  return {
    type: result.type || fallback.type,
    title: result.title || fallback.title,
    shortAnswer: result.shortAnswer || '',
    explanation: result.explanation || '',
    answer: result.answer || result.explanation || fallback.answer,
    citations: Array.isArray(result.citations) ? result.citations : [],
    steps: Array.isArray(result.steps) ? result.steps : [],
    articles: Array.isArray(result.articles) ? result.articles : [],
    topic: result.topic || null,
  };
};

const postJson = async (backendUrl, path, payload) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEFAULT_BACKEND_TIMEOUT_MS);
  try {
    const response = await fetch(`${backendUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`RAG backend ${response.status}`);
    }
    return response.json();
  } finally {
    clearTimeout(timer);
  }
};

export function buildLegalAnswerFallback(query, language = 'ru') {
  return localBuildLegalAnswer(query, language);
}

export function findRelevantArticles(query, language = 'ru', limit = 4) {
  return localFindRelevantArticles(query, language, limit);
}

export async function retrieveRelevantArticles(query, language = 'ru', limit = 4) {
  const backendUrl = readBackendUrl();
  if (backendUrl === null) return localFindRelevantArticles(query, language, limit);

  try {
    const payload = await postJson(backendUrl, '/api/retrieve', { query, language, limit });
    return Array.isArray(payload.articles)
      ? payload.articles
      : localFindRelevantArticles(query, language, limit);
  } catch (error) {
    console.warn('[ZAN AI] RAG retrieve fallback:', error.message);
    return localFindRelevantArticles(query, language, limit);
  }
}

export async function buildLegalAnswer(query, language = 'ru') {
  const fallback = localBuildLegalAnswer(query, language);
  const backendUrl = readBackendUrl();
  if (fallback.type === 'empty') return fallback;

  if (backendUrl !== null) {
    try {
      const payload = await postJson(backendUrl, '/api/legal-answer', { query, language });
      return normalizeAnswerResult(payload.result, fallback);
    } catch (error) {
      console.warn('[ZAN AI] RAG answer fallback:', error.message);
      return fallback;
    }
  }

  return fallback;
}

export function analyzeDocument(text, language = 'ru') {
  return localAnalyzeDocument(text, language);
}

export function buildDocument(template, values, language = 'ru') {
  return localBuildDocument(template, values, language);
}

export function getRuntimeMode() {
  if (readBackendUrl() !== null) return 'backend';
  if (hasServerKey()) return 'server-key';
  return 'demo';
}
