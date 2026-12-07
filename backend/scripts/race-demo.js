// npm run demo:race
// Shows the two race conditions the brief cares about, live, against the
// running API (start it first with `npm run dev`):
//
//   1. Many patients press "Confirm booking" for the SAME slot at the SAME
//      moment -> exactly one booking succeeds, the rest get 409.
//   2. More people try to buy a low-stock medicine than there are units, all
//      at once -> exactly <stock> orders succeed and stock stops at 0, never
//      below.
//
// Everything it creates is undone at the end (booking cancelled, orders
// cancelled so the stock goes back), so the demo data stays as it was.
import { env } from '../src/config/env.js';

const API = process.env.API_URL || `http://localhost:${env.PORT}/api`;
const PATIENTS = ['priya', 'rahul', 'ananya', 'mohit', 'sneha', 'vikas'];
const MEDICINE = 'Clopidogrel'; // seeded with only 6 units

async function call(method, path, token, body) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, ...(await res.json()) };
}

const login = async (email, password) => {
  const r = await call('POST', '/auth/login', null, { email, password });
  if (r.status !== 200) throw new Error(`Login failed for ${email}: ${r.message}`);
  return r.data.token;
};

const istDate = (days) => new Date(Date.now() + 5.5 * 3600e3 + days * 864e5).toISOString().slice(0, 10);
const line = () => console.log('-'.repeat(64));

function tally(results) {
  const byOutcome = {};
  for (const r of results) {
    const key = `${r.status} ${r.message.replace(/#\d+/g, '#…')}`; // group "Order #7", "Order #8" together
    byOutcome[key] = (byOutcome[key] || 0) + 1;
  }
  for (const [outcome, n] of Object.entries(byOutcome)) console.log(`   ${String(n).padStart(3)} x  ${outcome}`);
}

async function main() {
  try {
    await call('GET', '/health');
  } catch {
    console.error(`❌ The API is not running at ${API}. Start it with "npm run dev" and try again.`);
    process.exit(1);
  }

  const users = await Promise.all(
    PATIENTS.map(async (name) => ({ name, token: await login(`${name}@medicare.in`, 'patient123') }))
  );
  const admin = await login('admin@medicare.in', 'admin123');

  // ---------------------------------------------------------------------
  // 1. Double booking
  // ---------------------------------------------------------------------
  let date;
  let slot;
  for (let day = 1; day <= 14 && !slot; day += 1) {
    const r = await call('GET', `/doctors/1/slots?date=${istDate(day)}`, admin);
    slot = r.data?.slots?.find((s) => s.status === 'AVAILABLE');
    date = istDate(day);
  }
  if (!slot) throw new Error('No free slot found for Dr. Rao in the next 14 days');

  const attempts = users.flatMap((u) => Array.from({ length: 5 }, () => u)); // 30 requests
  line();
  console.log(`RACE 1: ${attempts.length} booking requests for Dr. Arjun Rao, ${date} ${slot.time}, sent at the same instant`);
  line();
  const bookings = await Promise.all(
    attempts.map(async (u) => ({
      user: u,
      ...(await call('POST', '/appointments', u.token, { doctorId: 1, date, slotTime: slot.time, reason: 'Race demo' })),
    }))
  );
  tally(bookings);
  const won = bookings.filter((b) => b.status === 201);
  console.log(won.length === 1
    ? `✅ Exactly 1 booking succeeded (${won[0].user.name}). No double booking.`
    : `❌ Expected exactly 1 success, got ${won.length}`);
  for (const b of won) await call('PATCH', `/appointments/${b.data.id}/cancel`, b.user.token);

  // ---------------------------------------------------------------------
  // 2. Last units of a medicine
  // ---------------------------------------------------------------------
  const list = await call('GET', `/medicines?search=${MEDICINE}`, admin);
  const med = list.data[0];
  if (!med || med.stock < 1) throw new Error(`${MEDICINE} has no stock - run "npm run db:reset" first`);

  const buyers = Array.from({ length: med.stock * 2 }, (_, i) => users[i % users.length]);
  console.log('');
  line();
  console.log(`RACE 2: ${buyers.length} orders of 1 x ${med.name} at the same instant. Stock: ${med.stock}`);
  line();
  const orders = await Promise.all(
    buyers.map(async (u) => ({
      user: u,
      ...(await call('POST', '/orders', u.token, { items: [{ medicineId: med.id, quantity: 1 }] })),
    }))
  );
  tally(orders);
  const sold = orders.filter((o) => o.status === 201);
  const after = (await call('GET', `/medicines/${med.id}`, admin)).data.stock;
  console.log(sold.length === med.stock && after === 0
    ? `✅ Exactly ${sold.length} orders succeeded and stock is now ${after}. It never went negative.`
    : `❌ Expected ${med.stock} orders and stock 0, got ${sold.length} orders and stock ${after}`);

  for (const o of sold) await call('PATCH', `/orders/${o.data.id}/cancel`, o.user.token);
  const restored = (await call('GET', `/medicines/${med.id}`, admin)).data.stock;
  console.log(`\n(Clean-up: test booking and orders cancelled. ${med.name} stock is back to ${restored}.)`);
}

main().catch((err) => {
  console.error('❌', err.message);
  process.exit(1);
});
