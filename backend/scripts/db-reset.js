// npm run db:reset
// Drops and recreates all tables (schema.sql), then loads demo data (seed.sql).
// Uses DATABASE_URL from backend/.env, so it works on any machine without psql.
//
// Because seed dates are relative to today, run this before recording the demo
// video so "Today's Queue" and the 7-day chart are filled.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { env } from '../src/config/env.js';

if (env.isProduction) {
  console.error('❌ Refusing to reset the database when NODE_ENV=production');
  process.exit(1);
}

const databaseDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../database');

async function run() {
  const client = new pg.Client({
    connectionString: env.DATABASE_URL,
    options: `-c TimeZone=${env.APP_TIMEZONE}`, // seed dates relative to India's "today"
  });
  await client.connect();
  client.on('notice', () => {}); // hide "table does not exist, skipping" notices

  try {
    for (const file of ['schema.sql', 'seed.sql']) {
      const sql = await fs.readFile(path.join(databaseDir, file), 'utf8');
      process.stdout.write(`▶ Running ${file} ... `);
      await client.query(sql); // a file with many statements runs in one call
      console.log('done');
    }

    const { rows } = await client.query(`
      SELECT (SELECT COUNT(*) FROM users)::INT        AS users,
             (SELECT COUNT(*) FROM doctors)::INT      AS doctors,
             (SELECT COUNT(*) FROM patients)::INT     AS patients,
             (SELECT COUNT(*) FROM appointments)::INT AS appointments,
             (SELECT COUNT(*) FROM medicines)::INT    AS medicines,
             (SELECT COUNT(*) FROM lab_tests)::INT    AS lab_tests`);
    console.log('✅ Database reset. Rows:', rows[0]);
    console.log('   Demo logins: admin@medicare.in/admin123, dr.rao@medicare.in/doctor123,');
    console.log('                priya@medicare.in/patient123, pharma@medicare.in/pharma123');
  } catch (err) {
    console.error('\n❌ Reset failed:', err.message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

run();
