// API tests: admin management + CSV export. Run all suites with: npm run test:api
import { B, call, check, assert, tokens, login, done, ist } from './lib.mjs';
const { P, DR, PH, A } = await tokens();

console.log('--- ACCESS');
check('patient -> /admin/users', await call('GET', '/admin/users', P), 403);
check('doctor -> /admin/doctors', await call('GET', '/admin/doctors', DR), 403);
check('pharmacist -> /admin/patients', await call('GET', '/admin/patients', PH), 403);

console.log('--- USERS');
let r = check('list all users', await call('GET', '/admin/users', A), 200); console.log('    total', r.meta.total);
r = check('filter role=DOCTOR search "rao"', await call('GET', '/admin/users?role=DOCTOR&search=rao', A), 200);
assert('found Dr Rao with specialization', r.data[0]?.specialization === 'Cardiologist');

console.log('--- CREATE DOCTOR (only admin can, per the task)');
const newDoc = { name: 'Dr. Kavita Nair', email: 'dr.nair@medicare.in', password: 'doctor123', phone: '9810000099', specialization: 'Cardiologist', qualifications: 'MBBS, MD, DM', experienceYears: 7, consultationFee: 700, startTime: '09:00', endTime: '12:00', slotDurationMinutes: 30, weeklyOff: 0 };
check('validation: bad times + weak password', await call('POST', '/admin/doctors', A, { ...newDoc, password: 'abc', startTime: '12:00', endTime: '09:00' }), 400, 'Validation');
check('duplicate email', await call('POST', '/admin/doctors', A, { ...newDoc, email: 'DR.RAO@medicare.in' }), 409, 'already registered');
const d = check('admin adds Dr. Kavita Nair', await call('POST', '/admin/doctors', A, newDoc), 201, 'added as Cardiologist');
const docId = d.data.id;
const DN = await login('dr.nair@medicare.in', 'doctor123'); assert('new doctor can log in', Boolean(DN));
r = await call('GET', '/doctors?search=nair', P); assert('appears in patient search right away', r.meta.total === 1);
const slots = await call('GET', `/doctors/${docId}/slots?date=${ist(2)}`, P);
assert('her slots come from her timings (09:00-12:00, 30 min = 6 slots)', !slots.data.isWorkingDay || slots.data.slots.length === 6, `(${slots.data.slots.map((s) => s.time).join(' ')})`);

console.log('--- EDIT / DEACTIVATE DOCTOR (R9)');
r = check('change fee 700 -> 950', await call('PATCH', `/admin/doctors/${docId}`, A, { consultationFee: 950 }), 200);
r = await call('GET', `/doctors/${docId}`, P); assert('patient sees new fee immediately (no hard-coded data)', r.data.consultationFee === 950);
console.log('--- TIMINGS CHANGE vs BOOKED VISITS (R1/R2)');
// Dr Nair: 09:00-12:00, 30-min slots, off on Sunday. Book 09:30 on a working day.
const nairDay = new Date(`${ist(2)}T00:00:00Z`).getUTCDay() === 0 ? ist(3) : ist(2);
const nb = check('Priya books Dr Nair 09:30', await call('POST', '/appointments', P, { doctorId: docId, date: nairDay, slotTime: '09:30', reason: 'Checkup' }), 201);
check('20-min slots would strand 09:30 -> blocked', await call('PATCH', `/admin/doctors/${docId}`, A, { slotDurationMinutes: 20 }), 409, 'would not fit the new timings');
check('start at 10:00 would strand 09:30 -> blocked', await call('PATCH', `/admin/doctors/${docId}`, A, { startTime: '10:00' }), 409, 'would not fit');
check('doctor edits own timings the same way -> blocked', await call('PATCH', '/auth/me', DN, { slotDurationMinutes: 20 }), 409, 'would not fit');
check('15-min slots keep 09:30 on the grid -> allowed', await call('PATCH', `/admin/doctors/${docId}`, A, { slotDurationMinutes: 15 }), 200);
check('back to 30-min slots', await call('PATCH', `/admin/doctors/${docId}`, A, { slotDurationMinutes: 30 }), 200);
check('cancel the test booking', await call('PATCH', `/appointments/${nb.data.id}/cancel`, P), 200);
check('after cancelling, 20-min slots are allowed', await call('PATCH', `/admin/doctors/${docId}`, A, { slotDurationMinutes: 20 }), 200);
check('and back to 30', await call('PATCH', `/admin/doctors/${docId}`, A, { slotDurationMinutes: 30 }), 200);
check('end before existing start (DB check)', await call('PATCH', `/admin/doctors/${docId}`, A, { endTime: '08:00' }), 400, 'Start time must be before end time');
check('email taken by another user', await call('PATCH', `/admin/doctors/${docId}`, A, { email: 'priya@medicare.in' }), 409);
r = check('Dr Rao isAvailable=false', await call('PATCH', '/admin/doctors/1', A, { isAvailable: false }), 200, 'upcoming appointment');
console.log('    ', r.message);
r = await call('GET', '/doctors?search=rao', P); assert('Dr Rao hidden from search (R9)', r.meta.total === 0);
check('booking Dr Rao now fails (R9)', await call('POST', '/appointments', P, { doctorId: 1, date: ist(3), slotTime: '10:00', reason: 'Checkup' }), 400, 'not accepting');
check('Dr Rao isAvailable=true again', await call('PATCH', '/admin/doctors/1', A, { isAvailable: true }), 200);
r = check('admin doctor list incl. unavailable', await call('GET', '/admin/doctors?isAvailable=false', A), 200);
assert('only Dr Gupta is unavailable', r.data.length === 1 && r.data[0].name === 'Dr. Rajesh Gupta', `(${r.data.map((x) => x.name)})`);

console.log('--- PHARMACIST');
check('admin adds a pharmacist', await call('POST', '/admin/pharmacists', A, { name: 'Sunita Rawat', email: 'sunita@medicare.in', password: 'pharma123', phone: '9810000098' }), 201);
assert('pharmacist can log in', Boolean(await login('sunita@medicare.in', 'pharma123')));

console.log('--- PATIENTS');
r = check('list patients', await call('GET', '/admin/patients?search=priya', A), 200);
console.log('    ', JSON.stringify({ name: r.data[0].name, age: r.data[0].age, blood: r.data[0].bloodGroup, visits: r.data[0].totalAppointments, last: r.data[0].lastVisit }));
r = check('patient details + stats', await call('GET', '/admin/patients/1', A), 200); console.log('    stats', JSON.stringify(r.data.stats));
check('edit patient allergies', await call('PATCH', '/admin/patients/1', A, { allergies: 'Penicillin, Sulfa drugs' }), 200);
check('bad blood group', await call('PATCH', '/admin/patients/1', A, { bloodGroup: 'C+' }), 400);

console.log('--- ACTIVATE / DEACTIVATE');
r = check('deactivate Priya (user 14)', await call('PATCH', '/admin/users/14/status', A, { isActive: false }), 200, 'deactivated');
console.log('    ', r.message);
check('Priya cannot log in', await call('POST', '/auth/login', null, { email: 'priya@medicare.in', password: 'patient123' }), 403, 'deactivated');
check("Priya's old token stops working", await call('GET', '/auth/me', P), 401, 'deactivated');
r = await call('GET', '/appointments?patientId=1', A); assert('her history is kept (soft delete)', r.meta.total > 0, `(${r.meta.total} appointments)`);
check('reactivate Priya', await call('PATCH', '/admin/users/14/status', A, { isActive: true }), 200, 'activated');
check('admin cannot deactivate self', await call('PATCH', '/admin/users/1/status', A, { isActive: false }), 400, 'own account');
check('user 9999', await call('PATCH', '/admin/users/9999/status', A, { isActive: false }), 404);

console.log('--- CSV EXPORT');
for (const res of ['appointments', 'orders', 'patients', 'doctors']) {
  const x = await call('GET', `/admin/export/${res}`, A);
  const lines = x.raw.replace(/^﻿/, '').split('\r\n');
  assert(`export ${res}.csv`, x.status === 200 && x.headers.get('content-type').includes('text/csv') && /attachment; filename="medicare-/.test(x.headers.get('content-disposition')), `(${lines.length - 1} rows) header: ${lines[0].slice(0, 70)}...`);
}
const ranged = await call('GET', `/admin/export/appointments?dateFrom=${ist(0)}&dateTo=${ist(0)}`, A);
assert("date range: only today's appointments", ranged.raw.split('\r\n').length - 1 === 4, `(${ranged.headers.get('x-row-count')} rows)`);
check('unknown export', await call('GET', '/admin/export/passwords', A), 400);
check('patient export', await call('GET', '/admin/export/orders', P), 403);
// CSV injection protection
check('formula in a name is rejected outright', await call('PATCH', '/admin/patients/2', A, { name: '=cmd|calc' }), 400);
await call('PATCH', '/admin/patients/2', A, { allergies: '=cmd|calc' }); // a malicious text field that is exported
const pcsv2 = (await call('GET', '/admin/export/patients', A)).raw;
assert('formula-like cells are neutralised', pcsv2.includes("'=cmd|calc") && !/(^|,)=cmd/.test(pcsv2));
done();
