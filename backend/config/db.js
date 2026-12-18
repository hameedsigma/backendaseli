// config/db.js — mysql2/promise pool (tanpa ORM)
import mysql from 'mysql2/promise';
import { env } from './env.js';

export const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.database,
  connectionLimit: 10,
  waitForConnections: true,
  queueLimit: 0,
  // Dates come back as JS Date; we format in repositories when needed
  dateStrings: true,
  decimalNumbers: true,
});

/**
 * Verify database connectivity with a trivial prepared query.
 * @returns {Promise<{ok: boolean, latencyMs: number, error?: string}>}
 */
export async function testConnection() {
  const start = process.hrtime.bigint();
  try {
    await pool.execute('SELECT 1 AS ping');
    const latencyMs = Number(process.hrtime.bigint() - start) / 1_000_000;
    return { ok: true, latencyMs: Math.round(latencyMs * 10) / 10 };
  } catch (err) {
    return { ok: false, latencyMs: -1, error: err.code ?? err.message };
  }
}

/**
 * Run a unit of work inside a SQL transaction.
 * usage: withTransaction(async (conn) => { ... })
 */
export async function withTransaction(work) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (err) {
    try {
      await conn.rollback();
    } catch {
      /* connection already broken */
    }
    throw err;
  } finally {
    conn.release();
  }
}
