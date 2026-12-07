// Admin: manage doctors, pharmacists, patients and user accounts; CSV export.
import bcrypt from 'bcryptjs';
import { query, withTransaction } from '../../config/db.js';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { escapeLike, buildUpdate } from '../../utils/sql.js';
import { getPagination, buildMeta } from '../../utils/pagination.js';
import { camelizeRow } from '../../utils/case.js';
import { toCsv } from '../../utils/csv.js';
import { WEEKDAYS } from '../../config/constants.js';
import { SCHEDULE_FIELDS, assertScheduleKeepsBookings } from '../doctors/doctors.service.js';

// Small helper to build WHERE clauses with numbered parameters
function whereBuilder() {
  const where = [];
  const params = [];
  const param = (v) => {
    params.push(v);
    return `$${params.length}`;
  };
  const sql = () => (where.length ? `WHERE ${where.join(' AND ')}` : '');
  return { where, params, param, sql };
}

async function assertEmailFree(email, exceptUserId = 0) {
  const { rows } = await query('SELECT 1 FROM users WHERE LOWER(email) = LOWER($1) AND id <> $2', [email, exceptUserId]);
  if (rows[0]) throw AppError.conflict('Email is already registered');
}

// =====================================================================
// USERS (all roles)
// =====================================================================
export async function listUsers(q) {
  const w = whereBuilder();
  if (q.role) w.where.push(`u.role = ${w.param(q.role)}`);
  if (q.isActive !== undefined) w.where.push(`u.is_active = ${w.param(q.isActive)}`);
  if (q.search) {
    const like = w.param(`%${escapeLike(q.search)}%`);
    w.where.push(`(u.name ILIKE ${like} OR u.email ILIKE ${like} OR u.phone ILIKE ${like})`);
  }
  const pg = getPagination(q);
  const from = `FROM users u LEFT JOIN doctors d ON d.user_id = u.id LEFT JOIN patients p ON p.user_id = u.id`;
  const total = (await query(`SELECT COUNT(*)::INT AS total ${from} ${w.sql()}`, w.params)).rows[0].total;
  const { rows } = await query(
    `SELECT u.id, u.name, u.email, u.phone, u.role, u.is_active, u.created_at,
            d.id AS doctor_id, d.specialization, p.id AS patient_id
       ${from} ${w.sql()}
      ORDER BY u.created_at DESC, u.id DESC
      LIMIT ${w.param(pg.limit)} OFFSET ${w.param(pg.offset)}`,
    w.params
  );
  return { users: rows.map(camelizeRow), meta: buildMeta(pg, total) };
}

// Activate / deactivate any account (soft delete - history is kept)
export async function setUserActive(userId, isActive, currentUser) {
  if (userId === currentUser.id && !isActive) throw AppError.badRequest('You cannot deactivate your own account');

  const { rows } = await query(
    'UPDATE users SET is_active = $1 WHERE id = $2 RETURNING id, name, role, is_active',
    [isActive, userId]
  );
  const user = rows[0];
  if (!user) throw AppError.notFound('User not found');

  // Edge case from the task: account deactivated while it still has future
  // appointments. We keep them (history is never deleted) and tell the admin.
  let upcomingAppointments = 0;
  if (!isActive && (user.role === 'DOCTOR' || user.role === 'PATIENT')) {
    const col = user.role === 'DOCTOR' ? 'd.user_id' : 'p.user_id';
    const r = await query(
      `SELECT COUNT(*)::INT AS n FROM appointments a
         JOIN doctors d ON d.id = a.doctor_id JOIN patients p ON p.id = a.patient_id
        WHERE ${col} = $1 AND a.status = 'CONFIRMED' AND a.appointment_date + a.slot_time > LOCALTIMESTAMP`,
      [userId]
    );
    upcomingAppointments = r.rows[0].n;
  }
  return { ...camelizeRow(user), upcomingAppointments };
}

// =====================================================================
// DOCTORS
// =====================================================================
const DOCTOR_SELECT = `
  SELECT d.id, u.id AS user_id, u.name, u.email, u.phone, u.is_active, u.created_at,
         d.specialization, d.qualifications, d.experience_years, d.consultation_fee, d.rating, d.bio,
         TO_CHAR(d.start_time, 'HH24:MI') AS start_time, TO_CHAR(d.end_time, 'HH24:MI') AS end_time,
         d.slot_duration_minutes, d.weekly_off, d.is_available,
         (SELECT COUNT(*) FROM appointments a WHERE a.doctor_id = d.id AND a.status = 'CONFIRMED'
             AND a.appointment_date + a.slot_time > LOCALTIMESTAMP)::INT AS upcoming_appointments,
         (SELECT COUNT(*) FROM appointments a WHERE a.doctor_id = d.id AND a.status = 'COMPLETED')::INT AS completed_appointments
    FROM doctors d JOIN users u ON u.id = d.user_id`;

const toAdminDoctor = (r) => ({
  ...camelizeRow(r),
  weeklyOffDay: r.weekly_off === null ? null : WEEKDAYS[r.weekly_off],
});

export async function listDoctors(q) {
  const w = whereBuilder();
  if (q.isAvailable !== undefined) w.where.push(`d.is_available = ${w.param(q.isAvailable)}`);
  if (q.search) {
    const like = w.param(`%${escapeLike(q.search)}%`);
    w.where.push(`(u.name ILIKE ${like} OR u.email ILIKE ${like} OR d.specialization ILIKE ${like})`);
  }
  const pg = getPagination(q);
  const total = (await query(`SELECT COUNT(*)::INT AS total FROM doctors d JOIN users u ON u.id = d.user_id ${w.sql()}`, w.params)).rows[0].total;
  const { rows } = await query(
    `${DOCTOR_SELECT} ${w.sql()} ORDER BY u.name LIMIT ${w.param(pg.limit)} OFFSET ${w.param(pg.offset)}`,
    w.params
  );
  return { doctors: rows.map(toAdminDoctor), meta: buildMeta(pg, total) };
}

export async function getDoctor(id) {
  const { rows } = await query(`${DOCTOR_SELECT} WHERE d.id = $1`, [id]);
  if (!rows[0]) throw AppError.notFound('Doctor not found');
  return toAdminDoctor(rows[0]);
}

// Doctor accounts are created only by the admin (or the seed) - the task's rule
export async function createDoctor(data) {
  await assertEmailFree(data.email);
  const hash = await bcrypt.hash(data.password, env.BCRYPT_SALT_ROUNDS);

  const doctorId = await withTransaction(async (client) => {
    const u = await client.query(
      `INSERT INTO users (name, email, password_hash, phone, role) VALUES ($1, $2, $3, $4, 'DOCTOR') RETURNING id`,
      [data.name, data.email, hash, data.phone]
    );
    const d = await client.query(
      `INSERT INTO doctors (user_id, specialization, qualifications, experience_years, consultation_fee, bio,
                            start_time, end_time, slot_duration_minutes, weekly_off)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
      [u.rows[0].id, data.specialization, data.qualifications ?? null, data.experienceYears, data.consultationFee,
        data.bio ?? null, data.startTime, data.endTime, data.slotDurationMinutes, data.weeklyOff ?? null]
    );
    return d.rows[0].id;
  });
  return getDoctor(doctorId);
}

const DOCTOR_USER_COLUMNS = { name: 'name', email: 'email', phone: 'phone' };
const DOCTOR_COLUMNS = {
  specialization: 'specialization', qualifications: 'qualifications', experienceYears: 'experience_years',
  consultationFee: 'consultation_fee', bio: 'bio', startTime: 'start_time', endTime: 'end_time',
  slotDurationMinutes: 'slot_duration_minutes', weeklyOff: 'weekly_off', isAvailable: 'is_available',
};

export async function updateDoctor(id, data) {
  const existing = await getDoctor(id);
  if (data.email) await assertEmailFree(data.email, existing.userId);

  const userUpd = buildUpdate(data, DOCTOR_USER_COLUMNS);
  const docUpd = buildUpdate(data, DOCTOR_COLUMNS);

  await withTransaction(async (client) => {
    if (userUpd.values.length) {
      await client.query(`UPDATE users SET ${userUpd.setClause} WHERE id = $${userUpd.values.length + 1}`, [...userUpd.values, existing.userId]);
    }
    if (docUpd.values.length) {
      // chk_doctors_timings in the DB rejects start >= end even when only one side changes
      await client.query(`UPDATE doctors SET ${docUpd.setClause} WHERE id = $${docUpd.values.length + 1}`, [...docUpd.values, id]);
      if (SCHEDULE_FIELDS.some((f) => data[f] !== undefined)) await assertScheduleKeepsBookings(client, id);
    }
  });
  return getDoctor(id);
}

// =====================================================================
// PHARMACISTS
// =====================================================================
export async function createPharmacist(data) {
  await assertEmailFree(data.email);
  const hash = await bcrypt.hash(data.password, env.BCRYPT_SALT_ROUNDS);
  const { rows } = await query(
    `INSERT INTO users (name, email, password_hash, phone, role) VALUES ($1, $2, $3, $4, 'PHARMACIST')
     RETURNING id, name, email, phone, role, is_active, created_at`,
    [data.name, data.email, hash, data.phone]
  );
  return camelizeRow(rows[0]);
}

// =====================================================================
// PATIENTS
// =====================================================================
const PATIENT_SELECT = `
  SELECT p.id, u.id AS user_id, u.name, u.email, u.phone, u.is_active, u.created_at,
         p.date_of_birth, DATE_PART('year', AGE(p.date_of_birth))::INT AS age, p.gender, p.blood_group,
         p.address, p.allergies, p.emergency_contact,
         (SELECT COUNT(*) FROM appointments a WHERE a.patient_id = p.id)::INT AS total_appointments,
         (SELECT MAX(a.appointment_date) FROM appointments a WHERE a.patient_id = p.id AND a.status = 'COMPLETED') AS last_visit
    FROM patients p JOIN users u ON u.id = p.user_id`;

export async function listPatients(q) {
  const w = whereBuilder();
  if (q.isActive !== undefined) w.where.push(`u.is_active = ${w.param(q.isActive)}`);
  if (q.search) {
    const like = w.param(`%${escapeLike(q.search)}%`);
    w.where.push(`(u.name ILIKE ${like} OR u.email ILIKE ${like} OR u.phone ILIKE ${like})`);
  }
  const pg = getPagination(q);
  const total = (await query(`SELECT COUNT(*)::INT AS total FROM patients p JOIN users u ON u.id = p.user_id ${w.sql()}`, w.params)).rows[0].total;
  const { rows } = await query(
    `${PATIENT_SELECT} ${w.sql()} ORDER BY u.created_at DESC, p.id DESC LIMIT ${w.param(pg.limit)} OFFSET ${w.param(pg.offset)}`,
    w.params
  );
  return { patients: rows.map(camelizeRow), meta: buildMeta(pg, total) };
}

export async function getPatient(id) {
  const { rows } = await query(`${PATIENT_SELECT} WHERE p.id = $1`, [id]);
  if (!rows[0]) throw AppError.notFound('Patient not found');
  const stats = await query(
    `SELECT
       (SELECT COUNT(*) FROM appointments WHERE patient_id = $1 AND status = 'CONFIRMED'
          AND appointment_date + slot_time > LOCALTIMESTAMP)::INT AS upcoming_appointments,
       (SELECT COUNT(*) FROM prescriptions WHERE patient_id = $1)::INT AS prescriptions,
       (SELECT COUNT(*) FROM orders WHERE patient_id = $1)::INT AS orders,
       (SELECT COALESCE(SUM(total_amount), 0) FROM orders WHERE patient_id = $1 AND status <> 'CANCELLED') AS medicine_spend,
       (SELECT COUNT(*) FROM lab_bookings WHERE patient_id = $1)::INT AS lab_tests`,
    [id]
  );
  return { ...camelizeRow(rows[0]), stats: camelizeRow(stats.rows[0]) };
}

const PATIENT_COLUMNS = {
  dateOfBirth: 'date_of_birth', gender: 'gender', bloodGroup: 'blood_group',
  address: 'address', allergies: 'allergies', emergencyContact: 'emergency_contact',
};

export async function updatePatient(id, data) {
  const existing = await getPatient(id);
  const userUpd = buildUpdate(data, { name: 'name', phone: 'phone' });
  const patUpd = buildUpdate(data, PATIENT_COLUMNS);
  await withTransaction(async (client) => {
    if (userUpd.values.length) {
      await client.query(`UPDATE users SET ${userUpd.setClause} WHERE id = $${userUpd.values.length + 1}`, [...userUpd.values, existing.userId]);
    }
    if (patUpd.values.length) {
      await client.query(`UPDATE patients SET ${patUpd.setClause} WHERE id = $${patUpd.values.length + 1}`, [...patUpd.values, id]);
    }
  });
  return getPatient(id);
}

// =====================================================================
// CSV EXPORT
// =====================================================================
const EXPORTS = {
  appointments: {
    dateColumn: 'a.appointment_date',
    sql: `SELECT a.id, a.appointment_date AS date, TO_CHAR(a.slot_time, 'HH24:MI') AS time, a.status,
                 pu.name AS patient, pu.phone AS patient_phone, du.name AS doctor, d.specialization,
                 a.consultation_fee AS fee, a.reason, a.created_at AS booked_at
            FROM appointments a
            JOIN patients p ON p.id = a.patient_id JOIN users pu ON pu.id = p.user_id
            JOIN doctors d  ON d.id = a.doctor_id  JOIN users du ON du.id = d.user_id`,
    order: 'a.appointment_date DESC, a.slot_time DESC',
    columns: [
      ['id', 'Appointment ID'], ['date', 'Date'], ['time', 'Time'], ['status', 'Status'], ['patient', 'Patient'],
      ['patient_phone', 'Patient Phone'], ['doctor', 'Doctor'], ['specialization', 'Department'],
      ['fee', 'Fee (INR)'], ['reason', 'Reason'], ['booked_at', 'Booked At'],
    ],
  },
  orders: {
    dateColumn: 'o.created_at::DATE',
    sql: `SELECT o.id, o.created_at, o.status, pu.name AS patient, o.prescription_id, o.total_amount,
                 (SELECT STRING_AGG(m.name || ' x' || oi.quantity, '; ' ORDER BY oi.id)
                    FROM order_items oi JOIN medicines m ON m.id = oi.medicine_id WHERE oi.order_id = o.id) AS items
            FROM orders o JOIN patients p ON p.id = o.patient_id JOIN users pu ON pu.id = p.user_id`,
    order: 'o.created_at DESC',
    columns: [
      ['id', 'Order ID'], ['created_at', 'Ordered At'], ['status', 'Status'], ['patient', 'Patient'],
      ['prescription_id', 'Prescription ID'], ['items', 'Items'], ['total_amount', 'Total (INR)'],
    ],
  },
  patients: {
    dateColumn: 'u.created_at::DATE',
    sql: `${PATIENT_SELECT}`,
    order: 'u.created_at DESC',
    columns: [
      ['id', 'Patient ID'], ['name', 'Name'], ['email', 'Email'], ['phone', 'Phone'], ['age', 'Age'],
      ['gender', 'Gender'], ['blood_group', 'Blood Group'], ['allergies', 'Allergies'],
      ['total_appointments', 'Appointments'], ['last_visit', 'Last Visit'], ['is_active', 'Active'], ['created_at', 'Registered At'],
    ],
  },
  doctors: {
    dateColumn: 'u.created_at::DATE',
    sql: `${DOCTOR_SELECT}`,
    order: 'u.name',
    columns: [
      ['id', 'Doctor ID'], ['name', 'Name'], ['email', 'Email'], ['phone', 'Phone'], ['specialization', 'Specialization'],
      ['experience_years', 'Experience (yrs)'], ['consultation_fee', 'Fee (INR)'], ['rating', 'Rating'],
      ['start_time', 'From'], ['end_time', 'To'], ['completed_appointments', 'Completed Visits'],
      ['upcoming_appointments', 'Upcoming'], ['is_available', 'Available'],
    ],
  },
};

export async function exportCsv(resource, { dateFrom, dateTo }) {
  const def = EXPORTS[resource];
  const w = whereBuilder();
  if (dateFrom) w.where.push(`${def.dateColumn} >= ${w.param(dateFrom)}`);
  if (dateTo) w.where.push(`${def.dateColumn} <= ${w.param(dateTo)}`);

  const { rows } = await query(`${def.sql} ${w.sql()} ORDER BY ${def.order}`, w.params);
  const csv = toCsv(rows, def.columns.map(([key, label]) => ({ key, label })));
  const today = (await query('SELECT CURRENT_DATE AS d')).rows[0].d;
  return { csv, filename: `medicare-${resource}-${today}.csv`, rowCount: rows.length };
}
