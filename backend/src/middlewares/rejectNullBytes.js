// Rejects requests whose query or JSON body contains a NUL character ('\0').
// PostgreSQL text can't hold it, so without this check such input would
// reach the database and fail with a 500 instead of a clear 400.
import { AppError } from '../utils/AppError.js';

function hasNullByte(value, depth = 0) {
  if (depth > 20) return false; // body depth is already limited by the 100 kb size cap
  if (typeof value === 'string') return value.includes('\u0000');
  if (Array.isArray(value)) return value.some((v) => hasNullByte(v, depth + 1));
  if (value && typeof value === 'object') return Object.values(value).some((v) => hasNullByte(v, depth + 1));
  return false;
}

export function rejectNullBytes(req, _res, next) {
  if (hasNullByte(req.query) || hasNullByte(req.body) || req.path.includes('\u0000')) {
    throw AppError.badRequest('Request contains invalid characters');
  }
  next();
}
