// Appointment booking and life-cycle - the core business logic of MediCare.
//
// Status flow:   CONFIRMED --(doctor)--> COMPLETED
//                CONFIRMED --(doctor)--> NO_SHOW
//                CONFIRMED --(patient/admin)--> CANCELLED
// COMPLETED / NO_SHOW / CANCELLED are final.
import { query, withTransaction } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import { escapeLike } from '../../utils/sql.js';
import { getPagination, buildMeta } from '../../utils/pagination.js';
import { WEEKDAYS } from '../../config/constants.js';
import { assertBookableDate } from '../doctors/doctors.service.js';

// ---------------------------------------------------------------------
// Shared SELECT: one appointment row with patient, doctor, Rx and review info
// ---------------------------------------------------------------------
const BASE_SELECT = `
  SELECT a.id, a.appointment_date, TO_CHAR(a.slot_time, 'HH24:MI') AS slot_time,
         a.reason, a.status, a.consultation_fee, a.created_at, a.updated_at,
         a.patient_id, pu.name AS patient_name, pu.phone AS patient_phone,
         p.gender, p.blood_group, p.allergies, DATE_PART('year', AGE(p.date_of_birth))::INT AS age,
         a.doctor_id, du.name AS doctor_name, d.specialization,
         rx.id AS prescription_id,
         (rv.id IS NOT NULL) AS has_review,
         (a.appointment_date + a.slot_time) > LOCALTIMESTAMP AS in_future
    FROM appointments a
    JOIN patients p  ON p.id = a.patient_id
    JOIN users pu    ON pu.id = p.user_id
    JOIN doctors d   ON d.id = a.doctor_id
    JOIN users du    ON du.id = d.user_id
    LEFT JOIN prescriptions rx ON rx.appointment_id = a.id
    LEFT JOIN reviews rv       ON rv.appointment_id = a.id`;

function toAppointment(r) {
  const isActive = r.status === 'CONFIRMED' && r.in_future;
  return {
    id: r.id,
    date: r.appointment_date,
    slotTime: r.slot_time,
    reason: r.reason,
    status: r.status,
    consultationFee: r.consultation_fee,
    createdAt: r.created_at,
    // age / gender / blood group / allergies: the doctor checks these before prescribing
    patient: {
      id: r.patient_id, name: r.patient_name, phone: r.patient_phone,
      age: r.age, gender: r.gender, bloodGroup: r.blood_group, allergies: r.allergies,
    },
    doctor: { id: r.doctor_id, name: r.doctor_name, specialization: r.specialization },
    prescriptionId: r.prescription_id,
    hasReview: r.has_review,
    // Hints for the UI - the backend still re-checks every rule on each action
    canCancel: isActive,
    canReschedule: isActive,
    canReview: r.status === 'COMPLETED' && !r.has_review,
  };
}

// R6: who may see/act on an appointment
function assertCanView(appt, user) {
  const allowed =
    user.role === 'ADMIN' ||
    (user.role === 'PATIENT' && appt.patient_id === user.patientId) ||
    (user.role === 'DOCTOR' && appt.doctor_id === user.doctorId);
  if (!allowed) throw AppError.forbidden('You do not have access to this appointment');
}

function assertPatientOrAdminOwner(appt, user) {
  const allowed = user.role === 'ADMIN' || (user.role === 'PATIENT' && appt.patient_id === user.patientId);
  if (!allowed) throw AppError.forbidden('You can only change your own appointments');
}

// ---------------------------------------------------------------------
// Validation helpers (R2, R9, R1)
// ---------------------------------------------------------------------

// R9: doctor must exist, be available and have an active account
async function getBookableDoctor(doctorId, db = { query }) {
  const { rows } = await db.query(
    `SELECT d.id, d.consultation_fee, d.is_available, u.is_active, u.name,
            TO_CHAR(d.start_time, 'HH24:MI') AS start_time, TO_CHAR(d.end_time, 'HH24:MI') AS end_time,
            d.slot_duration_minutes, d.weekly_off
       FROM doctors d JOIN users u ON u.id = d.user_id
      WHERE d.id = $1`,
    [doctorId]
  );
  const doctor = rows[0];
  if (!doctor) throw AppError.notFound('Doctor not found');
  if (!doctor.is_available || !doctor.is_active) {
    throw AppError.badRequest(`${doctor.name} is not accepting appointments at the moment`);
  }
  return doctor;
}

// R2 + R1: is (date, time) a real, future, free slot of this doctor?
async function assertSlotFree(doctor, date, slotTime, db = { query }) {
  const { rows } = await db.query(
    `SELECT TO_CHAR(slot_time, 'HH24:MI') AS time, is_booked, is_past
       FROM doctor_day_slots($1, $2::DATE)`,
    [doctor.id, date]
  );

  if (rows.length === 0) {
    throw AppError.badRequest(
      `Invalid date: the doctor does not work on ${WEEKDAYS[doctor.weekly_off]}s (weekly off)`
    );
  }

  const slot = rows.find((s) => s.time === slotTime);
  if (!slot) {
    throw AppError.badRequest(
      `Invalid slot: ${slotTime} is not a valid slot. ` +
      `This doctor sees patients ${doctor.start_time}-${doctor.end_time}, every ${doctor.slot_duration_minutes} minutes.`
    );
  }
  if (slot.is_past) throw AppError.badRequest('Invalid slot: this time has already passed');
  if (slot.is_booked) throw AppError.conflict('Slot already booked, please pick another');
}

// R3 (S): the patient can't be in two places at once.
// Doctors have different slot lengths (20 or 30 minutes), so this checks that
// the two time ranges OVERLAP, not only that the start times are equal:
// 10:00-10:30 with one doctor blocks 10:20-10:40 with another.
async function assertPatientFree(patientId, date, slotTime, durationMinutes, excludeAppointmentId, db = { query }) {
  const { rows } = await db.query(
    `SELECT du.name AS doctor_name, TO_CHAR(a.slot_time, 'HH24:MI') AS time
       FROM appointments a
       JOIN doctors d ON d.id = a.doctor_id
       JOIN users du  ON du.id = d.user_id
      WHERE a.patient_id = $1 AND a.appointment_date = $2::DATE
        AND a.status <> 'CANCELLED'
        AND a.id <> COALESCE($5, 0)
        AND a.appointment_date + a.slot_time < $2::DATE + $3::TIME + make_interval(mins => $4::INT)
        AND $2::DATE + $3::TIME < a.appointment_date + a.slot_time + make_interval(mins => d.slot_duration_minutes)`,
    [patientId, date, slotTime, durationMinutes, excludeAppointmentId ?? null]
  );
  if (rows[0]) {
    throw AppError.conflict(
      `You already have an appointment at ${rows[0].time} with ${rows[0].doctor_name} that overlaps this time`
    );
  }
}

// Lock one appointment row for the rest of the transaction (SELECT ... FOR UPDATE).
// If two requests try to change the same appointment at once (e.g. patient
// cancels while doctor marks complete), the second waits for the first to
// finish and then sees the updated status - no lost updates.
async function lockAppointment(client, id) {
  const { rows } = await client.query(
    `SELECT a.*, (a.appointment_date + a.slot_time) > LOCALTIMESTAMP AS in_future
       FROM appointments a WHERE a.id = $1 FOR UPDATE`,
    [id]
  );
  if (!rows[0]) throw AppError.notFound('Appointment not found');
  return rows[0];
}

// ---------------------------------------------------------------------
// GET one
// ---------------------------------------------------------------------
export async function getAppointment(id, user) {
  const { rows } = await query(`${BASE_SELECT} WHERE a.id = $1`, [id]);
  if (!rows[0]) throw AppError.notFound('Appointment not found');
  assertCanView(rows[0], user);
  return toAppointment(rows[0]);
}

// ---------------------------------------------------------------------
// POST - book
// ---------------------------------------------------------------------
export async function bookAppointment(user, { doctorId, date, slotTime, reason, patientId }) {
  let targetPatientId = user.patientId;

  if (user.role === 'ADMIN') {
    if (!patientId) throw AppError.badRequest('patientId is required when an admin books an appointment');
    const { rows } = await query(
      'SELECT p.id FROM patients p JOIN users u ON u.id = p.user_id WHERE p.id = $1 AND u.is_active',
      [patientId]
    );
    if (!rows[0]) throw AppError.notFound('Patient not found or inactive');
    targetPatientId = patientId;
  }

  const doctor = await getBookableDoctor(doctorId);   // R9
  await assertBookableDate(date);                     // R2: not past, not too far ahead
  await assertSlotFree(doctor, date, slotTime);       // R2 + R1
  await assertPatientFree(targetPatientId, date, slotTime, doctor.slot_duration_minutes); // R3

  // If two patients pass the checks above at the same moment, the partial
  // UNIQUE index uq_appointments_doctor_slot lets only one INSERT succeed;
  // the other gets a 409 "Slot already booked" from errorHandler.
  const { rows } = await query(
    `INSERT INTO appointments (patient_id, doctor_id, appointment_date, slot_time, reason, consultation_fee)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [targetPatientId, doctor.id, date, slotTime, reason, doctor.consultation_fee]
  );

  return getAppointment(rows[0].id, user);
}

// ---------------------------------------------------------------------
// GET list - scoped by role (R6) + filters + pagination
// ---------------------------------------------------------------------
export async function listAppointments(user, q) {
  const where = [];
  const params = [];
  const param = (v) => {
    params.push(v);
    return `$${params.length}`;
  };

  // R6: scope by the logged-in user - this is what stops data leaks
  if (user.role === 'PATIENT') where.push(`a.patient_id = ${param(user.patientId)}`);
  if (user.role === 'DOCTOR') where.push(`a.doctor_id = ${param(user.doctorId)}`);
  if (user.role === 'ADMIN') {
    if (q.doctorId) where.push(`a.doctor_id = ${param(q.doctorId)}`);
    if (q.patientId) where.push(`a.patient_id = ${param(q.patientId)}`);
  }

  // Upcoming = still going to happen. Past = everything else.
  const UPCOMING = `(a.status = 'CONFIRMED' AND (a.appointment_date + a.slot_time) > LOCALTIMESTAMP)`;
  let orderBy = 'a.appointment_date DESC, a.slot_time DESC';
  if (q.scope === 'upcoming') {
    where.push(UPCOMING);
    orderBy = 'a.appointment_date ASC, a.slot_time ASC';
  } else if (q.scope === 'past') {
    where.push(`NOT ${UPCOMING}`);
  } else if (q.scope === 'today') {
    where.push('a.appointment_date = CURRENT_DATE');
    orderBy = 'a.slot_time ASC';
  }

  if (q.status) where.push(`a.status = ${param(q.status)}`);
  if (q.date) where.push(`a.appointment_date = ${param(q.date)}`);
  if (q.dateFrom) where.push(`a.appointment_date >= ${param(q.dateFrom)}`);
  if (q.dateTo) where.push(`a.appointment_date <= ${param(q.dateTo)}`);
  if (q.search) {
    const like = param(`%${escapeLike(q.search)}%`);
    const idMatch = /^\d+$/.test(q.search) ? ` OR a.id = ${param(Number(q.search))}` : '';
    where.push(`(pu.name ILIKE ${like} OR du.name ILIKE ${like} OR d.specialization ILIKE ${like}
                 OR a.reason ILIKE ${like}${idMatch})`);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const pg = getPagination(q);

  const countSql = `SELECT COUNT(*)::INT AS total FROM (${BASE_SELECT} ${whereSql}) t`;
  const total = (await query(countSql, params)).rows[0].total;

  const { rows } = await query(
    `${BASE_SELECT} ${whereSql} ORDER BY ${orderBy}, a.id DESC LIMIT ${param(pg.limit)} OFFSET ${param(pg.offset)}`,
    params
  );

  return { appointments: rows.map(toAppointment), meta: buildMeta(pg, total) };
}

// ---------------------------------------------------------------------
// PATCH cancel - patient (own) / admin (any)
// ---------------------------------------------------------------------
export async function cancelAppointment(id, user) {
  await withTransaction(async (client) => {
    const appt = await lockAppointment(client, id);
    assertPatientOrAdminOwner(appt, user);

    // R3
    if (appt.status === 'COMPLETED') throw AppError.badRequest('Cannot cancel a completed appointment');
    if (appt.status === 'CANCELLED') throw AppError.badRequest('Appointment is already cancelled');
    if (appt.status === 'NO_SHOW') throw AppError.badRequest('Cannot cancel an appointment marked as no-show');
    if (!appt.in_future) throw AppError.badRequest('Cannot cancel an appointment whose time has already passed');

    await client.query(`UPDATE appointments SET status = 'CANCELLED' WHERE id = $1`, [id]);
  });
  return getAppointment(id, user);
}

// ---------------------------------------------------------------------
// PATCH reschedule - same doctor, new date/slot
// ---------------------------------------------------------------------
export async function rescheduleAppointment(id, user, { date, slotTime }) {
  await withTransaction(async (client) => {
    const appt = await lockAppointment(client, id);
    assertPatientOrAdminOwner(appt, user);

    // R3
    if (appt.status === 'COMPLETED') throw AppError.badRequest('Cannot reschedule a completed appointment');
    if (appt.status !== 'CONFIRMED') {
      throw AppError.badRequest(`Cannot reschedule an appointment that is ${appt.status.toLowerCase()}`);
    }
    if (!appt.in_future) throw AppError.badRequest('Cannot reschedule an appointment whose time has already passed');
    if (appt.appointment_date === date && appt.slot_time.slice(0, 5) === slotTime) {
      throw AppError.badRequest('Please choose a different date or time');
    }

    const doctor = await getBookableDoctor(appt.doctor_id, client); // R9 (doctor may have gone on leave)
    await assertBookableDate(date);
    await assertSlotFree(doctor, date, slotTime, client);
    await assertPatientFree(appt.patient_id, date, slotTime, doctor.slot_duration_minutes, appt.id, client);

    await client.query(
      'UPDATE appointments SET appointment_date = $1, slot_time = $2 WHERE id = $3',
      [date, slotTime, id]
    );
  });
  return getAppointment(id, user);
}

// ---------------------------------------------------------------------
// PATCH status - doctor (own) / admin marks COMPLETED or NO_SHOW
// ---------------------------------------------------------------------
export async function updateStatus(id, user, { status }) {
  await withTransaction(async (client) => {
    const appt = await lockAppointment(client, id);

    const allowed = user.role === 'ADMIN' || (user.role === 'DOCTOR' && appt.doctor_id === user.doctorId);
    if (!allowed) throw AppError.forbidden('You can only update appointments in your own queue');

    if (appt.status !== 'CONFIRMED') {
      throw AppError.badRequest(`Appointment is already ${appt.status.toLowerCase().replace('_', '-')}`);
    }

    const { rows } = await client.query('SELECT $1::DATE > CURRENT_DATE AS is_future_day', [appt.appointment_date]);
    if (rows[0].is_future_day) {
      throw AppError.badRequest('Cannot mark a future appointment as completed or no-show');
    }
    // A patient may come early, so COMPLETED is fine before the slot time.
    // NO_SHOW means "didn't turn up", which can't be known before the slot starts.
    if (status === 'NO_SHOW' && appt.in_future) {
      throw AppError.badRequest(`Cannot mark a no-show before the slot time (${appt.slot_time.slice(0, 5)})`);
    }

    await client.query('UPDATE appointments SET status = $1 WHERE id = $2', [status, id]);
  });
  return getAppointment(id, user);
}

// ---------------------------------------------------------------------
// GET queue - doctor's appointments for one day, in slot order
// ---------------------------------------------------------------------
export async function getQueue(user, { date, doctorId }) {
  const targetDoctorId = user.role === 'DOCTOR' ? user.doctorId : doctorId;
  if (!targetDoctorId) throw AppError.badRequest('doctorId is required');

  // The day to show: the requested date, or today in the hospital timezone
  const day = (await query('SELECT COALESCE($1::DATE, CURRENT_DATE) AS d', [date ?? null])).rows[0].d;

  const { rows } = await query(
    `SELECT a.id, TO_CHAR(a.slot_time, 'HH24:MI') AS slot_time, a.reason, a.status,
            (a.appointment_date + a.slot_time) <= LOCALTIMESTAMP AS has_started,
            a.patient_id, pu.name AS patient_name, pu.phone AS patient_phone,
            pt.gender, pt.blood_group, pt.allergies,
            DATE_PART('year', AGE(pt.date_of_birth))::INT AS age,
            rx.id AS prescription_id
       FROM appointments a
       JOIN patients pt ON pt.id = a.patient_id
       JOIN users pu    ON pu.id = pt.user_id
       LEFT JOIN prescriptions rx ON rx.appointment_id = a.id
      WHERE a.doctor_id = $1 AND a.appointment_date = $2
      ORDER BY a.slot_time`,
    [targetDoctorId, day]
  );

  const count = (s) => rows.filter((r) => r.status === s).length;
  const active = rows.filter((r) => r.status !== 'CANCELLED'); // cancelled visits don't take a queue number

  return {
    date: day,
    summary: {
      total: active.length,
      waiting: count('CONFIRMED'),
      completed: count('COMPLETED'),
      noShow: count('NO_SHOW'),
      cancelled: count('CANCELLED'),
    },
    queue: active.map((r, i) => ({
      queueNumber: i + 1,
      appointmentId: r.id,
      slotTime: r.slot_time,
      status: r.status,
      hasStarted: r.has_started, // No-show is allowed only once the slot has started
      reason: r.reason,
      prescriptionId: r.prescription_id,
      patient: {
        id: r.patient_id,
        name: r.patient_name,
        phone: r.patient_phone,
        age: r.age,
        gender: r.gender,
        bloodGroup: r.blood_group,
        allergies: r.allergies, // shown to the doctor before prescribing
      },
    })),
  };
}
