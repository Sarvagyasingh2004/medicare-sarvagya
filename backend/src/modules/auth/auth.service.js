// Business logic for authentication and the logged-in user's own profile.
// Controllers call these functions; these functions talk to the database.
import bcrypt from 'bcryptjs';
import { query, withTransaction } from '../../config/db.js';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { camelizeRow } from '../../utils/case.js';
import { buildUpdate } from '../../utils/sql.js';
import { signToken } from '../../middlewares/auth.js';
import { SCHEDULE_FIELDS, assertScheduleKeepsBookings } from '../doctors/doctors.service.js';

// Used when the email doesn't exist, so a login with an unknown email takes
// the same time as one with a wrong password. Otherwise an attacker could
// time the responses to find out which emails are registered.
const DUMMY_HASH = '$2b$10$koD9/RlYD3L71KbQjyNQ0OW4hQFuNWvANXkxDp.7UWfQWSrWCK/D6';

const publicUser = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  phone: u.phone,
  role: u.role,
});

function authResponse(user) {
  return { token: signToken(user), user: publicUser(user) };
}

// ---------------------------------------------------------------------
// Register - creates a PATIENT (user row + patient profile row together)
// ---------------------------------------------------------------------
export async function registerPatient({ name, email, password, phone }) {
  // Friendly early check. The UNIQUE index on LOWER(email) is the real guard:
  // if two people register the same email at the same moment, the DB rejects
  // the second one and errorHandler turns it into the same 409.
  const existing = await query('SELECT 1 FROM users WHERE LOWER(email) = LOWER($1)', [email]);
  if (existing.rowCount > 0) throw AppError.conflict('Email is already registered');

  const passwordHash = await bcrypt.hash(password, env.BCRYPT_SALT_ROUNDS);

  const user = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO users (name, email, password_hash, phone, role)
       VALUES ($1, $2, $3, $4, 'PATIENT')
       RETURNING id, name, email, phone, role`,
      [name, email, passwordHash, phone]
    );
    await client.query('INSERT INTO patients (user_id) VALUES ($1)', [rows[0].id]);
    return rows[0];
  });

  return authResponse(user); // logged in straight after registering
}

// ---------------------------------------------------------------------
// Login
// ---------------------------------------------------------------------
export async function login({ email, password }) {
  const { rows } = await query(
    `SELECT id, name, email, phone, role, is_active, password_hash, token_version
       FROM users
      WHERE LOWER(email) = LOWER($1)`,
    [email]
  );
  const user = rows[0];

  const passwordOk = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);

  // Same message for "no such email" and "wrong password" - never reveal which one.
  if (!user || !passwordOk) throw AppError.unauthorized('Invalid email or password');

  if (!user.is_active) {
    throw AppError.forbidden('Your account has been deactivated. Please contact the hospital admin.');
  }

  return authResponse(user);
}

// ---------------------------------------------------------------------
// Me - the logged-in user + their role-specific profile
// ---------------------------------------------------------------------
export async function getMe(userId) {
  const { rows } = await query(
    'SELECT id, name, email, phone, role, created_at FROM users WHERE id = $1',
    [userId]
  );
  const user = rows[0];
  if (!user) throw AppError.notFound('User not found');

  let profile = null;

  if (user.role === 'PATIENT') {
    const res = await query(
      `SELECT id, date_of_birth, gender, blood_group, address, allergies, emergency_contact,
              DATE_PART('year', AGE(date_of_birth))::INT AS age
         FROM patients WHERE user_id = $1`,
      [userId]
    );
    profile = camelizeRow(res.rows[0]);
  } else if (user.role === 'DOCTOR') {
    const res = await query(
      `SELECT id, specialization, qualifications, experience_years, consultation_fee, rating, bio,
              TO_CHAR(start_time, 'HH24:MI') AS start_time,
              TO_CHAR(end_time,   'HH24:MI') AS end_time,
              slot_duration_minutes, weekly_off, is_available
         FROM doctors WHERE user_id = $1`,
      [userId]
    );
    profile = camelizeRow(res.rows[0]);
  }

  return { ...publicUser(user), createdAt: user.created_at, profile };
}

// ---------------------------------------------------------------------
// Update my profile (name/phone for everyone + role-specific fields)
// ---------------------------------------------------------------------
const USER_COLUMNS = { name: 'name', phone: 'phone' };

const PATIENT_COLUMNS = {
  dateOfBirth: 'date_of_birth',
  gender: 'gender',
  bloodGroup: 'blood_group',
  address: 'address',
  allergies: 'allergies',
  emergencyContact: 'emergency_contact',
};

const DOCTOR_COLUMNS = {
  specialization: 'specialization',
  qualifications: 'qualifications',
  experienceYears: 'experience_years',
  consultationFee: 'consultation_fee',
  bio: 'bio',
  startTime: 'start_time',
  endTime: 'end_time',
  slotDurationMinutes: 'slot_duration_minutes',
  weeklyOff: 'weekly_off',
};

export async function updateMe(currentUser, data) {
  const profileColumns =
    currentUser.role === 'PATIENT' ? PATIENT_COLUMNS
      : currentUser.role === 'DOCTOR' ? DOCTOR_COLUMNS
        : {};

  // Reject fields that don't belong to this role (e.g. a patient sending consultationFee)
  const allowed = new Set([...Object.keys(USER_COLUMNS), ...Object.keys(profileColumns)]);
  const notAllowed = Object.keys(data).filter((k) => !allowed.has(k));
  if (notAllowed.length) {
    throw AppError.badRequest(`These fields cannot be updated for role ${currentUser.role}: ${notAllowed.join(', ')}`);
  }

  const userUpdate = buildUpdate(data, USER_COLUMNS);
  const profileUpdate = buildUpdate(data, profileColumns);

  if (!userUpdate.values.length && !profileUpdate.values.length) {
    throw AppError.badRequest('Nothing to update');
  }

  await withTransaction(async (client) => {
    if (userUpdate.values.length) {
      await client.query(
        `UPDATE users SET ${userUpdate.setClause} WHERE id = $${userUpdate.values.length + 1}`,
        [...userUpdate.values, currentUser.id]
      );
    }
    if (profileUpdate.values.length) {
      const table = currentUser.role === 'PATIENT' ? 'patients' : 'doctors';
      await client.query(
        `UPDATE ${table} SET ${profileUpdate.setClause} WHERE user_id = $${profileUpdate.values.length + 1}`,
        [...profileUpdate.values, currentUser.id]
      );
      if (currentUser.role === 'DOCTOR' && SCHEDULE_FIELDS.some((f) => data[f] !== undefined)) {
        await assertScheduleKeepsBookings(client, currentUser.doctorId);
      }
    }
  });

  return getMe(currentUser.id);
}

// ---------------------------------------------------------------------
// Change password
// ---------------------------------------------------------------------
export async function changePassword(userId, { currentPassword, newPassword }) {
  const { rows } = await query('SELECT password_hash FROM users WHERE id = $1', [userId]);
  if (!rows[0]) throw AppError.notFound('User not found');

  const ok = await bcrypt.compare(currentPassword, rows[0].password_hash);
  // 400, not 401: the user IS logged in, they just typed the old password wrong.
  // (A 401 would make the frontend log them out.)
  if (!ok) {
    throw AppError.badRequest('Current password is incorrect', [
      { field: 'currentPassword', message: 'Current password is incorrect' },
    ]);
  }

  const newHash = await bcrypt.hash(newPassword, env.BCRYPT_SALT_ROUNDS);
  // Bump the token version: every token issued before now stops working
  // (other devices, or a stolen token). Then hand this user a fresh one.
  const { rows: updated } = await query(
    `UPDATE users SET password_hash = $1, token_version = token_version + 1
      WHERE id = $2
      RETURNING id, email, role, token_version`,
    [newHash, userId]
  );
  return { token: signToken(updated[0]) };
}
