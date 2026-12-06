// Security checks: authentication, authorization, token tampering,
// input hardening, uploads and session rules.
// Run alone: node tests/security.api.test.mjs   (API must be running, fresh seed)
import fs from 'node:fs';
import path from 'node:path';
import jwt from 'jsonwebtoken';
import { env } from '../src/config/env.js';
import { REPORTS_DIR } from '../src/config/uploads.js';
import { B, call, check, assert, login, tokens, done } from './lib.mjs';

const t = await tokens();
const now = Math.floor(Date.now() / 1000);
const sign = (payload, opts = {}) => jwt.sign({ iat: now, exp: now + 3600, ...payload }, env.JWT_SECRET, { algorithm: 'HS256', ...opts });

console.log('\n--- 401: no token / bad tokens');
for (const [m, p] of [['GET', '/auth/me'], ['GET', '/appointments'], ['GET', '/orders'], ['GET', '/admin/users'], ['GET', '/lab-bookings/1/report'], ['GET', '/dashboard']]) {
  check(`no token ${m} ${p}`, await call(m, p), 401);
}
const priyaId = (await call('GET', '/auth/me', t.P)).data.id;
check('token signed with another secret', await call('GET', '/auth/me', jwt.sign({ id: 1, role: 'ADMIN' }, 'x'.repeat(40))), 401);
check('token with alg=none', await call('GET', '/auth/me', `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({ id: 1, role: 'ADMIN', iat: now })).toString('base64url')}.`), 401);
check('token signed with HS512 (algorithm is pinned to HS256)', await call('GET', '/auth/me', sign({ id: 1 }, { algorithm: 'HS512' })), 401);
check('expired token', await call('GET', '/auth/me', sign({ id: 1, iat: now - 7200, exp: now - 3600 })), 401, 'expired');
check('token for a user id that does not exist', await call('GET', '/auth/me', sign({ id: 99999 })), 401);
check('role claim in token cannot escalate (role is read from the DB)', await call('GET', '/admin/users', sign({ id: priyaId, role: 'ADMIN' })), 403);

console.log('\n--- 403: wrong role');
for (const [who, m, p] of [['P', 'GET', '/admin/users'], ['DR', 'POST', '/medicines'], ['PH', 'POST', '/prescriptions'], ['P', 'PATCH', '/orders/1/status'], ['DR', 'GET', '/doctors'], ['P', 'PATCH', '/lab-bookings/1/status']]) {
  check(`${who} ${m} ${p}`, await call(m, p, t[who], m === 'GET' ? undefined : {}), 403);
}

console.log('\n--- registration & profile hardening');
let r = await call('POST', '/auth/register', null, { name: 'Eve Example', email: `eve${now}@test.in`, password: 'eve12345', phone: '9876543210', role: 'ADMIN' });
assert('register with role=ADMIN still creates a PATIENT', r.status === 201 && r.data.user.role === 'PATIENT', `${r.status} ${r.data?.user?.role}`);
check('HTML in name is rejected', await call('POST', '/auth/register', null, { name: '<img src=x onerror=alert(1)>', email: `x${now}@test.in`, password: 'abc12345', phone: '9876543211' }), 400);
check("real names with accents and . ' - are accepted", await call('POST', '/auth/register', null, { name: "Zoë D'Souza-Rao Jr.", email: `zoe${now}@test.in`, password: 'abc12345', phone: '9876543212' }), 201);
await call('PATCH', '/auth/me', t.P, { role: 'ADMIN', email: 'admin@medicare.in' });
const me = (await call('GET', '/auth/me', t.P)).data;
assert('PATCH /auth/me ignores role and email', me.role === 'PATIENT' && me.email === 'priya@medicare.in', `${me.role} ${me.email}`);
const a = await call('POST', '/auth/login', null, { email: 'nobody@medicare.in', password: 'wrongpass1' });
const b = await call('POST', '/auth/login', null, { email: 'priya@medicare.in', password: 'wrongpass1' });
assert('same error for unknown email and wrong password (no account enumeration)', a.status === 401 && a.message === b.message, `"${a.message}" vs "${b.message}"`);

console.log('\n--- uploads: the file must really be what it says');
const upload = async (name, bytes, type) => {
  const form = new FormData();
  form.append('report', new Blob([bytes], { type }), name);
  const res = await fetch(`${B}/lab-bookings/6/report`, { method: 'POST', headers: { Authorization: `Bearer ${t.A}` }, body: form });
  return { status: res.status, ...(await res.json()) };
};
const before = fs.readdirSync(REPORTS_DIR).length;
check('program renamed to .pdf (wrong magic bytes)', await upload('report.pdf', Buffer.from('MZ\x90\x00 not a pdf'), 'application/pdf'), 400, 'does not match');
check('HTML file', await upload('x.html', Buffer.from('<script>alert(1)</script>'), 'text/html'), 400);
assert('rejected files are not left on disk', fs.readdirSync(REPORTS_DIR).length === before);
r = await upload('../../etc/passwd.pdf', Buffer.from('%PDF-1.4 real enough'), 'application/pdf');
assert('real PDF accepted, traversal name not used on disk', r.status === 200 && !fs.readdirSync(REPORTS_DIR).some((f) => f.includes('passwd')) && path.basename(r.data.reportUrl ?? '') !== 'passwd.pdf', `${r.status}`);

console.log('\n--- sessions');
const old = await login('vikas@medicare.in', 'patient123');
r = await call('PATCH', '/auth/change-password', old, { currentPassword: 'patient123', newPassword: 'changed123' });
assert('password change returns a fresh token', r.status === 200 && typeof r.data?.token === 'string');
check('old token stops working after the password change', await call('GET', '/auth/me', old), 401, 'password was changed');
check('the fresh token keeps working', await call('GET', '/auth/me', r.data.token), 200);
check('new password works for login', await call('POST', '/auth/login', null, { email: 'vikas@medicare.in', password: 'changed123' }), 200);
const users = (await call('GET', '/admin/users?search=sneha', t.A)).data;
const sneha = users[0];
await call('PATCH', `/admin/users/${sneha.id}/status`, t.A, { isActive: false });
check("deactivated user's existing token stops working", await call('GET', '/auth/me', t.SN), 401, 'deactivated');
check('deactivated user cannot log in', await call('POST', '/auth/login', null, { email: 'sneha@medicare.in', password: 'patient123' }), 403);
await call('PATCH', `/admin/users/${sneha.id}/status`, t.A, { isActive: true });

console.log('\n--- headers & errors');
const h = await fetch(`${B}/health`);
assert('no X-Powered-By header', !h.headers.get('x-powered-by'));
assert('X-Content-Type-Options: nosniff', h.headers.get('x-content-type-options') === 'nosniff');
const evil = await fetch(`${B}/health`, { headers: { Origin: 'https://evil.example' } });
assert('CORS does not allow unknown origins', !['*', 'https://evil.example'].includes(evil.headers.get('access-control-allow-origin')));
const bad = await fetch(`${B}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad json' });
const badText = await bad.text();
assert('malformed JSON -> 400 without a stack trace', bad.status === 400 && !badText.includes('node_modules'), `${bad.status}`);
check('injection text in search is just text', await call('GET', `/doctors?search=${encodeURIComponent("' OR 1=1--")}`, t.P), 200);
check('unknown sort value rejected', await call('GET', '/doctors?sort=rating;DROP TABLE users', t.P), 400);

done();
