// Doctor search, profile, reviews and live slots.
import { query } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import { escapeLike } from '../../utils/sql.js';
import { getPagination, buildMeta } from '../../utils/pagination.js';
import { MAX_BOOKING_DAYS_AHEAD, NEXT_SLOT_SEARCH_DAYS, WEEKDAYS } from '../../config/constants.js';

// "Next free slot" for doctor d within the next N days: the
// doctor_next_free_slot() SQL function (schema.sql) walks day by day and stops
// at the first free slot. It is built on doctor_day_slots(), so the slot rules
// live in exactly one place.
const NEXT_SLOT_JOIN = `
  LEFT JOIN LATERAL doctor_next_free_slot(d.id, ${NEXT_SLOT_SEARCH_DAYS}) ns ON TRUE`;

// ORDER BY options. Only these exact strings can reach the SQL (whitelist).
const SORTS = {
  rating: 'd.rating DESC, d.experience_years DESC',
  fee_low: 'd.consultation_fee ASC, d.rating DESC',
  fee_high: 'd.consultation_fee DESC, d.rating DESC',
  experience: 'd.experience_years DESC, d.rating DESC',
  name: 'u.name ASC',
};

const toNextSlot = (row) =>
  row.next_slot_date ? { date: row.next_slot_date, time: row.next_slot_time } : null;

// ---------------------------------------------------------------------
// GET /api/doctors - search + filters + sort + pagination
// ---------------------------------------------------------------------
export async function listDoctors(q) {
  // R9: deactivated doctors (or deactivated accounts) never show up in search
  const where = ['d.is_available = TRUE', 'u.is_active = TRUE'];
  const params = [];
  const param = (value) => {
    params.push(value);
    return `$${params.length}`;
  };

  if (q.search) {
    // R10: case-insensitive partial match on name, specialization, or symptom.
    // Symptom: "fever" -> keyword "fever" -> General Physician.
    // Also works for a sentence: "I have chest pain" contains keyword "chest pain".
    const like = param(`%${escapeLike(q.search)}%`);
    const text = param(q.search.toLowerCase());
    where.push(`(
      u.name ILIKE ${like}
      OR d.specialization ILIKE ${like}
      OR d.specialization IN (
        SELECT sm.specialization FROM symptom_mappings sm
         WHERE sm.keyword ILIKE ${like}
            OR ${text} LIKE '%' || sm.keyword || '%'
      )
    )`);
  }
  if (q.specialization) where.push(`d.specialization ILIKE ${param(escapeLike(q.specialization))}`);
  if (q.minExperience !== undefined) where.push(`d.experience_years >= ${param(q.minExperience)}`);
  if (q.minRating !== undefined) where.push(`d.rating >= ${param(q.minRating)}`);
  if (q.minFee !== undefined) where.push(`d.consultation_fee >= ${param(q.minFee)}`);
  if (q.maxFee !== undefined) where.push(`d.consultation_fee <= ${param(q.maxFee)}`);
  if (q.availability) {
    const dayOffset = q.availability === 'today' ? 0 : 1;
    where.push(`EXISTS (
      SELECT 1 FROM doctor_day_slots(d.id, CURRENT_DATE + ${dayOffset}) s
       WHERE NOT s.is_booked AND NOT s.is_past
    )`);
  }

  const whereSql = where.join(' AND ');
  const pg = getPagination(q);

  const countResult = await query(
    `SELECT COUNT(*)::INT AS total FROM doctors d JOIN users u ON u.id = d.user_id WHERE ${whereSql}`,
    params
  );

  const { rows } = await query(
    `SELECT d.id, u.name, d.specialization, d.qualifications, d.experience_years,
            d.consultation_fee, d.rating,
            (SELECT COUNT(*) FROM reviews r WHERE r.doctor_id = d.id)::INT AS review_count,
            ns.slot_date AS next_slot_date,
            TO_CHAR(ns.slot_time, 'HH24:MI') AS next_slot_time
       FROM doctors d
       JOIN users u ON u.id = d.user_id
       ${NEXT_SLOT_JOIN}
      WHERE ${whereSql}
      ORDER BY ${SORTS[q.sort]}, d.id
      LIMIT ${param(pg.limit)} OFFSET ${param(pg.offset)}`,
    params
  );

  return {
    doctors: rows.map((r) => ({
      id: r.id,
      name: r.name,
      specialization: r.specialization,
      qualifications: r.qualifications,
      experienceYears: r.experience_years,
      consultationFee: r.consultation_fee,
      rating: r.rating,
      reviewCount: r.review_count,
      nextAvailableSlot: toNextSlot(r),
    })),
    meta: buildMeta(pg, countResult.rows[0].total),
  };
}

// ---------------------------------------------------------------------
// GET /api/doctors/specializations - for the filter chips (from DB, not hard-coded)
// ---------------------------------------------------------------------
export async function listSpecializations() {
  const { rows } = await query(
    `SELECT d.specialization AS name, COUNT(*)::INT AS doctor_count
       FROM doctors d JOIN users u ON u.id = d.user_id
      WHERE d.is_available AND u.is_active
      GROUP BY d.specialization
      ORDER BY d.specialization`
  );
  return rows.map((r) => ({ name: r.name, doctorCount: r.doctor_count }));
}

// Loads a doctor and applies R9: patients can't see deactivated doctors.
async function findVisibleDoctor(doctorId, currentUser) {
  const { rows } = await query(
    `SELECT d.*, u.name, u.email, u.phone, u.is_active
       FROM doctors d JOIN users u ON u.id = d.user_id
      WHERE d.id = $1`,
    [doctorId]
  );
  const doctor = rows[0];
  const visible = doctor && doctor.is_available && doctor.is_active;
  if (!doctor || (!visible && currentUser.role !== 'ADMIN')) {
    throw AppError.notFound('Doctor not found or not available');
  }
  return doctor;
}

// Patient privacy in public reviews: "Priya Sharma" -> "Priya S."
const shortName = (full) => {
  const [first, last] = full.split(' ');
  return last ? `${first} ${last[0]}.` : first;
};

async function fetchReviews(doctorId, { limit, offset }) {
  const { rows } = await query(
    `SELECT r.id, r.rating, r.comment, r.created_at, u.name AS patient_name
       FROM reviews r
       JOIN patients p ON p.id = r.patient_id
       JOIN users u ON u.id = p.user_id
      WHERE r.doctor_id = $1
      ORDER BY r.created_at DESC, r.id DESC
      LIMIT $2 OFFSET $3`,
    [doctorId, limit, offset]
  );
  return rows.map((r) => ({
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    createdAt: r.created_at,
    patientName: shortName(r.patient_name),
  }));
}

// ---------------------------------------------------------------------
// GET /api/doctors/:id - profile page
// ---------------------------------------------------------------------
export async function getDoctorProfile(doctorId, currentUser) {
  const doctor = await findVisibleDoctor(doctorId, currentUser);

  const extra = await query(
    `SELECT (SELECT COUNT(*) FROM reviews r WHERE r.doctor_id = d.id)::INT AS review_count,
            ns.slot_date AS next_slot_date,
            TO_CHAR(ns.slot_time, 'HH24:MI') AS next_slot_time
       FROM doctors d
       ${NEXT_SLOT_JOIN}
      WHERE d.id = $1`,
    [doctorId]
  );
  const reviews = await fetchReviews(doctorId, { limit: 5, offset: 0 });

  return {
    id: doctor.id,
    name: doctor.name,
    email: doctor.email,
    specialization: doctor.specialization,
    qualifications: doctor.qualifications,
    experienceYears: doctor.experience_years,
    consultationFee: doctor.consultation_fee,
    rating: doctor.rating,
    bio: doctor.bio,
    isAvailable: doctor.is_available && doctor.is_active,
    timings: {
      startTime: doctor.start_time.slice(0, 5), // '10:00:00' -> '10:00'
      endTime: doctor.end_time.slice(0, 5),
      slotDurationMinutes: doctor.slot_duration_minutes,
      weeklyOff: doctor.weekly_off,                       // number, for the calendar to disable
      weeklyOffDay: doctor.weekly_off === null ? null : WEEKDAYS[doctor.weekly_off],
    },
    reviewCount: extra.rows[0].review_count,
    nextAvailableSlot: toNextSlot(extra.rows[0]),
    reviews, // latest 5; the full list is paginated at /:id/reviews
  };
}

// ---------------------------------------------------------------------
// GET /api/doctors/:id/reviews - paginated
// ---------------------------------------------------------------------
export async function getDoctorReviews(doctorId, q, currentUser) {
  await findVisibleDoctor(doctorId, currentUser);
  const pg = getPagination(q);
  const total = await query('SELECT COUNT(*)::INT AS total FROM reviews WHERE doctor_id = $1', [doctorId]);
  const reviews = await fetchReviews(doctorId, pg);
  return { reviews, meta: buildMeta(pg, total.rows[0].total) };
}

// ---------------------------------------------------------------------
// GET /api/doctors/:id/slots?date=YYYY-MM-DD - live slots for the slot picker
// ---------------------------------------------------------------------
export async function getDoctorSlots(doctorId, date, currentUser) {
  const doctor = await findVisibleDoctor(doctorId, currentUser);
  await assertBookableDate(date);

  const { rows } = await query(
    `SELECT TO_CHAR(slot_time, 'HH24:MI') AS time, is_booked, is_past
       FROM doctor_day_slots($1, $2::DATE)`,
    [doctorId, date]
  );

  const slots = rows.map((s) => ({
    time: s.time,
    status: s.is_booked ? 'BOOKED' : s.is_past ? 'PAST' : 'AVAILABLE',
  }));

  const isWorkingDay = rows.length > 0;
  return {
    doctorId: doctor.id,
    date,
    isWorkingDay,
    message: isWorkingDay ? undefined : `Doctor is not available on ${WEEKDAYS[doctor.weekly_off]}s (weekly off)`,
    slotDurationMinutes: doctor.slot_duration_minutes,
    availableCount: slots.filter((s) => s.status === 'AVAILABLE').length,
    slots,
  };
}

// Fields that decide which slots a doctor has
export const SCHEDULE_FIELDS = ['startTime', 'endTime', 'slotDurationMinutes', 'weeklyOff'];

/**
 * R1/R2 after a timings change: every upcoming confirmed visit must still be a
 * real slot (inside the hours, on the slot grid, not on the weekly off).
 * Otherwise a visit booked at 10:30 with 30-minute slots would sit between the
 * new 20-minute slots 10:20 and 10:40, and both could be booked on top of it.
 *
 * Call it INSIDE the transaction, AFTER the UPDATE: it reads the new values,
 * and a failure rolls the change back.
 */
export async function assertScheduleKeepsBookings(client, doctorId) {
  const { rows } = await client.query(
    `SELECT COUNT(*)::INT AS n, TO_CHAR(MIN(a.appointment_date), 'DD Mon YYYY') AS first_date
       FROM appointments a
       JOIN doctors d ON d.id = a.doctor_id
      WHERE a.doctor_id = $1
        AND a.status = 'CONFIRMED'
        AND a.appointment_date + a.slot_time > LOCALTIMESTAMP
        AND NOT (
              a.slot_time >= d.start_time
          AND a.appointment_date + a.slot_time + make_interval(mins => d.slot_duration_minutes)
                <= a.appointment_date + d.end_time
          AND (EXTRACT(EPOCH FROM (a.slot_time - d.start_time))::INT / 60) % d.slot_duration_minutes = 0
          AND (d.weekly_off IS NULL OR EXTRACT(DOW FROM a.appointment_date)::INT <> d.weekly_off)
        )`,
    [doctorId]
  );
  const { n, first_date: firstDate } = rows[0];
  if (n > 0) {
    throw AppError.conflict(
      `${n} upcoming appointment(s) would not fit the new timings (first on ${firstDate}). ` +
      'Reschedule or cancel them first, then change the timings.'
    );
  }
}

/**
 * R2: a date can be booked only from today up to MAX_BOOKING_DAYS_AHEAD.
 * Exported because the appointments module uses the same rule.
 */
export async function assertBookableDate(date) {
  // "date - CURRENT_DATE" = number of days from today (negative = past)
  const { rows } = await query('SELECT ($1::DATE - CURRENT_DATE) AS days_ahead', [date]);
  const daysAhead = rows[0].days_ahead;

  if (daysAhead < 0) throw AppError.badRequest('Invalid date: cannot book a past date');
  if (daysAhead > MAX_BOOKING_DAYS_AHEAD) {
    throw AppError.badRequest(`Invalid date: bookings open only ${MAX_BOOKING_DAYS_AHEAD} days in advance`);
  }
}
