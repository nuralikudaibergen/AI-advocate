import { retrieveArticles } from '../server/ragService.mjs';

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    response.status(405).json({ error: 'method-not-allowed' });
    return;
  }

  try {
    const { query, language = 'ru', limit = 4 } = request.body || {};
    if (!query || typeof query !== 'string') {
      response.status(400).json({ error: 'query is required' });
      return;
    }

    const articles = await retrieveArticles(query, language, limit);
    response.status(200).json({ articles });
  } catch (error) {
    console.error(error);
    response.status(503).json({
      error: 'rag-unavailable',
      message: error.message,
    });
  }
}
