// Shared helpers for the API test files (fetch wrapper, assertions, demo logins).
export const B = process.env.API_URL || 'http://localhost:4000/api';
export const stats = { pass: 0, fail: 0 };
export const ist = (days = 0) => new Date(Date.now() + 5.5 * 3600e3 + days * 864e5).toISOString().slice(0, 10);
export async function call(method, path, token, body) {
  const r = await fetch(B + path, { method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) });
  const ct = r.headers.get('content-type') || '';
  return ct.includes('json') ? { status: r.status, ...(await r.json()) } : { status: r.status, raw: await r.text(), headers: r.headers };
}
export function check(name, res, status, msgPart) {
  const ok = res.status === status && (!msgPart || (res.message || '').includes(msgPart));
  ok ? stats.pass++ : stats.fail++;
  console.log(`${ok ? '✅' : '❌'} ${name} -> ${res.status} ${res.message || ''}${ok ? '' : `  (expected ${status} ${msgPart || ''}) ${JSON.stringify(res.errors || '')}`}`);
  return res;
}
export function assert(name, cond, detail = '') { cond ? stats.pass++ : stats.fail++; console.log(`${cond ? '✅' : '❌'} ${name} ${detail}`); }
export const login = async (e, p) => (await call('POST', '/auth/login', null, { email: e, password: p })).data.token;
export async function tokens() {
  return {
    P: await login('priya@medicare.in', 'patient123'), R: await login('rahul@medicare.in', 'patient123'),
    MO: await login('mohit@medicare.in', 'patient123'), SN: await login('sneha@medicare.in', 'patient123'),
    VI: await login('vikas@medicare.in', 'patient123'), AN: await login('ananya@medicare.in', 'patient123'),
    DR: await login('dr.rao@medicare.in', 'doctor123'), DK: await login('dr.kapoor@medicare.in', 'doctor123'),
    DM: await login('dr.mehta@medicare.in', 'doctor123'),
    A: await login('admin@medicare.in', 'admin123'), PH: await login('pharma@medicare.in', 'pharma123'),
  };
}
export const done = () => { console.log(`\n${stats.pass} passed, ${stats.fail} failed`); process.exit(stats.fail ? 1 : 0); };
