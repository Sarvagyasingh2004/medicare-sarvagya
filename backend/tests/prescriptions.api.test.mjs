// API tests: prescriptions module. Run all suites with: npm run test:api
import { call, check, assert, tokens, done } from './lib.mjs';
const { P, R, DR, DK, DM, A, PH } = await tokens();
const items = [
  { medicineId: 19, dose: '75 mg', frequency: '0-0-1', duration: '30 days', quantity: 30, instructions: 'After dinner' },
  { medicineId: 9, dose: '5 mg', frequency: '1-0-0', duration: '30 days', quantity: 30 },
];
console.log('--- CREATE (R5)');
check('Rx for CONFIRMED visit #1 (not completed yet)', await call('POST', '/prescriptions', DR, { appointmentId: 1, items }), 400, 'completed visit');
check('Dr Rao marks #1 completed', await call('PATCH', '/appointments/1/status', DR, { status: 'COMPLETED' }), 200);
check("R5 Dr Rao writes Rx for Dr Iyer's visit #12", await call('POST', '/prescriptions', DR, { appointmentId: 12, items }), 403, 'own patients');
check('appointment 9999', await call('POST', '/prescriptions', DR, { appointmentId: 9999, items }), 404);
check('#5 already has Rx #1', await call('POST', '/prescriptions', DR, { appointmentId: 5, items }), 409, 'already exists');
check('patient cannot write', await call('POST', '/prescriptions', P, { appointmentId: 1, items }), 403);
check('pharmacist cannot write', await call('POST', '/prescriptions', PH, { appointmentId: 1, items }), 403);
check('no medicines', await call('POST', '/prescriptions', DR, { appointmentId: 1, items: [] }), 400, 'Validation');
check('same medicine twice', await call('POST', '/prescriptions', DR, { appointmentId: 1, items: [items[0], items[0]] }), 400, 'Validation');
check('qty 0 + missing dose', await call('POST', '/prescriptions', DR, { appointmentId: 1, items: [{ medicineId: 1, frequency: '1-0-1', duration: '3 days', quantity: 0 }] }), 400, 'Validation');
check('medicine #999 does not exist', await call('POST', '/prescriptions', DR, { appointmentId: 1, items: [{ ...items[0], medicineId: 999 }] }), 400, 'not valid');
const created = check('Dr Rao writes Rx for #1 + orders 2 lab tests', await call('POST', '/prescriptions', DR, { appointmentId: 1, notes: 'Stable angina. Low-salt diet. Walk 30 min daily.', items, labTestIds: [2, 1] }), 201, 'lab test');
const rxId = created.data.id;
console.log('   ', JSON.stringify({ id: rxId, doctor: created.data.doctor.name, patient: created.data.patient, meds: created.data.medicines.map((m) => m.name), labs: created.data.labTests.map((l) => `${l.name}:${l.status}`) }));
check('saving the same Rx again (double click)', await call('POST', '/prescriptions', DR, { appointmentId: 1, items }), 409);
check('admin writes Rx for Dr Vikram visit #9', await call('POST', '/prescriptions', A, { appointmentId: 9, notes: 'Mild OA knee', items: [{ medicineId: 17, dose: 'Apply', frequency: 'Twice a day', duration: '10 days', quantity: 1 }] }), 201);

console.log('--- VIEW (R6)');
check('Rahul (the patient) views it', await call('GET', `/prescriptions/${rxId}`, R), 200);
check('Priya views Rahul Rx', await call('GET', `/prescriptions/${rxId}`, P), 403);
check('Dr Kapoor views Dr Rao Rx', await call('GET', `/prescriptions/${rxId}`, DK), 403);
check('pharmacist views', await call('GET', `/prescriptions/${rxId}`, PH), 200);
const rx1 = check("Priya views her Rx #1", await call('GET', '/prescriptions/1', P), 200);
console.log('    Rx#1 availability:', rx1.data.medicines.map((m) => `${m.name} x${m.quantity} -> ${m.availability}(stock ${m.stock})`).join(' | '), '| est. total', rx1.data.estimatedTotal, '| labs', rx1.data.labTests.map((l) => l.name + ':' + l.status).join(','));
const pl = check('Priya lists her prescriptions', await call('GET', '/prescriptions', P), 200);
assert('only Priya\'s', pl.data.every((x) => x.patient.name === 'Priya Sharma'), `(${pl.meta.total}: ${pl.data.map((x) => '#' + x.id + ' ' + x.medicineNames).join(' / ')})`);
const dl = check('Dr Rao lists his', await call('GET', '/prescriptions', DR), 200);
assert('only Dr Rao\'s', dl.data.every((x) => x.doctor.name === 'Dr. Arjun Rao'), `(${dl.meta.total})`);
const ps = check('pharmacist searches "paracetamol"', await call('GET', '/prescriptions?search=paracetamol', PH), 200);
console.log('    ', ps.data.map((x) => `#${x.id} ${x.patient.name}: ${x.medicineNames} hasOrder=${x.hasOrder}`).join(' | '));
check('prescription 9999', await call('GET', '/prescriptions/9999', A), 404);

console.log('--- EDIT');
check('Dr Rao replaces medicines', await call('PUT', `/prescriptions/${rxId}`, DR, { items: [{ medicineId: 19, dose: '75 mg', frequency: '0-0-1', duration: '60 days', quantity: 60 }] }), 200);
check('Dr Kapoor edits Dr Rao Rx', await call('PUT', `/prescriptions/${rxId}`, DK, { notes: 'x' }), 403);
check('Dr Mehta changes medicines on Rx #2 (Priya already ordered)', await call('PUT', '/prescriptions/2', DM, { items }), 400, 'after the patient has ordered');
const n = check('...but can still edit notes', await call('PUT', '/prescriptions/2', DM, { notes: 'Viral fever. Fluids, rest. Review if fever > 3 days.' }), 200);
assert('canEditMedicines false on Rx #2', n.data.canEditMedicines === false);
check('empty update', await call('PUT', `/prescriptions/${rxId}`, DR, {}), 400);
check('soft-deleted medicine cannot be prescribed', await (async () => { await call('DELETE', '/medicines/14', PH); return call('PUT', `/prescriptions/${rxId}`, DR, { items: [{ medicineId: 14, dose: '10 mg', frequency: '0-0-1', duration: '10 days', quantity: 10 }] }); })(), 400, 'not valid');
await call('PATCH', '/medicines/14', PH, { isActive: true });
done();
