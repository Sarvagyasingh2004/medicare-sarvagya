// Pharmacy orders: checkout with stock decrement, fulfilment, cancellation.
//
// Status flow:  PENDING --(pharmacist)--> DELIVERED
//               PENDING --(patient / pharmacist)--> CANCELLED  (stock goes back)
import { query, withTransaction } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import { escapeLike } from '../../utils/sql.js';
import { getPagination, buildMeta } from '../../utils/pagination.js';

const round2 = (n) => Math.round(n * 100) / 100;

function assertCanView(order, user) {
  const ok = ['PHARMACIST', 'ADMIN'].includes(user.role) ||
    (user.role === 'PATIENT' && order.patient_id === user.patientId);
  if (!ok) throw AppError.forbidden('You do not have access to this order');
}

// ---------------------------------------------------------------------
// POST - checkout (R4, R8)
// ---------------------------------------------------------------------
export async function createOrder(user, { items, prescriptionId }) {
  const orderId = await withTransaction(async (client) => {
    // Ordering "from a prescription": it must be the patient's own,
    // and every cart item must be a medicine on that prescription.
    if (prescriptionId) {
      const rx = await client.query('SELECT patient_id FROM prescriptions WHERE id = $1', [prescriptionId]);
      if (!rx.rows[0]) throw AppError.notFound('Prescription not found');
      if (rx.rows[0].patient_id !== user.patientId) throw AppError.forbidden('This prescription is not yours');

      const onRx = await client.query('SELECT medicine_id FROM prescription_items WHERE prescription_id = $1', [prescriptionId]);
      const allowed = new Set(onRx.rows.map((r) => r.medicine_id));
      const extra = items.filter((i) => !allowed.has(i.medicineId));
      if (extra.length) {
        throw AppError.badRequest('Some medicines are not on this prescription. Order them separately.',
          extra.map((i) => ({ field: 'items', medicineId: i.medicineId, message: 'Not on this prescription' })));
      }
    }

    // LOCK the medicine rows (FOR UPDATE) until this transaction ends.
    // If three patients order the last 8 tablets at the same moment, they
    // are processed one after another, and each one sees the real stock.
    // ORDER BY id = always lock in the same order -> no deadlocks.
    const ids = items.map((i) => i.medicineId);
    const { rows } = await client.query(
      `SELECT id, name, price, stock, is_active, (expiry_date < CURRENT_DATE) AS is_expired
         FROM medicines
        WHERE id = ANY($1::BIGINT[])
        ORDER BY id
          FOR UPDATE`,
      [ids]
    );
    const meds = new Map(rows.map((m) => [m.id, m]));

    // Check every item and report ALL problems at once (better cart UX)
    const problems = [];
    for (const { medicineId, quantity } of items) {
      const m = meds.get(medicineId);
      const problem = (message, available = 0) =>
        problems.push({ field: 'items', medicineId, name: m?.name, message, available });

      if (!m) problem(`Medicine #${medicineId} not found`);
      else if (!m.is_active) problem(`${m.name} is no longer available`);
      else if (m.is_expired) problem(`${m.name} has expired and cannot be ordered`);            // R8
      else if (m.stock === 0) problem(`${m.name} is out of stock`);                              // R4
      else if (quantity > m.stock) problem(`Only ${m.stock} left in stock for ${m.name}`, m.stock); // R4
    }
    if (problems.length) {
      throw AppError.badRequest(problems.length === 1 ? problems[0].message : 'Some items cannot be ordered', problems);
    }

    // Total is calculated from DB prices - never trust prices sent by the browser
    const total = round2(items.reduce((sum, i) => sum + meds.get(i.medicineId).price * i.quantity, 0));

    const order = await client.query(
      `INSERT INTO orders (patient_id, prescription_id, total_amount)
       VALUES ($1, $2, $3) RETURNING id`,
      [user.patientId, prescriptionId ?? null, total]
    );
    const newId = order.rows[0].id;

    for (const { medicineId, quantity } of items) {
      await client.query(
        'INSERT INTO order_items (order_id, medicine_id, quantity, unit_price) VALUES ($1, $2, $3, $4)',
        [newId, medicineId, quantity, meds.get(medicineId).price]
      );
      // Stock decrements on order creation. CHECK (stock >= 0) in the schema
      // is the last line of defence if anything above were ever wrong.
      await client.query('UPDATE medicines SET stock = stock - $1 WHERE id = $2', [quantity, medicineId]);
    }
    return newId;
  });

  return getOrder(orderId, user);
}

// ---------------------------------------------------------------------
// GET one
// ---------------------------------------------------------------------
export async function getOrder(id, user) {
  const { rows } = await query(
    `SELECT o.*, pu.name AS patient_name, pu.phone AS patient_phone, p.address
       FROM orders o
       JOIN patients p ON p.id = o.patient_id
       JOIN users pu   ON pu.id = p.user_id
      WHERE o.id = $1`,
    [id]
  );
  const order = rows[0];
  if (!order) throw AppError.notFound('Order not found');
  assertCanView(order, user);

  const items = await query(
    `SELECT oi.medicine_id, m.name, m.category, oi.quantity, oi.unit_price
       FROM order_items oi JOIN medicines m ON m.id = oi.medicine_id
      WHERE oi.order_id = $1 ORDER BY oi.id`,
    [id]
  );

  return {
    id: order.id,
    status: order.status,
    totalAmount: order.total_amount,
    createdAt: order.created_at,
    updatedAt: order.updated_at,
    prescriptionId: order.prescription_id,
    patient: { id: order.patient_id, name: order.patient_name, phone: order.patient_phone, address: order.address },
    items: items.rows.map((i) => ({
      medicineId: i.medicine_id,
      name: i.name,
      category: i.category,
      quantity: i.quantity,
      unitPrice: i.unit_price,
      lineTotal: round2(i.quantity * i.unit_price),
    })),
    canCancel: order.status === 'PENDING',
  };
}

// ---------------------------------------------------------------------
// GET list - patient: own; pharmacist/admin: all
// ---------------------------------------------------------------------
export async function listOrders(user, q) {
  const where = [];
  const params = [];
  const param = (v) => {
    params.push(v);
    return `$${params.length}`;
  };

  if (user.role === 'PATIENT') where.push(`o.patient_id = ${param(user.patientId)}`);
  else if (q.patientId) where.push(`o.patient_id = ${param(q.patientId)}`);
  if (q.status) where.push(`o.status = ${param(q.status)}`);
  if (q.dateFrom) where.push(`o.created_at >= ${param(q.dateFrom)}::DATE`);
  if (q.dateTo) where.push(`o.created_at < ${param(q.dateTo)}::DATE + 1`);
  if (q.search) {
    const like = param(`%${escapeLike(q.search)}%`);
    const idMatch = /^\d+$/.test(q.search) ? ` OR o.id = ${param(Number(q.search))}` : '';
    where.push(`(pu.name ILIKE ${like}${idMatch}
                 OR EXISTS (SELECT 1 FROM order_items oi JOIN medicines m ON m.id = oi.medicine_id
                             WHERE oi.order_id = o.id AND m.name ILIKE ${like}))`);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const from = 'FROM orders o JOIN patients p ON p.id = o.patient_id JOIN users pu ON pu.id = p.user_id';
  const pg = getPagination(q);

  const total = (await query(`SELECT COUNT(*)::INT AS total ${from} ${whereSql}`, params)).rows[0].total;
  const { rows } = await query(
    `SELECT o.id, o.status, o.total_amount, o.created_at, o.prescription_id,
            o.patient_id, pu.name AS patient_name,
            (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.id)::INT AS item_count,
            (SELECT STRING_AGG(m.name || ' x' || oi.quantity, ', ' ORDER BY oi.id)
               FROM order_items oi JOIN medicines m ON m.id = oi.medicine_id WHERE oi.order_id = o.id) AS summary
       ${from} ${whereSql}
      ORDER BY o.created_at DESC, o.id DESC
      LIMIT ${param(pg.limit)} OFFSET ${param(pg.offset)}`,
    params
  );

  return {
    orders: rows.map((r) => ({
      id: r.id,
      status: r.status,
      totalAmount: r.total_amount,
      createdAt: r.created_at,
      prescriptionId: r.prescription_id,
      patient: { id: r.patient_id, name: r.patient_name },
      itemCount: r.item_count,
      summary: r.summary,
      canCancel: r.status === 'PENDING',
    })),
    meta: buildMeta(pg, total),
  };
}

// Puts the ordered quantities back into stock (used when an order is cancelled)
async function restock(client, orderId) {
  await client.query(
    `UPDATE medicines m
        SET stock = m.stock + oi.quantity
       FROM order_items oi
      WHERE oi.order_id = $1 AND oi.medicine_id = m.id`,
    [orderId]
  );
}

// Lock the order row so a patient cancelling and a pharmacist delivering at
// the same moment can't both succeed.
async function lockOrder(client, id) {
  const { rows } = await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [id]);
  if (!rows[0]) throw AppError.notFound('Order not found');
  return rows[0];
}

function assertPending(order) {
  if (order.status !== 'PENDING') throw AppError.badRequest(`Order is already ${order.status.toLowerCase()}`);
}

// ---------------------------------------------------------------------
// PATCH status - pharmacist/admin: deliver or cancel
// ---------------------------------------------------------------------
export async function updateOrderStatus(id, user, { status }) {
  await withTransaction(async (client) => {
    assertPending(await lockOrder(client, id));
    if (status === 'CANCELLED') await restock(client, id);
    await client.query('UPDATE orders SET status = $1 WHERE id = $2', [status, id]);
  });
  return getOrder(id, user);
}

// ---------------------------------------------------------------------
// PATCH cancel - patient cancels own PENDING order
// ---------------------------------------------------------------------
export async function cancelOwnOrder(id, user) {
  await withTransaction(async (client) => {
    const order = await lockOrder(client, id);
    if (order.patient_id !== user.patientId) throw AppError.forbidden('You do not have access to this order');
    assertPending(order);
    await restock(client, id);
    await client.query(`UPDATE orders SET status = 'CANCELLED' WHERE id = $1`, [id]);
  });
  return getOrder(id, user);
}
