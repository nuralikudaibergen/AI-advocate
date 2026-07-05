import { buildRagAnswer } from '../server/ragService.mjs';

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    response.status(405).json({ error: 'method-not-allowed' });
    return;
  }

  try {
    const { query, language = 'ru' } = request.body || {};
    if (!query || typeof query !== 'string') {
      response.status(400).json({ error: 'query is required' });
      return;
    }

    const result = await buildRagAnswer(query, language);
    response.status(200).json({ result });
  } catch (error) {
    console.error(error);
    response.status(503).json({
      error: 'rag-unavailable',
      message: error.message,
    });
  }
}
