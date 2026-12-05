// Lab tests: catalogue + bookings + report upload/download.
//
// Booking status flow (forward only):
//   BOOKED -> SAMPLE_COLLECTED -> REPORT_READY (needs an uploaded report)
import fs from 'node:fs';
import { query } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import { escapeLike, buildUpdate } from '../../utils/sql.js';
import { getPagination, buildMeta } from '../../utils/pagination.js';
import { reportFilePath } from '../../config/uploads.js';

const MAX_LAB_BOOKING_DAYS_AHEAD = 30;
const STATUS_ORDER = ['BOOKED', 'SAMPLE_COLLECTED', 'REPORT_READY'];

// =====================================================================
// Catalogue
// =====================================================================
const toLabTest = (r) => ({
  id: r.id,
  name: r.name,
  description: r.description,
  price: r.price,
  turnaroundHours: r.turnaround_hours,
  isActive: r.is_active,
});

export async function listLabTests(user, q) {
  const where = [];
  const params = [];
  const param = (v) => {
    params.push(v);
    return `$${params.length}`;
  };
  if (!(q.includeInactive && user.role === 'ADMIN')) where.push('is_active');
  if (q.search) {
    const like = param(`%${escapeLike(q.search)}%`);
    where.push(`(name ILIKE ${like} OR description ILIKE ${like})`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const pg = getPagination(q);
  const total = (await query(`SELECT COUNT(*)::INT AS total FROM lab_tests ${whereSql}`, params)).rows[0].total;
  const { rows } = await query(
    `SELECT * FROM lab_tests ${whereSql} ORDER BY name LIMIT ${param(pg.limit)} OFFSET ${param(pg.offset)}`,
    params
  );
  return { labTests: rows.map(toLabTest), meta: buildMeta(pg, total) };
}

export async function createLabTest(data) {
  const { rows } = await query(
    `INSERT INTO lab_tests (name, description, price, turnaround_hours)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [data.name, data.description ?? null, data.price, data.turnaroundHours]
  );
  return toLabTest(rows[0]); // duplicate name -> 409 via errorHandler (lab_tests_name_key)
}

export async function updateLabTest(id, data) {
  const { setClause, values } = buildUpdate(data, {
    name: 'name', description: 'description', price: 'price', turnaroundHours: 'turnaround_hours', isActive: 'is_active',
  });
  const { rows } = await query(
    `UPDATE lab_tests SET ${setClause} WHERE id = $${values.length + 1} RETURNING *`,
    [...values, id]
  );
  if (!rows[0]) throw AppError.notFound('Lab test not found');
  return toLabTest(rows[0]);
}

// =====================================================================
// Bookings
// =====================================================================
const BOOKING_SELECT = `
  SELECT lb.*, lt.name AS test_name, lt.turnaround_hours,
         pu.name AS patient_name, du.name AS doctor_name
    FROM lab_bookings lb
    JOIN lab_tests lt ON lt.id = lb.lab_test_id
    JOIN patients p   ON p.id = lb.patient_id
    JOIN users pu     ON pu.id = p.user_id
    LEFT JOIN doctors d ON d.id = lb.ordered_by_doctor_id
    LEFT JOIN users du  ON du.id = d.user_id`;

function toBooking(r) {
  return {
    id: r.id,
    test: { id: r.lab_test_id, name: r.test_name, turnaroundHours: r.turnaround_hours },
    patient: { id: r.patient_id, name: r.patient_name },
    orderedBy: r.ordered_by_doctor_id ? { doctorId: r.ordered_by_doctor_id, name: r.doctor_name } : null,
    prescriptionId: r.prescription_id,
    bookingDate: r.booking_date,
    price: r.price,
    status: r.status,
    reportAvailable: r.status === 'REPORT_READY' && Boolean(r.report_url),
    // The real file location is never sent - the client uses this API path.
    reportDownloadUrl: r.status === 'REPORT_READY' ? `/api/lab-bookings/${r.id}/report` : null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

// R6: patient -> own; doctor -> tests they ordered; admin -> all
function assertCanView(b, user) {
  const ok =
    user.role === 'ADMIN' ||
    (user.role === 'PATIENT' && b.patient_id === user.patientId) ||
    (user.role === 'DOCTOR' && b.ordered_by_doctor_id === user.doctorId);
  if (!ok) throw AppError.forbidden('You do not have access to this lab booking');
}

async function findBooking(id) {
  const { rows } = await query(`${BOOKING_SELECT} WHERE lb.id = $1`, [id]);
  if (!rows[0]) throw AppError.notFound('Lab booking not found');
  return rows[0];
}

export async function getBooking(id, user) {
  const b = await findBooking(id);
  assertCanView(b, user);
  return toBooking(b);
}

// ---------------------------------------------------------------------
// POST - patient books for self; doctor orders for own patient; admin for anyone
// ---------------------------------------------------------------------
export async function createBooking(user, { labTestId, bookingDate, patientId, prescriptionId }) {
  let targetPatientId = user.patientId;
  let orderedBy = null;

  if (user.role !== 'PATIENT') {
    if (!patientId) throw AppError.badRequest('patientId is required');
    targetPatientId = patientId;
  }

  if (user.role === 'DOCTOR') {
    orderedBy = user.doctorId;
    // A doctor can order tests only for patients they have seen (R6)
    const seen = await query('SELECT 1 FROM appointments WHERE doctor_id = $1 AND patient_id = $2 LIMIT 1', [user.doctorId, patientId]);
    if (!seen.rows[0]) throw AppError.forbidden('You can only order lab tests for your own patients');
  }

  if (prescriptionId) {
    const rx = await query('SELECT patient_id, doctor_id FROM prescriptions WHERE id = $1', [prescriptionId]);
    if (!rx.rows[0] || rx.rows[0].patient_id !== targetPatientId) {
      throw AppError.badRequest('Prescription does not belong to this patient');
    }
    if (user.role === 'DOCTOR' && rx.rows[0].doctor_id !== user.doctorId) {
      throw AppError.forbidden('You can only link your own prescriptions');
    }
  }

  const test = (await query('SELECT * FROM lab_tests WHERE id = $1 AND is_active', [labTestId])).rows[0];
  if (!test) throw AppError.notFound('Lab test not found');

  // Date: today .. +30 days (defaults to today)
  const { rows: d } = await query(
    'SELECT COALESCE($1::DATE, CURRENT_DATE) AS day, (COALESCE($1::DATE, CURRENT_DATE) - CURRENT_DATE) AS ahead',
    [bookingDate ?? null]
  );
  if (d[0].ahead < 0) throw AppError.badRequest('Booking date cannot be in the past');
  if (d[0].ahead > MAX_LAB_BOOKING_DAYS_AHEAD) {
    throw AppError.badRequest(`Lab tests can be booked at most ${MAX_LAB_BOOKING_DAYS_AHEAD} days ahead`);
  }

  // Avoid accidental duplicates: same test, same day, still in progress
  const dup = await query(
    `SELECT id FROM lab_bookings
      WHERE patient_id = $1 AND lab_test_id = $2 AND booking_date = $3 AND status <> 'REPORT_READY'`,
    [targetPatientId, labTestId, d[0].day]
  );
  if (dup.rows[0]) throw AppError.conflict(`${test.name} is already booked for this date (booking #${dup.rows[0].id})`);

  const { rows } = await query(
    `INSERT INTO lab_bookings (patient_id, lab_test_id, ordered_by_doctor_id, prescription_id, booking_date, price)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [targetPatientId, labTestId, orderedBy, prescriptionId ?? null, d[0].day, test.price]
  );
  return getBooking(rows[0].id, user);
}

// ---------------------------------------------------------------------
// GET list
// ---------------------------------------------------------------------
export async function listBookings(user, q) {
  const where = [];
  const params = [];
  const param = (v) => {
    params.push(v);
    return `$${params.length}`;
  };

  if (user.role === 'PATIENT') where.push(`lb.patient_id = ${param(user.patientId)}`);
  if (user.role === 'DOCTOR') where.push(`lb.ordered_by_doctor_id = ${param(user.doctorId)}`);
  if (q.patientId && user.role !== 'PATIENT') where.push(`lb.patient_id = ${param(q.patientId)}`);
  if (q.status) where.push(`lb.status = ${param(q.status)}`);
  if (q.search) {
    const like = param(`%${escapeLike(q.search)}%`);
    where.push(`(lt.name ILIKE ${like} OR pu.name ILIKE ${like})`);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const pg = getPagination(q);
  const total = (await query(`SELECT COUNT(*)::INT AS total FROM (${BOOKING_SELECT} ${whereSql}) t`, params)).rows[0].total;
  const { rows } = await query(
    `${BOOKING_SELECT} ${whereSql}
      ORDER BY lb.booking_date DESC, lb.id DESC
      LIMIT ${param(pg.limit)} OFFSET ${param(pg.offset)}`,
    params
  );
  return { bookings: rows.map(toBooking), meta: buildMeta(pg, total) };
}

// ---------------------------------------------------------------------
// PATCH status - admin (lab staff) moves the booking forward
// ---------------------------------------------------------------------
export async function updateBookingStatus(id, user, { status }) {
  const b = await findBooking(id);
  if (STATUS_ORDER.indexOf(status) <= STATUS_ORDER.indexOf(b.status)) {
    throw AppError.badRequest(`Status can only move forward (currently ${b.status})`);
  }
  if (status === 'REPORT_READY') {
    throw AppError.badRequest('Upload the report file to mark the test as Report Ready');
  }
  // The patient comes to the lab on the booking date - a sample can't be
  // collected before that day (compared in the DB, in the hospital time zone).
  const { rows } = await query('SELECT $1::DATE > CURRENT_DATE AS future', [b.booking_date]);
  if (rows[0].future) {
    throw AppError.badRequest(`This test is booked for ${b.booking_date}. The sample can be collected on or after that day.`);
  }
  await query('UPDATE lab_bookings SET status = $1 WHERE id = $2', [status, id]);
  return getBooking(id, user);
}

// ---------------------------------------------------------------------
// POST report - admin uploads the file -> REPORT_READY
// ---------------------------------------------------------------------
export async function attachReport(id, user, file) {
  if (!file) throw AppError.badRequest('Attach the report file in the "report" form field');
  const b = await findBooking(id);
  if (b.status === 'BOOKED') throw AppError.badRequest('Mark the sample as collected before uploading the report');

  await query(
    `UPDATE lab_bookings SET status = 'REPORT_READY', report_url = $1 WHERE id = $2`,
    [`/uploads/reports/${file.filename}`, id]
  );

  // Replacing an earlier upload: remove the old file (keep the shared demo sample)
  if (b.report_url && !b.report_url.endsWith('sample-lab-report.pdf')) {
    fs.promises.unlink(reportFilePath(b.report_url)).catch(() => {});
  }
  return getBooking(id, user);
}

// ---------------------------------------------------------------------
// GET report - returns the file path to stream, after the access check
// ---------------------------------------------------------------------
export async function getReportFile(id, user) {
  const b = await findBooking(id);
  assertCanView(b, user);
  if (b.status !== 'REPORT_READY' || !b.report_url) throw AppError.notFound('Report is not ready yet');

  const filePath = reportFilePath(b.report_url);
  if (!fs.existsSync(filePath)) throw AppError.notFound('Report file is missing. Please contact the lab.');

  const ext = filePath.split('.').pop();
  const safeTest = b.test_name.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return { filePath, downloadName: `MediCare-Report-${b.id}-${safeTest}.${ext}` };
}
