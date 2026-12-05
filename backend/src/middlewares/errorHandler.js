// Global error handling. Express 5 automatically forwards errors thrown in
// async route handlers here, so controllers never need try/catch just to
// send an error response.
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';

// Friendly messages for the DB constraints defined in database/schema.sql.
// When the database blocks something (e.g. a double-booking that slipped past
// the service check because two requests arrived at the same moment), the
// user still gets a clear message instead of "duplicate key value...".
const CONSTRAINT_MESSAGES = {
  uq_users_email_lower: [409, 'Email is already registered'],
  uq_appointments_doctor_slot: [409, 'Slot already booked, please pick another'],
  uq_appointments_patient_slot: [409, 'You already have an appointment at this time'],
  prescriptions_appointment_id_key: [409, 'A prescription already exists for this appointment'],
  reviews_appointment_id_key: [409, 'You have already reviewed this visit'],
  fk_reviews_appointment: [403, 'You can only review your own visits'],
  lab_tests_name_key: [409, 'A lab test with this name already exists'],
  uq_prescription_items_medicine: [409, 'This medicine is already in the prescription'],
  uq_order_items_medicine: [409, 'This medicine is listed twice in the order'],
  chk_medicines_stock: [400, 'Insufficient stock'],
  uq_medicines_active_name: [409, 'A medicine with this name already exists'],
  chk_users_phone_format: [400, 'Phone number must be exactly 10 digits'],
  chk_users_email_format: [400, 'Invalid email format'],
  chk_reviews_rating: [400, 'Rating must be between 1 and 5'],
  chk_doctors_timings: [400, 'Start time must be before end time'],
  chk_patients_dob: [400, 'Date of birth cannot be in the future'],
  fk_prescriptions_appointment: [403, 'This appointment does not belong to you'],
};

// PostgreSQL error codes: https://www.postgresql.org/docs/current/errcodes-appendix.html
function fromPostgresError(err) {
  if (CONSTRAINT_MESSAGES[err.constraint]) {
    const [status, message] = CONSTRAINT_MESSAGES[err.constraint];
    return new AppError(status, message);
  }
  switch (err.code) {
    case '23505': return new AppError(409, 'Duplicate value - this record already exists');
    case '23503': return new AppError(400, 'Related record not found or still in use');
    case '23514': return new AppError(400, 'Value not allowed');
    case '23502': return new AppError(400, `Missing required field: ${err.column}`);
    case '22P02': return new AppError(400, 'Invalid value format');
    case '22007':
    case '22008': return new AppError(400, 'Invalid date or time');
    default: return null;
  }
}

// 404 for any route that doesn't exist
export function notFound(req, _res, next) {
  next(AppError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  let error = err;

  if (!(error instanceof AppError)) {
    if (err.type === 'entity.parse.failed') {
      error = AppError.badRequest('Request body is not valid JSON');
    } else if (err.type === 'entity.too.large') {
      error = new AppError(413, 'Request body is too large');
    } else if (err.name === 'MulterError') {
      // file upload problems (too big, too many files, wrong field name)
      const messages = {
        LIMIT_FILE_SIZE: 'File is too large (max 5 MB)',
        LIMIT_FILE_COUNT: 'Upload only one file',
        LIMIT_UNEXPECTED_FILE: 'Upload the file in the "report" field',
      };
      error = AppError.badRequest(messages[err.code] ?? 'File upload failed');
    } else if (err.code && typeof err.code === 'string') {
      error = fromPostgresError(err) ?? err;
    }
  }

  const statusCode = error instanceof AppError ? error.statusCode : 500;

  // Unexpected errors: log everything, but never leak internals to the client
  if (statusCode >= 500) {
    console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`, err);
  }

  const body = {
    success: false,
    message: statusCode >= 500 ? 'Something went wrong. Please try again later.' : error.message,
  };
  if (error.details) body.errors = error.details;
  if (!env.isProduction && statusCode >= 500) body.stack = err.stack;

  res.status(statusCode).json(body);
}
