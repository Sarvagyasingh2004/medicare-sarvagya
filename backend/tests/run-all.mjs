// npm run test:api
// Runs every API test suite against the running server (npm run dev).
// Before each suite the database is reset to the seed data, so suites don't
// affect each other; after the last one it is reset again for clean demo data.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = process.env.API_URL || 'http://localhost:4000/api';
const suites = ['appointments', 'medicines', 'prescriptions', 'orders', 'lab', 'reviews', 'dashboard', 'admin', 'security'];

try {
  await fetch(`${API}/health`);
} catch {
  console.error(`❌ API is not reachable at ${API}. Start it first with: npm run dev`);
  process.exit(1);
}

const resetDb = () => {
  const r = spawnSync('node', ['scripts/db-reset.js'], { cwd: root, encoding: 'utf8' });
  if (r.status !== 0) {
    console.error('❌ Database reset failed:\n', r.stdout, r.stderr);
    process.exit(1);
  }
};

const results = [];
for (const suite of suites) {
  console.log(`\n================ ${suite.toUpperCase()} ================`);
  resetDb();
  const r = spawnSync('node', [`tests/${suite}.api.test.mjs`], { cwd: root, stdio: 'inherit' });
  results.push({ suite, ok: r.status === 0 });
}
resetDb();

console.log('\n================ SUMMARY ================');
for (const { suite, ok } of results) console.log(`${ok ? '✅' : '❌'} ${suite}`);
console.log('(database reset to clean demo data)');
process.exit(results.every((r) => r.ok) ? 0 : 1);
