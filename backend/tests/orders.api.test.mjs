// API tests: orders module. Run all suites with: npm run test:api
import { call, check, assert, tokens, done } from './lib.mjs';
const { P, R, MO, SN, VI, DR, A, PH } = await tokens();
const stock = async (id) => (await call('GET', `/medicines/${id}`, PH)).data.stock;

console.log('--- CHECKOUT');
const before = { para: await stock(1), cet: await stock(2) };
const o = check('Priya orders Paracetamol x10 + Cetirizine x5 (OTC)', await call('POST', '/orders', P, { items: [{ medicineId: 1, quantity: 10 }, { medicineId: 2, quantity: 5 }] }), 201, 'Total ₹35.00');
const orderId = o.data.id;
assert('stock decremented', (await stock(1)) === before.para - 10 && (await stock(2)) === before.cet - 5, `(Paracetamol ${before.para}->${await stock(1)}, Cetirizine ${before.cet}->${await stock(2)})`);
console.log('   ', JSON.stringify(o.data.items));
check('R4 out of stock (Pantoprazole)', await call('POST', '/orders', P, { items: [{ medicineId: 11, quantity: 1 }] }), 400, 'out of stock');
check('R4 more than stock (Atorvastatin 30 > 8)', await call('POST', '/orders', P, { items: [{ medicineId: 10, quantity: 30 }] }), 400, 'Only 8 left in stock');
check('R8 expired (Levocetirizine)', await call('POST', '/orders', P, { items: [{ medicineId: 18, quantity: 2 }] }), 400, 'expired');
const multi = check('several problems at once', await call('POST', '/orders', P, { items: [{ medicineId: 11, quantity: 1 }, { medicineId: 10, quantity: 30 }, { medicineId: 1, quantity: 2 }] }), 400, 'Some items cannot be ordered');
console.log('    errors:', multi.errors.map((e) => `${e.name}: ${e.message} (available ${e.available})`).join(' | '));
assert('nothing was ordered when it failed (Paracetamol unchanged)', (await stock(1)) === before.para - 10);
check('empty cart', await call('POST', '/orders', P, { items: [] }), 400, 'Validation');
check('qty 0', await call('POST', '/orders', P, { items: [{ medicineId: 1, quantity: 0 }] }), 400, 'Validation');
check('duplicate medicine in cart', await call('POST', '/orders', P, { items: [{ medicineId: 1, quantity: 1 }, { medicineId: 1, quantity: 2 }] }), 400, 'Validation');
check('client-sent price is ignored (unknown field)', await call('POST', '/orders', P, { items: [{ medicineId: 1, quantity: 1, price: 0.01 }] }), 201, 'Total ₹2.00');
check('medicine #999', await call('POST', '/orders', P, { items: [{ medicineId: 999, quantity: 1 }] }), 400, 'not found');
check('doctor cannot order', await call('POST', '/orders', DR, { items: [{ medicineId: 1, quantity: 1 }] }), 403);
check('pharmacist cannot order', await call('POST', '/orders', PH, { items: [{ medicineId: 1, quantity: 1 }] }), 403);

console.log('--- FROM A PRESCRIPTION');
check('Priya orders from her Rx #1: Aspirin x30 + Atorvastatin x8 (capped by UI)', await call('POST', '/orders', P, { prescriptionId: 1, items: [{ medicineId: 19, quantity: 30 }, { medicineId: 10, quantity: 8 }] }), 201);
assert('Atorvastatin now 0', (await stock(10)) === 0);
const rxNow = await call('GET', '/prescriptions/1', P);
console.log('    Rx#1 now:', rxNow.data.medicines.map((m) => `${m.name}:${m.availability}`).join(' | '), '| canEditMedicines', rxNow.data.canEditMedicines);
check("Priya uses Rahul's Rx #3", await call('POST', '/orders', P, { prescriptionId: 3, items: [{ medicineId: 2, quantity: 1 }] }), 403);
check('medicine not on the Rx', await call('POST', '/orders', P, { prescriptionId: 2, items: [{ medicineId: 7, quantity: 1 }] }), 400, 'not on this prescription');

console.log('--- RACE: Clopidogrel has 6 left; 3 patients order 5 each at the same instant');
const race = await Promise.all([R, MO, SN].map((t) => call('POST', '/orders', t, { items: [{ medicineId: 15, quantity: 5 }] })));
const won = race.filter((r) => r.status === 201).length;
assert('exactly 1 order succeeds', won === 1, `-> ${race.map((r) => r.status + ' ' + r.message).join(' | ')}`);
const left = await stock(15); assert('stock is 1, never negative', left === 1, `(stock ${left})`);

console.log('--- LIST / VIEW (R6)');
const pl = check('Priya lists her orders', await call('GET', '/orders', P), 200);
assert('only Priya\'s', pl.data.every((x) => x.patient.name === 'Priya Sharma'), `(${pl.meta.total} orders) latest: ${pl.data[0].summary}`);
check("Priya opens Rahul's order #2", await call('GET', '/orders/2', P), 403);
const pending = check('pharmacist: PENDING orders', await call('GET', '/orders?status=PENDING', PH), 200);
console.log('    ', pending.data.map((x) => `#${x.id} ${x.patient.name} ₹${x.totalAmount}`).join(' | '));
check('pharmacist search "aspirin"', await call('GET', '/orders?search=aspirin', PH), 200);
check('doctor cannot list orders', await call('GET', '/orders', DR), 403);

console.log('--- FULFIL / CANCEL');
check('pharmacist delivers Priya\'s order', await call('PATCH', `/orders/${orderId}/status`, PH, { status: 'DELIVERED' }), 200, 'delivered');
check('deliver again', await call('PATCH', `/orders/${orderId}/status`, PH, { status: 'DELIVERED' }), 400, 'already delivered');
check('patient cancels a delivered order', await call('PATCH', `/orders/${orderId}/cancel`, P), 400, 'already delivered');
const cet = await stock(2);
const s4 = check('Sneha cancels her own PENDING order #4 (Vitamin C x30, ORS x4)', await call('PATCH', '/orders/4/cancel', SN), 200);
const vitC = await stock(4);
assert('stock restored (Vitamin C 200 -> 230)', vitC === 230, `(${vitC})`);
check("Priya cancels Rahul's order #2", await call('PATCH', '/orders/2/cancel', P), 403);
check('pharmacist cancels Rahul #2 -> restock', await call('PATCH', '/orders/2/status', PH, { status: 'CANCELLED' }), 200, 'stock restored');
assert('Cetirizine back +7', (await stock(2)) === cet + 7);
check('patient tries to set status', await call('PATCH', '/orders/3/status', P, { status: 'DELIVERED' }), 403);
check('order 9999', await call('GET', '/orders/9999', PH), 404);
done();
