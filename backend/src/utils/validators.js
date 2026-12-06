// Reusable Zod field rules, shared by all modules so the same field is
// validated the same way everywhere (frontend uses the same rules too).
import { z } from 'zod';

export const emailField = z
  .string({ error: 'Email is required' })
  .trim()
  .toLowerCase()
  .max(150, 'Email is too long')
  .pipe(z.email('Enter a valid email address'));

// Password strength: 6-72 chars (bcrypt only uses the first 72 bytes),
// at least one letter and one number.
export const passwordField = z
  .string({ error: 'Password is required' })
  .min(6, 'Password must be at least 6 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

// R7: Indian mobile number - 10 digits starting with 6, 7, 8 or 9
export const phoneField = z
  .string({ error: 'Phone number is required' })
  .trim()
  .regex(/^[6-9][0-9]{9}$/, 'Enter a valid 10-digit mobile number');

export const nameField = z
  .string({ error: 'Name is required' })
  .trim()
  .min(2, 'Name must be at least 2 characters')
  .max(100, 'Name is too long')
  // Letters in any language, spaces and . ' - (e.g. "Dr. A. D'Souza-Rao")
  .regex(/^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u, 'Name can only contain letters, spaces and . \' -');

// 'YYYY-MM-DD' that is a real calendar date
export const dateField = z
  .string({ error: 'Date is required' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
  .refine((v) => !Number.isNaN(new Date(`${v}T00:00:00Z`).getTime()), 'Invalid date');

// 'HH:MM' 24-hour time
export const timeField = z
  .string({ error: 'Time is required' })
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be in HH:MM (24-hour) format');

export const idParam = z.object({
  id: z.coerce.number({ error: 'Id must be a number' }).int('Id must be a whole number').positive('Invalid id'),
});
