// npm run db:dump
// Exports the whole database (schema + data) to database/medicare_dump.sql,
// the mandatory submission file. The reviewer restores it with ONE command:
//
//   createdb medicare && psql -d medicare -f database/medicare_dump.sql
//
// Makes the dump portable:
//   --no-owner / --no-privileges : tables get owned by whoever restores the dump
//                                   (your Mac username won't exist on their machine)
//   --clean --if-exists           : the dump drops existing tables first, so it can
//                                   be restored again over an existing database
//   strip \restrict / \unrestrict : psql meta-commands added by pg_dump 17.6+/18 that
//                                   older psql versions (15, 16) don't understand
//   strip SET transaction_timeout : a PostgreSQL 17+ setting that errors on 15/16
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from '../src/config/env.js';

const outFile = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../database/medicare_dump.sql'
);

const result = spawnSync(
  'pg_dump',
  ['--dbname', env.DATABASE_URL, '--no-owner', '--no-privileges', '--clean', '--if-exists', '--encoding=UTF8'],
  { encoding: 'utf8', maxBuffer: 200 * 1024 * 1024 }
);

if (result.error) {
  console.error('❌ Could not run pg_dump. Is PostgreSQL installed and pg_dump on your PATH?');
  console.error('  ', result.error.message);
  process.exit(1);
}
if (result.status !== 0) {
  console.error('❌ pg_dump failed:\n', result.stderr);
  process.exit(1);
}

const cleaned = result.stdout
  .split('\n')
  .filter((line) => !/^\\(un)?restrict\b/.test(line))
  .filter((line) => !/^SET transaction_timeout\b/.test(line))
  .join('\n');

const header = `-- MediCare database dump (schema + data)
-- Generated: ${new Date().toISOString()}
-- Restore:   createdb medicare && psql -d medicare -f database/medicare_dump.sql
-- Demo logins: admin@medicare.in/admin123 | dr.rao@medicare.in/doctor123 |
--              priya@medicare.in/patient123 | pharma@medicare.in/pharma123

`;

fs.writeFileSync(outFile, header + cleaned);
const sizeKb = (fs.statSync(outFile).size / 1024).toFixed(1);
console.log(`✅ Dump written to database/medicare_dump.sql (${sizeKb} KB)`);
