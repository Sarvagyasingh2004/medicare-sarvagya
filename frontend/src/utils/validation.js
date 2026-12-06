// Form rules - the SAME rules as the backend (backend/src/utils/validators.js),
// so users see errors instantly while typing. The backend still re-checks
// everything, because frontend checks can always be bypassed.
import { z } from 'zod';

export const emailRule = z
  .string()
  .trim()
  .min(1, 'Email is required')
  .pipe(z.email('Enter a valid email address'));

export const passwordRule = z
  .string()
  .min(6, 'Password must be at least 6 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

export const phoneRule = z
  .string()
  .trim()
  .regex(/^[6-9][0-9]{9}$/, 'Enter a valid 10-digit mobile number');

export const nameRule = z
  .string()
  .trim()
  .min(2, 'Name must be at least 2 characters')
  .max(100, 'Name is too long')
  // Same rule as the backend: letters in any language, spaces and . ' -
  .regex(/^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u, "Name can only contain letters, spaces and . ' -");
