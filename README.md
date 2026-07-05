# ZAN AI

ZAN AI is an informational legal assistant for Kazakhstan law. It uses a React frontend, OpenAI models, Supabase/Postgres with pgvector, and official-source fallback for `adilet.zan.kz` and `akorda.kz`.

It is not a legal consultation and does not replace a lawyer.

## Stack

- React + Vite frontend
- Node.js API for local development
- Vercel Serverless Functions for hosting
- OpenAI Responses API and embeddings
- Supabase Postgres with pgvector
- Official legal corpus from `adilet.zan.kz`

## Local Setup

Copy `.env.example` to `.env` and fill the real values:

```env
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4.1-mini
OPENAI_EMBEDDING_MODEL=text-embedding-3-small

DATABASE_URL=
PGSSLMODE=require

VITE_RAG_BACKEND_URL=http://127.0.0.1:3001
RAG_BACKEND_URL=http://127.0.0.1:3001
```

Install and run:

```bash
npm install
npm run server
npm run dev
```

Frontend: `http://127.0.0.1:5173`  
Backend: `http://127.0.0.1:3001/api/health`

## Indexing Legal Corpus

Apply `server/schema.sql` in Supabase first, then run:

```bash
npm run fetch:adilet
npm run index:corpus
```

The generated `data/corpus/` folder is local indexing data and is ignored by git.

## Official Live Fallback

If Supabase does not return enough useful context, the backend can fetch extra context from official sources only:

- `adilet.zan.kz`
- `akorda.kz`

Configure with:

```env
OFFICIAL_WEB_FALLBACK=1
OFFICIAL_WEB_MIN_CONTEXT=5
OFFICIAL_FETCH_TIMEOUT_MS=12000
OFFICIAL_CACHE_TTL_MS=1800000
```

Live fallback is used for the current answer. It does not automatically persist new articles into Supabase.

## Vercel Deployment

This repository includes Vercel serverless endpoints:

- `/api/health`
- `/api/legal-answer`
- `/api/retrieve`

In Vercel, set Environment Variables:

```env
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4.1-mini
OPENAI_EMBEDDING_MODEL=text-embedding-3-small
DATABASE_URL=
PGSSLMODE=require
OFFICIAL_WEB_FALLBACK=1
```

Do not set `VITE_RAG_BACKEND_URL` on Vercel unless you intentionally use an external backend. Without it, the frontend calls same-origin `/api/...`.

Build settings:

- Build command: `npm run build`
- Output directory: `dist`

## Useful Commands

```bash
npm run build
npm run preview
npm run server
npm run fetch:adilet
npm run index:corpus
npm run test:cases
```

## Security

Never commit `.env`, API keys, logs, `node_modules`, `dist`, `.cache`, or downloaded corpus files. If an API key was shared in chat or committed accidentally, revoke it and create a new one.
