CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;

CREATE TABLE IF NOT EXISTS legal_chunks (
  id BIGSERIAL PRIMARY KEY,
  source_id TEXT NOT NULL,
  doc_id TEXT NOT NULL,
  language TEXT NOT NULL CHECK (language IN ('ru', 'kk')),
  title TEXT NOT NULL,
  article_no TEXT NOT NULL,
  article_num INTEGER,
  chunk_index INTEGER NOT NULL DEFAULT 0,
  text TEXT NOT NULL,
  source_url TEXT NOT NULL,
  embedding extensions.vector(1536) NOT NULL,
  search_vector tsvector NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (source_id, language, article_no, chunk_index)
);

CREATE INDEX IF NOT EXISTS legal_chunks_embedding_idx
  ON legal_chunks USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);

CREATE INDEX IF NOT EXISTS legal_chunks_search_idx
  ON legal_chunks USING GIN (search_vector);

CREATE INDEX IF NOT EXISTS legal_chunks_language_idx
  ON legal_chunks (language);
