// Prescriptions: written by the doctor for ONE completed visit.
import { query, withTransaction } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import { escapeLike } from '../../utils/sql.js';
import { getPagination, buildMeta } from '../../utils/pagination.js';

// ---------------------------------------------------------------------
// Access rules (R6): patient -> own, doctor -> the ones they wrote,
// pharmacist + admin -> all (pharmacist needs them to dispense).
// ---------------------------------------------------------------------
function assertCanView(rx, user) {
  const ok =
    user.role === 'ADMIN' ||
    user.role === 'PHARMACIST' ||
    (user.role === 'PATIENT' && rx.patient_id === user.patientId) ||
    (user.role === 'DOCTOR' && rx.doctor_id === user.doctorId);
  if (!ok) throw AppError.forbidden('You do not have access to this prescription');
}

function assertCanWrite(doctorId, user, action = 'write') {
  if (user.role === 'ADMIN') return;
  if (user.role !== 'DOCTOR' || doctorId !== user.doctorId) {
    throw AppError.forbidden(`You can only ${action} prescriptions for your own patients`);
  }
}

// All medicines must exist and not be soft-deleted
async function assertMedicinesValid(client, items) {
  const ids = items.map((i) => i.medicineId);
  const { rows } = await client.query('SELECT id, name, is_active FROM medicines WHERE id = ANY($1::BIGINT[])', [ids]);
  const found = new Map(rows.map((r) => [r.id, r]));
  const problems = [];
  for (const id of ids) {
    const m = found.get(id);
    if (!m) problems.push({ field: `items.medicineId`, message: `Medicine #${id} does not exist` });
    else if (!m.is_active) problems.push({ field: `items.medicineId`, message: `${m.name} has been discontinued` });
  }
  if (problems.length) throw AppError.badRequest('Some medicines are not valid', problems);
}

async function insertItems(client, prescriptionId, items) {
  for (const it of items) {
    await client.query(
      `INSERT INTO prescription_items (prescription_id, medicine_id, dose, frequency, duration, quantity, instructions)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [prescriptionId, it.medicineId, it.dose, it.frequency, it.duration, it.quantity, it.instructions ?? null]
    );
  }
}

// ---------------------------------------------------------------------
// POST - create (R5)
// ---------------------------------------------------------------------
export async function createPrescription(user, { appointmentId, notes, items, labTestIds = [] }) {
  const prescriptionId = await withTransaction(async (client) => {
    // Lock the appointment so two "Save" clicks can't create two prescriptions
    const { rows } = await client.query('SELECT * FROM appointments WHERE id = $1 FOR UPDATE', [appointmentId]);
    const appt = rows[0];

    // R5: the appointment must exist and belong to this doctor's patient
    if (!appt) throw AppError.notFound('Appointment not found');
    assertCanWrite(appt.doctor_id, user);

    if (appt.status !== 'COMPLETED') {
      throw AppError.badRequest('A prescription can only be written for a completed visit. Mark the appointment as completed first.');
    }

    const existing = await client.query('SELECT id FROM prescriptions WHERE appointment_id = $1', [appointmentId]);
    if (existing.rows[0]) {
      throw AppError.conflict(`Prescription #${existing.rows[0].id} already exists for this appointment. Edit it instead.`);
    }

    await assertMedicinesValid(client, items);

    // doctor_id + patient_id come from the appointment, never from the request.
    // The composite FK in the schema double-checks they match the appointment.
    const rx = await client.query(
      `INSERT INTO prescriptions (appointment_id, doctor_id, patient_id, notes)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [appt.id, appt.doctor_id, appt.patient_id, notes ?? null]
    );
    const newId = rx.rows[0].id;
    await insertItems(client, newId, items);

    // Lab tests ordered from the prescription screen
    if (labTestIds.length) {
      const tests = await client.query(
        'SELECT id, name, price FROM lab_tests WHERE id = ANY($1::BIGINT[]) AND is_active',
        [labTestIds]
      );
      if (tests.rows.length !== labTestIds.length) throw AppError.badRequest('One or more lab tests are not valid');
      for (const t of tests.rows) {
        await client.query(
          `INSERT INTO lab_bookings (patient_id, lab_test_id, ordered_by_doctor_id, prescription_id, booking_date, price)
           VALUES ($1, $2, $3, $4, CURRENT_DATE, $5)`,
          [appt.patient_id, t.id, appt.doctor_id, newId, t.price]
        );
      }
    }
    return newId;
  });

  return getPrescription(prescriptionId, user);
}

// ---------------------------------------------------------------------
// PUT - edit notes and/or replace medicines
// ---------------------------------------------------------------------
export async function updatePrescription(id, user, { notes, items }) {
  await withTransaction(async (client) => {
    const { rows } = await client.query('SELECT * FROM prescriptions WHERE id = $1 FOR UPDATE', [id]);
    const rx = rows[0];
    if (!rx) throw AppError.notFound('Prescription not found');
    assertCanWrite(rx.doctor_id, user, 'edit');

    if (notes !== undefined) {
      await client.query('UPDATE prescriptions SET notes = $1 WHERE id = $2', [notes, id]);
    }

    if (items) {
      // Once the patient has bought the medicines, the list is locked:
      // the pharmacy already dispensed exactly these items.
      const ordered = await client.query(
        `SELECT 1 FROM orders WHERE prescription_id = $1 AND status <> 'CANCELLED' LIMIT 1`,
        [id]
      );
      if (ordered.rows[0]) {
        throw AppError.badRequest('Medicines cannot be changed after the patient has ordered them. You can still edit the notes.');
      }
      await assertMedicinesValid(client, items);
      await client.query('DELETE FROM prescription_items WHERE prescription_id = $1', [id]);
      await insertItems(client, id, items);
      await client.query('UPDATE prescriptions SET updated_at = NOW() WHERE id = $1', [id]);
    }
  });
  return getPrescription(id, user);
}

// ---------------------------------------------------------------------
// GET one - everything needed for the detail page, print view and "Order medicines"
// ---------------------------------------------------------------------
export async function getPrescription(id, user) {
  const { rows } = await query(
    `SELECT rx.id, rx.notes, rx.created_at, rx.updated_at, rx.doctor_id, rx.patient_id,
            a.id AS appointment_id, a.appointment_date, TO_CHAR(a.slot_time, 'HH24:MI') AS slot_time, a.reason,
            du.name AS doctor_name, d.specialization, d.qualifications,
            pu.name AS patient_name, pu.phone AS patient_phone,
            p.gender, p.blood_group, p.allergies, DATE_PART('year', AGE(p.date_of_birth))::INT AS age
       FROM prescriptions rx
       JOIN appointments a ON a.id = rx.appointment_id
       JOIN doctors d      ON d.id = rx.doctor_id
       JOIN users du       ON du.id = d.user_id
       JOIN patients p     ON p.id = rx.patient_id
       JOIN users pu       ON pu.id = p.user_id
      WHERE rx.id = $1`,
    [id]
  );
  const rx = rows[0];
  if (!rx) throw AppError.notFound('Prescription not found');
  assertCanView(rx, user);

  const items = await query(
    `SELECT pi.id, pi.medicine_id, m.name, m.category, pi.dose, pi.frequency, pi.duration, pi.quantity,
            pi.instructions, m.price, m.stock, m.is_active,
            (m.expiry_date < CURRENT_DATE) AS is_expired
       FROM prescription_items pi
       JOIN medicines m ON m.id = pi.medicine_id
      WHERE pi.prescription_id = $1
      ORDER BY pi.id`,
    [id]
  );

  const labs = await query(
    `SELECT lb.id, lt.name, lb.status, lb.booking_date
       FROM lab_bookings lb JOIN lab_tests lt ON lt.id = lb.lab_test_id
      WHERE lb.prescription_id = $1 ORDER BY lb.id`,
    [id]
  );

  const orders = await query(
    `SELECT id, status, total_amount, created_at FROM orders
      WHERE prescription_id = $1 ORDER BY created_at DESC`,
    [id]
  );

  const medicines = items.rows.map((i) => {
    const canOrder = i.is_active && !i.is_expired && i.stock > 0;
    return {
      id: i.id,
      medicineId: i.medicine_id,
      name: i.name,
      category: i.category,
      dose: i.dose,
      frequency: i.frequency,
      duration: i.duration,
      quantity: i.quantity,
      instructions: i.instructions,
      unitPrice: i.price,
      // pharmacy info for the "Order medicines" button
      availability: !i.is_active ? 'DISCONTINUED'
        : i.is_expired ? 'EXPIRED'
          : i.stock === 0 ? 'OUT_OF_STOCK'
            : i.stock < i.quantity ? 'PARTIAL'
              : 'AVAILABLE',
      stock: i.stock,
      canOrder,
    };
  });

  return {
    id: rx.id,
    createdAt: rx.created_at,
    updatedAt: rx.updated_at,
    notes: rx.notes,
    appointment: { id: rx.appointment_id, date: rx.appointment_date, slotTime: rx.slot_time, reason: rx.reason },
    doctor: { id: rx.doctor_id, name: rx.doctor_name, specialization: rx.specialization, qualifications: rx.qualifications },
    patient: {
      id: rx.patient_id, name: rx.patient_name, phone: rx.patient_phone, age: rx.age,
      gender: rx.gender, bloodGroup: rx.blood_group, allergies: rx.allergies,
    },
    medicines,
    estimatedTotal: medicines
      .filter((m) => m.canOrder)
      .reduce((sum, m) => sum + Math.min(m.quantity, m.stock) * m.unitPrice, 0),
    labTests: labs.rows.map((l) => ({ bookingId: l.id, name: l.name, status: l.status, bookingDate: l.booking_date })),
    orders: orders.rows.map((o) => ({ id: o.id, status: o.status, totalAmount: o.total_amount, createdAt: o.created_at })),
    canEditMedicines: !orders.rows.some((o) => o.status !== 'CANCELLED'),
  };
}

// ---------------------------------------------------------------------
// GET list - scoped by role
// ---------------------------------------------------------------------
export async function listPrescriptions(user, q) {
  const where = [];
  const params = [];
  const param = (v) => {
    params.push(v);
    return `$${params.length}`;
  };

  if (user.role === 'PATIENT') where.push(`rx.patient_id = ${param(user.patientId)}`);
  if (user.role === 'DOCTOR') where.push(`rx.doctor_id = ${param(user.doctorId)}`);
  if (q.patientId && user.role !== 'PATIENT') where.push(`rx.patient_id = ${param(q.patientId)}`);
  if (q.doctorId && ['ADMIN', 'PHARMACIST'].includes(user.role)) where.push(`rx.doctor_id = ${param(q.doctorId)}`);

  if (q.search) {
    const like = param(`%${escapeLike(q.search)}%`);
    where.push(`(pu.name ILIKE ${like} OR du.name ILIKE ${like} OR rx.notes ILIKE ${like}
                 OR EXISTS (SELECT 1 FROM prescription_items pi JOIN medicines m ON m.id = pi.medicine_id
                             WHERE pi.prescription_id = rx.id AND m.name ILIKE ${like}))`);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const from = `
    FROM prescriptions rx
    JOIN appointments a ON a.id = rx.appointment_id
    JOIN doctors d      ON d.id = rx.doctor_id
    JOIN users du       ON du.id = d.user_id
    JOIN patients p     ON p.id = rx.patient_id
    JOIN users pu       ON pu.id = p.user_id`;
  const pg = getPagination(q);

  const total = (await query(`SELECT COUNT(*)::INT AS total ${from} ${whereSql}`, params)).rows[0].total;
  const { rows } = await query(
    `SELECT rx.id, rx.created_at, rx.notes, a.appointment_date,
            rx.doctor_id, du.name AS doctor_name, d.specialization,
            rx.patient_id, pu.name AS patient_name,
            (SELECT COUNT(*) FROM prescription_items pi WHERE pi.prescription_id = rx.id)::INT AS item_count,
            (SELECT STRING_AGG(m.name, ', ' ORDER BY pi.id) FROM prescription_items pi
               JOIN medicines m ON m.id = pi.medicine_id WHERE pi.prescription_id = rx.id) AS medicine_names,
            EXISTS (SELECT 1 FROM orders o WHERE o.prescription_id = rx.id AND o.status <> 'CANCELLED') AS has_order
       ${from} ${whereSql}
      ORDER BY rx.created_at DESC, rx.id DESC
      LIMIT ${param(pg.limit)} OFFSET ${param(pg.offset)}`,
    params
  );

  return {
    prescriptions: rows.map((r) => ({
      id: r.id,
      createdAt: r.created_at,
      visitDate: r.appointment_date,
      notes: r.notes,
      doctor: { id: r.doctor_id, name: r.doctor_name, specialization: r.specialization },
      patient: { id: r.patient_id, name: r.patient_name },
      itemCount: r.item_count,
      medicineNames: r.medicine_names,
      hasOrder: r.has_order,
    })),
    meta: buildMeta(pg, total),
  };
}
