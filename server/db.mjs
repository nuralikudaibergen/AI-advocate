import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config({ quiet: true });

const { Pool } = pg;

let pool = null;

export const VECTOR_DIMENSIONS = Number(process.env.RAG_VECTOR_DIMENSIONS || 1536);

export function getPool() {
  if (pool) return pool;
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL не задан. Укажите Postgres с pgvector в .env.');
  }
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.PGSSLMODE === 'require' ? { rejectUnauthorized: false } : undefined,
  });
  return pool;
}

export async function closePool() {
  if (!pool) return;
  await pool.end();
  pool = null;
}

export function formatVector(values) {
  if (!Array.isArray(values) || values.length !== VECTOR_DIMENSIONS) {
    throw new Error(`Ожидался embedding размерности ${VECTOR_DIMENSIONS}.`);
  }
  return `[${values.map((value) => Number(value).toFixed(8)).join(',')}]`;
}

export function searchConfigForLanguage(language) {
  return language === 'ru' ? 'russian' : 'simple';
}
