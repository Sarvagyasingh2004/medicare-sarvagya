// Input rules for /api/lab-tests and /api/lab-bookings
import { z } from 'zod';
import { dateField } from '../../utils/validators.js';

const id = (label) => z.coerce.number({ error: `${label} must be a number` }).int().positive(`Invalid ${label}`);
const page = z.coerce.number().int().min(1).optional();
const limit = z.coerce.number().int().min(1).max(50).optional();

// ---- catalogue -------------------------------------------------------
export const labTestsQuery = z.object({
  search: z.string().trim().min(1).max(100).optional(),
  includeInactive: z.enum(['true', 'false']).transform((v) => v === 'true').optional(), // admin only
  page,
  limit,
});

export const createLabTestSchema = z.object({
  name: z.string({ error: 'Name is required' }).trim().min(2).max(120),
  description: z.string().trim().max(500).nullable().optional(),
  price: z.coerce.number({ error: 'Price must be a number' }).min(0, 'Price cannot be negative'),
  turnaroundHours: z.coerce.number({ error: 'Turnaround must be a number' }).int().min(1).max(720),
});

export const updateLabTestSchema = createLabTestSchema
  .partial()
  .extend({ isActive: z.boolean().optional() })
  .refine((d) => Object.keys(d).length > 0, { message: 'Nothing to update' });

// ---- bookings --------------------------------------------------------
// Patient: { labTestId, bookingDate }
// Doctor:  { labTestId, patientId, prescriptionId? }   (bookingDate defaults to today)
export const bookLabSchema = z.object({
  labTestId: id('labTestId'),
  bookingDate: dateField.optional(),
  patientId: id('patientId').optional(),
  prescriptionId: id('prescriptionId').optional(),
});

export const listLabBookingsQuery = z.object({
  status: z.enum(['BOOKED', 'SAMPLE_COLLECTED', 'REPORT_READY']).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  patientId: id('patientId').optional(),
  page,
  limit,
});

export const labStatusSchema = z.object({
  status: z.enum(['SAMPLE_COLLECTED', 'REPORT_READY'], { error: 'Status must be SAMPLE_COLLECTED or REPORT_READY' }),
});
