// Input rules for /api/orders
import { z } from 'zod';
import { dateField } from '../../utils/validators.js';

const id = (label) => z.coerce.number({ error: `${label} must be a number` }).int().positive(`Invalid ${label}`);

// POST /api/orders  - the cart at checkout
// Prices are NOT accepted from the client: the server reads them from the DB.
export const createOrderSchema = z.object({
  items: z
    .array(
      z.object({
        medicineId: id('medicineId'),
        quantity: z.coerce.number({ error: 'Quantity must be a number' }).int().min(1, 'Quantity must be at least 1').max(500, 'Max 500 per item'),
      }),
      { error: 'Your cart is empty' }
    )
    .min(1, 'Your cart is empty')
    .max(30, 'Max 30 different medicines per order')
    .refine((arr) => new Set(arr.map((i) => i.medicineId)).size === arr.length, 'The same medicine is in the cart twice'),
  prescriptionId: id('prescriptionId').optional(), // when ordering "from a prescription"
});

// PATCH /api/orders/:id/status  (pharmacist)
export const orderStatusSchema = z.object({
  status: z.enum(['DELIVERED', 'CANCELLED'], { error: 'Status must be DELIVERED or CANCELLED' }),
});

// GET /api/orders?status=PENDING&search=priya
export const listOrdersQuery = z.object({
  status: z.enum(['PENDING', 'DELIVERED', 'CANCELLED']).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  patientId: id('patientId').optional(), // staff only
  dateFrom: dateField.optional(),
  dateTo: dateField.optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
});
