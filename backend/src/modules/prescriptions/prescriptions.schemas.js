// Input rules for /api/prescriptions
import { z } from 'zod';

const id = (label) => z.coerce.number({ error: `${label} must be a number` }).int().positive(`Invalid ${label}`);
const shortText = (label, max = 50) =>
  z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`).max(max, `${label} is too long`);

// One medicine line in the prescription
const itemSchema = z.object({
  medicineId: id('medicineId'),
  dose: shortText('Dose'),                 // "500 mg"
  frequency: shortText('Frequency'),       // "1-0-1" / "Twice a day"
  duration: shortText('Duration'),         // "5 days"
  quantity: z.coerce.number({ error: 'Quantity must be a number' }).int().min(1, 'Quantity must be at least 1').max(500),
  instructions: z.string().trim().max(255).nullable().optional(), // "After food"
});

const uniqueBy = (key) => (arr) => new Set(arr.map((x) => (key ? x[key] : x))).size === arr.length;

const itemsArray = z
  .array(itemSchema, { error: 'Add at least one medicine' })
  .min(1, 'Add at least one medicine')
  .max(15, 'Maximum 15 medicines per prescription')
  .refine(uniqueBy('medicineId'), 'The same medicine is listed twice');

// POST /api/prescriptions
export const createPrescriptionSchema = z.object({
  appointmentId: id('appointmentId'),
  notes: z.string().trim().max(2000).nullable().optional(), // diagnosis + advice
  items: itemsArray,
  // Doctor can order lab tests from the prescription screen
  labTestIds: z.array(id('labTestId')).max(10).refine(uniqueBy(), 'The same lab test is listed twice').optional(),
});

// PUT /api/prescriptions/:id  - notes and/or a full replacement of the medicine list
export const updatePrescriptionSchema = z
  .object({
    notes: z.string().trim().max(2000).nullable().optional(),
    items: itemsArray.optional(),
  })
  .refine((d) => d.notes !== undefined || d.items !== undefined, { message: 'Nothing to update' });

// GET /api/prescriptions?search=paracetamol&patientId=1&page=1
export const listPrescriptionsQuery = z.object({
  search: z.string().trim().min(1).max(100).optional(),
  patientId: id('patientId').optional(), // staff / doctor filter
  doctorId: id('doctorId').optional(),   // pharmacist / admin filter
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
});
