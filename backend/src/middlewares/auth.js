// Authentication (who are you?) and authorization (are you allowed?).
//
// Usage in a route file:
//   router.get('/me', authenticate, controller.me);                      // any logged-in user
//   router.post('/medicines', authenticate, authorize('PHARMACIST', 'ADMIN'), controller.create);
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { query } from '../config/db.js';
import { AppError } from '../utils/AppError.js';

export function signToken(user) {
  // The task asks for a JWT carrying id, email and role.
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
}

/**
 * 1. Reads "Authorization: Bearer <token>"
 * 2. Verifies the signature and expiry  -> 401 if bad
 * 3. Loads the user from the DB so a deactivated user's old token stops working
 * 4. Puts the user on req.user, including doctorId / patientId, so every
 *    controller can scope queries to "only my own data" (rule R6).
 */
export async function authenticate(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw AppError.unauthorized('Authentication required. Please log in.');
  }

  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET);
  } catch (err) {
    const message =
      err.name === 'TokenExpiredError'
        ? 'Session expired. Please log in again.'
        : 'Invalid token. Please log in again.';
    throw AppError.unauthorized(message);
  }

  const { rows } = await query(
    `SELECT u.id, u.name, u.email, u.role, u.is_active,
            d.id AS doctor_id, p.id AS patient_id
       FROM users u
       LEFT JOIN doctors  d ON d.user_id = u.id
       LEFT JOIN patients p ON p.user_id = u.id
      WHERE u.id = $1`,
    [payload.id]
  );

  const user = rows[0];
  if (!user) throw AppError.unauthorized('User no longer exists.');
  if (!user.is_active) throw AppError.unauthorized('Your account has been deactivated.');

  req.user = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    doctorId: user.doctor_id,   // null unless role = DOCTOR
    patientId: user.patient_id, // null unless role = PATIENT
  };
  next();
}

/**
 * Allow only the listed roles. Must come AFTER authenticate.
 * Wrong role -> 403 (we know who you are, you just aren't allowed).
 */
export function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) throw AppError.unauthorized();
    if (!allowedRoles.includes(req.user.role)) {
      throw AppError.forbidden(`This action requires role: ${allowedRoles.join(' or ')}`);
    }
    next();
  };
}
