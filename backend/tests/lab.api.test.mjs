// API tests: lab module (catalogue, bookings, upload, protected download). Run all suites with: npm run test:api
import fs from 'node:fs';
import { B, call, check, assert, tokens, done, ist } from './lib.mjs';
const { P, R, SN, DR, DK, DM, A, PH } = await tokens();
const REPORTS = new URL('../uploads/reports/', import.meta.url);
const filesInReports = () => fs.readdirSync(REPORTS).length;

async function upload(id, token, content, type, name) {
  const fd = new FormData();
  if (content !== null) fd.append('report', new Blob([content], { type }), name);
  const r = await fetch(`${B}/lab-bookings/${id}/report`, { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body: fd });
  return { status: r.status, ...(await r.json()) };
}
async function download(id, token) {
  const r = await fetch(`${B}/lab-bookings/${id}/report`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  const ct = r.headers.get('content-type') || '';
  return { status: r.status, contentType: ct, disposition: r.headers.get('content-disposition'), ...(ct.includes('json') ? await r.json() : { bytes: (await r.arrayBuffer()).byteLength }) };
}

console.log('--- CATALOGUE');
let r = check('patient lists lab tests', await call('GET', '/lab-tests', P), 200); console.log('   ', r.data.map((t) => `${t.name} ₹${t.price}/${t.turnaroundHours}h`).join(' | '));
check('patient cannot add a test', await call('POST', '/lab-tests', P, { name: 'X-ray', price: 400, turnaroundHours: 4 }), 403);
const t = check('admin adds "Chest X-Ray"', await call('POST', '/lab-tests', A, { name: 'Chest X-Ray', description: 'PA view', price: 450, turnaroundHours: 6 }), 201);
check('duplicate name', await call('POST', '/lab-tests', A, { name: 'Chest X-Ray', price: 450, turnaroundHours: 6 }), 409, 'already exists');
check('admin deactivates it', await call('PATCH', `/lab-tests/${t.data.id}`, A, { isActive: false }), 200);
r = await call('GET', '/lab-tests?search=x-ray', P); assert('hidden from patients', r.meta.total === 0);

console.log('--- BOOKING');
const b = check('Priya books CBC for today', await call('POST', '/lab-bookings', P, { labTestId: 1, bookingDate: ist(0) }), 201, 'booked for');
check('same test same day again', await call('POST', '/lab-bookings', P, { labTestId: 1, bookingDate: ist(0) }), 409, 'already booked');
check('past date', await call('POST', '/lab-bookings', P, { labTestId: 2, bookingDate: ist(-1) }), 400, 'past');
check('40 days ahead', await call('POST', '/lab-bookings', P, { labTestId: 2, bookingDate: ist(40) }), 400, '30 days');
check('inactive test', await call('POST', '/lab-bookings', P, { labTestId: t.data.id }), 404);
const dr = check('Dr Rao orders Lipid Profile for Rahul (his patient) + links Rx', await call('POST', '/lab-bookings', DR, { labTestId: 2, patientId: 2, prescriptionId: undefined }), 201);
assert('orderedBy = Dr Rao', dr.data.orderedBy?.name === 'Dr. Arjun Rao');
check('Dr Mehta orders for Sneha (never seen her)', await call('POST', '/lab-bookings', DM, { labTestId: 1, patientId: 5 }), 403, 'own patients');
check('doctor without patientId', await call('POST', '/lab-bookings', DR, { labTestId: 1 }), 400, 'patientId');
check("Dr Rao links Dr Mehta's Rx #6 (Mohit)", await call('POST', '/lab-bookings', DR, { labTestId: 3, patientId: 4, prescriptionId: 6 }), 403, 'own prescriptions');
check('pharmacist cannot book', await call('POST', '/lab-bookings', PH, { labTestId: 1, patientId: 1 }), 403);

console.log('--- VIEW (R6)');
r = check('Priya lists her lab bookings', await call('GET', '/lab-bookings', P), 200);
assert("only Priya's", r.data.every((x) => x.patient.name === 'Priya Sharma'), `-> ${r.data.map((x) => `#${x.id} ${x.test.name}:${x.status}${x.reportDownloadUrl ? ' [download]' : ''}`).join(' | ')}`);
r = check('Dr Rao lists tests he ordered', await call('GET', '/lab-bookings', DR), 200);
assert('all ordered by Dr Rao', r.data.every((x) => x.orderedBy?.name === 'Dr. Arjun Rao'), `(${r.meta.total})`);
check("Priya opens Rahul's booking #3", await call('GET', '/lab-bookings/3', P), 403);
r = check('admin filters REPORT_READY', await call('GET', '/lab-bookings?status=REPORT_READY', A), 200); console.log('    ', r.meta.total, 'ready');

console.log('--- STATUS FLOW + REPORT UPLOAD (admin = lab staff)');
const before = filesInReports();
const BID = b.data.id; // Priya's CBC booked for today
check('sample for a FUTURE booking (#2, in 3 days)', await call('PATCH', '/lab-bookings/2/status', A, { status: 'SAMPLE_COLLECTED' }), 400, 'on or after');
check(`upload to a BOOKED test (#${BID}, sample not collected)`, await upload(BID, A, '%PDF-1.4 test', 'application/pdf', 'r.pdf'), 400, 'sample as collected');
assert('rejected file was deleted from disk', filesInReports() === before);
check(`admin: #${BID} BOOKED -> SAMPLE_COLLECTED (due today)`, await call('PATCH', `/lab-bookings/${BID}/status`, A, { status: 'SAMPLE_COLLECTED' }), 200);
check('move backwards / same status', await call('PATCH', `/lab-bookings/${BID}/status`, A, { status: 'SAMPLE_COLLECTED' }), 400, 'forward');
check('REPORT_READY without a file', await call('PATCH', `/lab-bookings/${BID}/status`, A, { status: 'REPORT_READY' }), 400, 'Upload the report');
check('patient changes status', await call('PATCH', `/lab-bookings/${BID}/status`, P, { status: 'SAMPLE_COLLECTED' }), 403);
check('upload a .txt file', await upload(BID, A, 'hello', 'text/plain', 'r.txt'), 400, 'PDF, PNG or JPG');
check('upload 6 MB file', await upload(BID, A, new Uint8Array(6 * 1024 * 1024), 'application/pdf', 'big.pdf'), 400, 'too large');
check('upload with no file', await upload(BID, A, null), 400, 'Attach the report');
check('patient uploads', await upload(BID, P, '%PDF-1.4', 'application/pdf', 'r.pdf'), 403);
assert('no stray files after failed uploads', filesInReports() === before, `(${filesInReports()} files)`);
const up = check(`admin uploads CBC report PDF for #${BID}`, await upload(BID, A, fs.readFileSync(new URL('sample-lab-report.pdf', REPORTS)), 'application/pdf', '../../etc/evil.pdf'), 200, 'REPORT_READY');
const newFile = fs.readdirSync(REPORTS).find((f) => f.startsWith(`lab-${BID}-`));
assert('saved with a generated safe name (not "../../etc/evil.pdf")', Boolean(newFile), `-> ${newFile}`);

console.log('--- DOWNLOAD (protected)');
let d = await download(BID, P); assert('Priya downloads her new report', d.status === 200 && d.contentType.includes('pdf') && d.bytes > 1000, `(${d.status} ${d.contentType} ${d.bytes} bytes, ${d.disposition})`);
d = await download(1, P); assert('Priya downloads seeded report #1', d.status === 200, `(${d.status})`);
d = await download(1, DR); assert('ordering doctor (Dr Rao) can download #1', d.status === 200);
d = await download(1, DK); assert('another doctor cannot', d.status === 403, `(${d.status} ${d.message})`);
d = await download(6, P); assert("Priya cannot download Ananya's report", d.status === 403, `(${d.status})`);
d = await download(5, SN); assert('report not ready yet -> 404', d.status === 404, `(${d.message})`);
d = await download(1, null); assert('no token -> 401', d.status === 401);
r = await fetch(B.replace('/api', '') + '/uploads/reports/sample-lab-report.pdf'); assert('reports are NOT public static files', r.status === 404, `(${r.status})`);
fs.unlinkSync(new URL(newFile, REPORTS)); // clean up the test upload
done();
