// PostgreSQL connection pool (node-postgres).
//
// A "pool" keeps a few open connections and lends one to each query,
// instead of opening a new connection every time (which is slow).
import pg from 'pg';
import { env } from './env.js';

const { Pool, types } = pg;

// --- Type parsers: how Postgres values become JS values -------------
// BIGINT/BIGSERIAL (ids, counts) come back as strings by default -> make them numbers.
types.setTypeParser(20, (val) => parseInt(val, 10));
// NUMERIC (fees, prices) come back as strings by default -> make them numbers.
types.setTypeParser(1700, (val) => parseFloat(val));
// DATE: keep as plain 'YYYY-MM-DD' text. The default turns it into a JS Date
// at local midnight, which can shift the day by timezone (5 Dec -> 4 Dec).
types.setTypeParser(1082, (val) => val);

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 10, // at most 10 connections at the same time
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000, // under heavy load, fail fast instead of waiting forever for a free connection
  // Every connection uses the hospital's timezone, so CURRENT_DATE and
  // LOCALTIMESTAMP in SQL mean "today / now in India" (see APP_TIMEZONE).
  // statement_timeout: no single query may run longer than 10 s.
  options: `-c TimeZone=${env.APP_TIMEZONE} -c statement_timeout=10000`,
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

/**
 * Run one SQL query with parameters.
 * ALWAYS pass user input through `params` ($1, $2 ...) - never build SQL
 * with string concatenation. That is what prevents SQL injection.
 *
 *   const { rows } = await query('SELECT * FROM users WHERE id = $1', [id]);
 */
export const query = (text, params) => pool.query(text, params);

/**
 * Run several queries as ONE transaction: either all succeed or none do.
 * Used for things like "check stock -> reduce stock -> create order".
 *
 *   const order = await withTransaction(async (client) => {
 *     await client.query('UPDATE medicines SET stock = stock - $1 WHERE id = $2', [qty, id]);
 *     const { rows } = await client.query('INSERT INTO orders ... RETURNING *', [...]);
 *     return rows[0];
 *   });
 */
export async function withTransaction(callback) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release(); // give the connection back to the pool
  }
}

/**
 * Today's date in the hospital timezone, as 'YYYY-MM-DD'.
 * Asked from the DB (not JS `new Date()`) so it always matches CURRENT_DATE
 * used inside SQL queries.
 */
export async function getToday(client = pool) {
  const { rows } = await client.query('SELECT CURRENT_DATE AS today');
  return rows[0].today;
}

export async function checkDatabaseConnection() {
  const { rows } = await pool.query('SELECT NOW() AS now, current_database() AS db');
  return rows[0];
}
