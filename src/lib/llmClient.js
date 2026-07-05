// Server-only OpenAI client for ZAN AI.
// Keep OPENAI_API_KEY on the Node backend. Never expose it as a VITE_* variable.

const OPENAI_API_BASE_URL = 'https://api.openai.com/v1';

const readApiKey = () => {
  if (typeof process !== 'undefined' && process.env?.OPENAI_API_KEY) {
    return process.env.OPENAI_API_KEY;
  }
  return null;
};

const readModelName = (fallback) => {
  if (typeof process !== 'undefined' && process.env?.OPENAI_MODEL) {
    return process.env.OPENAI_MODEL;
  }
  return fallback;
};

const readEmbeddingModelName = (fallback) => {
  if (typeof process !== 'undefined' && process.env?.OPENAI_EMBEDDING_MODEL) {
    return process.env.OPENAI_EMBEDDING_MODEL;
  }
  return fallback;
};

const apiUrl = (path) => {
  const baseUrl = typeof process !== 'undefined' && process.env?.OPENAI_BASE_URL
    ? process.env.OPENAI_BASE_URL
    : OPENAI_API_BASE_URL;
  return `${baseUrl.replace(/\/+$/, '')}${path}`;
};

const getApiKey = () => {
  const apiKey = readApiKey();
  if (!apiKey) {
    throw new Error(
      'OPENAI_API_KEY is not set. Add it to .env on the backend and restart the server.',
    );
  }
  return apiKey;
};

const postOpenAI = async (path, body) => {
  const response = await fetch(apiUrl(path), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${getApiKey()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`OpenAI ${response.status}: ${text.slice(0, 300)}`);
  }

  return response.json();
};

const extractResponseText = (payload) => {
  if (typeof payload.output_text === 'string' && payload.output_text.trim()) {
    return payload.output_text;
  }

  const chunks = [];
  for (const item of payload.output || []) {
    for (const content of item.content || []) {
      if (content.type === 'output_text' && typeof content.text === 'string') {
        chunks.push(content.text);
      }
    }
  }
  return chunks.join('\n').trim();
};

export const CHAT_MODEL_DEFAULT = 'gpt-4.1-mini';
export const EMBEDDING_MODEL_DEFAULT = 'text-embedding-3-small';
export const SYSTEM_INSTRUCTION =
  'You are ZAN AI, an informational reference service for legislation of the Republic of Kazakhstan. ' +
  'You are not a lawyer and do not provide legal advice. Answer only from the provided context excerpts. ' +
  'Do not invent articles, quotes, deadlines, procedures, or agency powers. Every legal conclusion must cite an article as [ст. N]. ' +
  'If the context does not answer the question, say that the connected corpus does not contain a direct norm. ' +
  'For criminal defense, complex tax disputes, international law, bankruptcy, court representation, and illegal schemes, refuse with: "Сервис не покрывает эту тему". ' +
  'Answer in the same language as the user question: Russian or Kazakh.';

export function getChatModel(overrides = {}) {
  return {
    model: overrides.model || readModelName(CHAT_MODEL_DEFAULT),
    systemInstruction: overrides.systemInstruction || SYSTEM_INSTRUCTION,
  };
}

export function getEmbeddingModel(overrides = {}) {
  return {
    model: overrides.model || readEmbeddingModelName(EMBEDDING_MODEL_DEFAULT),
  };
}

export async function embedText(text, overrides = {}) {
  const [embedding] = await embedTexts([text], overrides);
  return embedding;
}

export async function embedTexts(texts, overrides = {}) {
  const model = getEmbeddingModel(overrides);
  const payload = await postOpenAI('/embeddings', {
    model: model.model,
    input: texts,
  });

  return (payload.data || [])
    .sort((a, b) => a.index - b.index)
    .map((item) => item.embedding);
}

export async function chatComplete(prompt, overrides = {}) {
  const model = getChatModel(overrides);
  const payload = await postOpenAI('/responses', {
    model: model.model,
    instructions: model.systemInstruction,
    input: prompt,
    temperature: Number(process.env.OPENAI_TEMPERATURE || 0.2),
  });

  const text = extractResponseText(payload);
  if (!text) throw new Error('OpenAI returned an empty response.');
  return text;
}
