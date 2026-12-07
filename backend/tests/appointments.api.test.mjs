// API tests for the appointment rules (R1, R2, R3, R6, R9) - 56 checks.
//
// How to run (it changes data, so start from a fresh database):
//   1. npm run db:reset
//   2. npm run dev            (in one terminal)
//   3. npm run test:api       (in another terminal)
//   4. npm run db:reset       (afterwards, to get the clean demo data back)
//
// Includes a race test: 5 patients book the same slot at the same instant ->
// exactly 1 must succeed and 4 must get 409 "Slot already booked".
const B = process.env.API_URL || 'http://localhost:4000/api';
let pass = 0, fail = 0;
// dates in India time (the hospital timezone)
const ist = (days = 0) => { const d = new Date(Date.now() + 5.5 * 3600e3 + days * 864e5); return d.toISOString().slice(0, 10); };
const T = ist(0), TOM = ist(1), YEST = ist(-1), D2 = ist(2), D3 = ist(3);
// Dates are relative to today, so pick them from the calendar instead of assuming
// a weekday - the suite must pass whatever day it runs on.
const dow = (d) => new Date(`${d}T00:00:00Z`).getUTCDay(); // 0 = Sunday
const firstDay = (from, ok) => { for (let n = from; n < from + 14; n += 1) if (ok(ist(n))) return ist(n); return null; };
const SUN = firstDay(1, (d) => dow(d) === 0);                 // Dr Mehta / Dr Kapoor are off on Sundays
async function call(method, path, token, body) {
  const r = await fetch(B + path, { method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) });
  return { status: r.status, ...(await r.json()) };
}
function check(name, res, status, msgPart) {
  const ok = res.status === status && (!msgPart || (res.message || '').includes(msgPart));
  ok ? pass++ : fail++;
  console.log(`${ok ? '✅' : '❌'} ${name} -> ${res.status} ${res.message || ''}${ok ? '' : `  (expected ${status} ${msgPart || ''})`}`);
  return res;
}
const login = async (e, p) => (await call('POST', '/auth/login', null, { email: e, password: p })).data.token;
const P = await login('priya@medicare.in', 'patient123'), R = await login('rahul@medicare.in', 'patient123');
const AN = await login('ananya@medicare.in', 'patient123'), MO = await login('mohit@medicare.in', 'patient123');
const SN = await login('sneha@medicare.in', 'patient123'), VI = await login('vikas@medicare.in', 'patient123');
const DR = await login('dr.rao@medicare.in', 'doctor123'), DK = await login('dr.kapoor@medicare.in', 'doctor123');
const A = await login('admin@medicare.in', 'admin123'), PH = await login('pharma@medicare.in', 'pharma123');
// Seed appointment #20 (Priya, Dr Kapoor, ~+2d) moves a day if it lands on his Sunday off
const seeded20 = (await call('GET', '/appointments/20', A)).data;
const BK = firstDay(3, (d) => dow(d) !== 0 && d !== seeded20.date);   // main booking day (Kapoor works, no clash with #20)
const K2 = firstDay(2, (d) => dow(d) !== 0 && d !== seeded20.date);   // reschedule target for #20
// Time-of-day checks need a slot that has really passed today. Before the
// first slot of the day there is none, so those checks are skipped (not failed).
const nowHM = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(11, 16);
const todaySlots = (await call('GET', `/doctors/1/slots?date=${T}`, A)).data.slots;
const PASSED = todaySlots.find((sl) => sl.status === 'PAST')?.time;
const seeded1 = (await call('GET', '/appointments/1', A)).data;
const seeded1Passed = seeded1.slotTime < nowHM;
const skip = (name, why) => console.log(`⏭  ${name} (skipped: ${why})`);
console.log(`dates: today ${T}, booking day ${BK}, next Sunday ${SUN}, #20 moves to ${K2}\n--- BOOKING`);

const b1 = check('Priya books Dr Rao +3d 11:00', await call('POST', '/appointments', P, { doctorId: 1, date: BK, slotTime: '11:00', reason: 'Chest pain while walking' }), 201, 'Appointment confirmed');
const newId = b1.data?.id;
console.log('   ', JSON.stringify(b1.data).slice(0, 200));
check('R1 Rahul books the same slot', await call('POST', '/appointments', R, { doctorId: 1, date: BK, slotTime: '11:00', reason: 'BP check' }), 409, 'Slot already booked');
check('R1 Priya books same slot again', await call('POST', '/appointments', P, { doctorId: 1, date: BK, slotTime: '11:00', reason: 'again' }), 409, 'Slot already booked');
check('R3 Priya books Dr Kapoor at same time', await call('POST', '/appointments', P, { doctorId: 2, date: BK, slotTime: '11:00', reason: 'Skin rash' }), 409, 'already have an appointment');
check('R3 overlap: Dr Rao 11:00-11:30 blocks Dr Mehta 11:20 (20-min slots)', await call('POST', '/appointments', P, { doctorId: 5, date: BK, slotTime: '11:20', reason: 'Fever' }), 409, 'overlaps');
if (PASSED) check(`R2 slot already passed today (${PASSED})`, await call('POST', '/appointments', P, { doctorId: 1, date: T, slotTime: PASSED, reason: 'Checkup' }), 400, 'already passed');
else skip('R2 slot already passed today', `no free slot has passed yet at ${nowHM}`);
check('R2 past date', await call('POST', '/appointments', P, { doctorId: 1, date: YEST, slotTime: '11:00', reason: 'Checkup' }), 400, 'past date');
check('R2 weekly off (Dr Mehta, Sunday)', await call('POST', '/appointments', P, { doctorId: 5, date: SUN, slotTime: '10:00', reason: 'Fever' }), 400, 'weekly off');
check('R2 outside timings 15:00', await call('POST', '/appointments', P, { doctorId: 1, date: BK, slotTime: '15:00', reason: 'Checkup' }), 400, 'not a valid slot');
check('R2 off-grid 10:15', await call('POST', '/appointments', P, { doctorId: 1, date: BK, slotTime: '10:15', reason: 'Checkup' }), 400, 'not a valid slot');
check('R9 deactivated doctor', await call('POST', '/appointments', P, { doctorId: 12, date: BK, slotTime: '10:00', reason: 'Back pain' }), 400, 'not accepting');
check('doctor 999', await call('POST', '/appointments', P, { doctorId: 999, date: BK, slotTime: '10:00', reason: 'xyz' }), 404);
check('validation: no reason, bad time', await call('POST', '/appointments', P, { doctorId: 1, date: BK, slotTime: '25:00' }), 400, 'Validation');
check('doctor cannot book', await call('POST', '/appointments', DR, { doctorId: 1, date: BK, slotTime: '12:00', reason: 'xyz' }), 403);
check('admin without patientId', await call('POST', '/appointments', A, { doctorId: 1, date: BK, slotTime: '12:00', reason: 'Walk-in' }), 400, 'patientId is required');
const adm = check('admin books for Ananya', await call('POST', '/appointments', A, { doctorId: 1, date: BK, slotTime: '12:00', reason: 'Walk-in booking', patientId: 3 }), 201);

console.log('--- RACE: 5 patients book Dr Rao +3d 13:00 at the same instant');
const racers = [P, R, MO, SN, VI];
const results = await Promise.all(racers.map((t) => call('POST', '/appointments', t, { doctorId: 1, date: BK, slotTime: '13:00', reason: 'Race test' })));
const ok = results.filter((r) => r.status === 201).length, conflicts = results.filter((r) => r.status === 409).length;
const raceOk = ok === 1 && conflicts === 4; raceOk ? pass++ : fail++;
console.log(`${raceOk ? '✅' : '❌'} exactly one booking won: ${ok} x 201, ${conflicts} x 409 ->`, [...new Set(results.map((r) => r.message))].join(' | '));

console.log('--- LISTING & ACCESS (R6)');
const pl = check('Priya: all her appointments', await call('GET', '/appointments', P), 200);
const onlyHers = pl.data.every((a) => a.patient.name === 'Priya Sharma'); onlyHers ? pass++ : fail++;
console.log(`${onlyHers ? '✅' : '❌'} every row belongs to Priya (${pl.meta.total} total)`);
const up = check('Priya upcoming', await call('GET', '/appointments?scope=upcoming', P), 200);
console.log('    upcoming:', up.data.map((a) => `#${a.id} ${a.date} ${a.slotTime} ${a.doctor.name} canCancel=${a.canCancel}`).join(' | '));
const past = check('Priya past', await call('GET', '/appointments?scope=past&limit=3', P), 200);
console.log('    past:', past.data.map((a) => `#${a.id} ${a.date} ${a.status} rx=${a.prescriptionId}`).join(' | '), `(total ${past.meta.total})`);
check("Priya opens Rahul's appointment #1", await call('GET', '/appointments/1', P), 403);
check('Priya opens her own #5', await call('GET', '/appointments/5', P), 200);
const dl = check('Dr Rao: list', await call('GET', '/appointments?limit=50', DR), 200);
const onlyRao = dl.data.every((a) => a.doctor.name === 'Dr. Arjun Rao'); onlyRao ? pass++ : fail++;
console.log(`${onlyRao ? '✅' : '❌'} every row is Dr Rao's (${dl.meta.total} total)`);
check("Dr Rao opens Dr Kapoor's appointment #7", await call('GET', '/appointments/7', DR), 403);
check('pharmacist lists appointments', await call('GET', '/appointments', PH), 403);
const as = check('admin search "priya" upcoming', await call('GET', '/appointments?search=priya&scope=upcoming', A), 200);
console.log('    ', as.data.map((a) => `#${a.id} ${a.patient.name}`).join(', '));
check('admin filter status=CANCELLED', await call('GET', '/appointments?status=CANCELLED', A), 200);
check('appointment 99999', await call('GET', '/appointments/99999', A), 404);

console.log('--- CANCEL (R3)');
check('Priya cancels her new booking', await call('PATCH', `/appointments/${newId}/cancel`, P), 200, 'cancelled');
check('cancel it again', await call('PATCH', `/appointments/${newId}/cancel`, P), 400, 'already cancelled');
check('slot is free again -> Rahul books it', await call('POST', '/appointments', R, { doctorId: 1, date: BK, slotTime: '11:00', reason: 'BP check' }), 201);
check('cancel COMPLETED #5', await call('PATCH', '/appointments/5/cancel', P), 400, 'completed');
check('cancel NO_SHOW #11 (admin)', await call('PATCH', '/appointments/11/cancel', A), 400, 'no-show');
check("Priya cancels Vikas's #22", await call('PATCH', '/appointments/22/cancel', P), 403);
check('doctor tries to cancel', await call('PATCH', '/appointments/22/cancel', DR), 403);
if (seeded1Passed) check(`cancel today #1 whose time (${seeded1.slotTime}) passed (admin)`, await call('PATCH', '/appointments/1/cancel', A), 400, 'already passed');
else skip('cancel today #1 whose time passed', `#1 is at ${seeded1.slotTime}, it is only ${nowHM}`);

console.log('--- RESCHEDULE');
check('Priya #20 (Dr Kapoor +2d 11:00) -> 11:30', await call('PATCH', '/appointments/20/reschedule', P, { date: K2, slotTime: '11:30' }), 200, 'rescheduled');
check('same slot again', await call('PATCH', '/appointments/20/reschedule', P, { date: K2, slotTime: '11:30' }), 400, 'different');
check('to Sunday (Kapoor weekly off)', await call('PATCH', '/appointments/20/reschedule', P, { date: SUN, slotTime: '11:30' }), 400, 'weekly off');
check('reschedule COMPLETED #5', await call('PATCH', '/appointments/5/reschedule', P, { date: BK, slotTime: '10:30' }), 400, 'completed');
check("Mohit's #24 with deactivated Dr Gupta", await call('PATCH', '/appointments/24/reschedule', MO, { date: BK, slotTime: '11:30' }), 400, 'not accepting');
check('Rahul #21 into a booked slot', await call('PATCH', '/appointments/21/reschedule', R, { date: BK, slotTime: '12:00' }), 400);
check('Vikas #22 (Dr Rao tomorrow 10:00) -> +3d 12:00 (booked by Ananya)', await call('PATCH', '/appointments/22/reschedule', VI, { date: BK, slotTime: '12:00' }), 409, 'Slot already booked');

console.log("--- DOCTOR: TODAY'S QUEUE + STATUS");
const q = check("Dr Rao's queue today", await call('GET', '/appointments/queue', DR), 200);
console.log('    ', JSON.stringify(q.data.summary), q.data.queue.map((x) => `${x.queueNumber}. ${x.slotTime} ${x.patient.name} (${x.patient.age}y, allergies: ${x.patient.allergies ?? '-'}) ${x.status}`).join(' | '));
check('Dr Rao marks #1 COMPLETED', await call('PATCH', '/appointments/1/status', DR, { status: 'COMPLETED' }), 200, 'completed');
check('mark #1 again', await call('PATCH', '/appointments/1/status', DR, { status: 'NO_SHOW' }), 400, 'already completed');
// No-show only once the slot has started (#2 is today 10:30)
const seeded2 = (await call('GET', '/appointments/2', A)).data;
if (seeded2.slotTime < nowHM) check('Dr Rao marks #2 NO_SHOW', await call('PATCH', '/appointments/2/status', DR, { status: 'NO_SHOW' }), 200, 'no-show');
else check(`#2 NO_SHOW before its slot (${seeded2.slotTime}) refused`, await call('PATCH', '/appointments/2/status', DR, { status: 'NO_SHOW' }), 400, 'before the slot time');
check('Dr Rao marks tomorrow #22', await call('PATCH', '/appointments/22/status', DR, { status: 'COMPLETED' }), 400, 'future');
check("Dr Kapoor marks Dr Rao's #3", await call('PATCH', '/appointments/3/status', DK, { status: 'COMPLETED' }), 403);
check('patient marks status', await call('PATCH', '/appointments/3/status', P, { status: 'COMPLETED' }), 403);
check('bad status value', await call('PATCH', '/appointments/3/status', DR, { status: 'CANCELLED' }), 400);
const q2 = check('queue after updates', await call('GET', '/appointments/queue', DR), 200);
console.log('    ', JSON.stringify(q2.data.summary));
check('admin queue without doctorId', await call('GET', '/appointments/queue', A), 400, 'doctorId');
check('admin queue doctorId=1 tomorrow', await call('GET', `/appointments/queue?doctorId=1&date=${TOM}`, A), 200);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
