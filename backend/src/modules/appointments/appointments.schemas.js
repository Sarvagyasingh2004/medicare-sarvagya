// Input rules for /api/appointments
import { z } from 'zod';
import { dateField, timeField } from '../../utils/validators.js';

const positiveId = (label) =>
  z.coerce.number({ error: `${label} must be a number` }).int().positive(`Invalid ${label}`);

// POST /api/appointments
// Patients book for themselves; an admin must say which patient (patientId).
export const bookSchema = z.object({
  doctorId: positiveId('doctorId'),
  date: dateField,
  slotTime: timeField,
  reason: z
    .string({ error: 'Please describe the reason or symptoms' })
    .trim()
    .min(3, 'Reason must be at least 3 characters')
    .max(500, 'Reason is too long (max 500 characters)'),
  patientId: positiveId('patientId').optional(),
});

// PATCH /api/appointments/:id/reschedule
export const rescheduleSchema = z.object({
  date: dateField,
  slotTime: timeField,
});

// PATCH /api/appointments/:id/status  (doctor's queue buttons)
export const statusSchema = z.object({
  status: z.enum(['COMPLETED', 'NO_SHOW'], { error: 'Status must be COMPLETED or NO_SHOW' }),
});

// GET /api/appointments?scope=upcoming&status=CONFIRMED&search=rao&page=1
export const listQuery = z
  .object({
    scope: z.enum(['upcoming', 'past', 'today', 'all']).default('all'),
    status: z.enum(['CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']).optional(),
    date: dateField.optional(),
    dateFrom: dateField.optional(),
    dateTo: dateField.optional(),
    search: z.string().trim().min(1).max(100).optional(),
    doctorId: positiveId('doctorId').optional(),   // admin only
    patientId: positiveId('patientId').optional(), // admin only
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(50).optional(),
  })
  .refine((q) => !q.dateFrom || !q.dateTo || q.dateFrom <= q.dateTo, {
    message: 'dateFrom must be before dateTo',
    path: ['dateFrom'],
  });

// GET /api/appointments/queue?date=YYYY-MM-DD  (defaults to today)
export const queueQuery = z.object({
  date: dateField.optional(),
  doctorId: positiveId('doctorId').optional(), // admin must pass it
});
