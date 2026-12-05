// API tests: dashboards for all 4 roles + the "no hard-coded data" rule. Run all suites with: npm run test:api
import { call, check, assert, tokens, done, ist } from './lib.mjs';
const { P, DR, PH, A } = await tokens();

const p = check('patient dashboard', await call('GET', '/dashboard', P), 200);
assert('patient: role + 4 KPI cards', p.data.role === 'PATIENT' && ['upcomingAppointments', 'activePrescriptions', 'labReportsReady', 'medicineSpendThisMonth'].every((k) => k in p.data.kpis), JSON.stringify(p.data.kpis));
assert('patient: next appointment is in the future', p.data.nextAppointment && p.data.nextAppointment.status === 'CONFIRMED');
assert('patient: recent visits show "REPORT_READY" for the Dr Rao visit', p.data.recentVisits.some((v) => v.displayStatus === 'REPORT_READY'));
assert('patient: only own data', p.data.recentVisits.every((v) => v.id) && p.data.nextAppointment.patient.name === 'Priya Sharma');

const d = check('doctor dashboard', await call('GET', '/dashboard', DR), 200);
assert("doctor: today's queue summary + next patient", d.data.today.total === 4 && d.data.today.nextPatient?.patient.name === 'Rahul Verma', JSON.stringify(d.data.today.nextPatient?.patient.name));
assert('doctor: 7-day chart has 7 points', d.data.charts.last7Days.length === 7);

const ph = check('pharmacist dashboard', await call('GET', '/dashboard', PH), 200);
assert('pharmacist: stock alert counts match seed (2 low, 1 out, 1 expired)', ph.data.kpis.lowStock === 2 && ph.data.kpis.outOfStock === 1 && ph.data.kpis.expired === 1);
assert('pharmacist: pending orders listed', ph.data.pendingOrders.length === ph.data.kpis.pendingOrders);

const a = check('admin dashboard', await call('GET', '/dashboard', A), 200);
const k = a.data.kpis;
assert('admin: KPIs', k.totalPatients === 6 && k.totalDoctors === 11 && k.todaysAppointments === 4, JSON.stringify({ p: k.totalPatients, d: k.totalDoctors, t: k.todaysAppointments }));
assert('admin: revenue total = consultations + medicines + lab', Math.abs(k.revenue.total - (k.revenue.consultations + k.revenue.medicines + k.revenue.labTests)) < 0.01, JSON.stringify(k.revenue));
assert('admin: 7-day bar chart has 7 days ending today', a.data.charts.appointmentsLast7Days.length === 7 && a.data.charts.appointmentsLast7Days[6].date === ist(0));
assert('admin: department donut + 6-month revenue line', a.data.charts.patientsByDepartment.length >= 6 && a.data.charts.revenueTrend.length === 6);
assert('admin: 3 tables', ['latestAppointments', 'lowStockMedicines', 'recentRegistrations'].every((t) => a.data.tables[t].length > 0));

console.log('--- GOLDEN RULE: change data -> dashboard changes');
// find Dr Mehta's next working day (from tomorrow) with a free slot
let day, free;
for (let i = 1; i <= 7 && !free; i++) {
  const s = (await call('GET', `/doctors/5/slots?date=${ist(i)}`, P)).data;
  free = s.slots.find((x) => x.status === 'AVAILABLE');
  day = ist(i);
}
const beforeUp = p.data.kpis.upcomingAppointments;
const booked = await call('POST', '/appointments', P, { doctorId: 5, date: day, slotTime: free.time, reason: 'Golden rule test' });
let p2 = (await call('GET', '/dashboard', P)).data.kpis.upcomingAppointments;
assert('booking -> patient "upcoming" +1', p2 === beforeUp + 1, `(${beforeUp} -> ${p2})`);
await call('PATCH', `/appointments/${booked.data.id}/cancel`, P);
p2 = (await call('GET', '/dashboard', P)).data.kpis.upcomingAppointments;
assert('cancel -> back to before', p2 === beforeUp, `(${p2})`);
const lowBefore = ph.data.kpis.lowStock;
await call('PATCH', '/medicines/1', PH, { stock: 3 });
const lowAfter = (await call('GET', '/dashboard', PH)).data.kpis.lowStock;
assert('set Paracetamol stock to 3 -> pharmacist low-stock +1', lowAfter === lowBefore + 1, `(${lowBefore} -> ${lowAfter})`);
check('no token', await call('GET', '/dashboard'), 401);
done();
