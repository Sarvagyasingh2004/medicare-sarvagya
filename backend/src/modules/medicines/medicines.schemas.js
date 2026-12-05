// Input rules for /api/medicines
import { z } from 'zod';
import { dateField } from '../../utils/validators.js';

const name = z.string({ error: 'Name is required' }).trim().min(2, 'Name must be at least 2 characters').max(120);
const category = z.string({ error: 'Category is required' }).trim().min(2).max(60);
const price = z.coerce.number({ error: 'Price must be a number' }).min(0, 'Price cannot be negative').max(1_000_000);
const stock = z.coerce.number({ error: 'Stock must be a number' }).int('Stock must be a whole number').min(0, 'Stock cannot be negative');

// GET /api/medicines?search=para&category=Tablet&stockStatus=low_stock&sort=price_low
export const listMedicinesQuery = z.object({
  search: z.string().trim().min(1).max(100).optional(),
  category: z.string().trim().min(1).max(60).optional(),
  stockStatus: z.enum(['in_stock', 'low_stock', 'out_of_stock', 'expired', 'expiring_soon']).optional(),
  includeInactive: z.enum(['true', 'false']).transform((v) => v === 'true').optional(), // staff only
  sort: z.enum(['name', 'price_low', 'price_high', 'stock_low', 'expiry']).default('name'),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
});

// POST /api/medicines
export const createMedicineSchema = z.object({
  name,
  category,
  description: z.string().trim().max(500).nullable().optional(),
  price,
  stock,
  expiryDate: dateField,
});

// PATCH /api/medicines/:id  (any subset of fields; isActive=true restores a deleted one)
export const updateMedicineSchema = createMedicineSchema
  .partial()
  .extend({ isActive: z.boolean().optional() })
  .refine((d) => Object.keys(d).length > 0, { message: 'Nothing to update' });

// POST /api/medicines/:id/restock  { quantity: 50 }
export const restockSchema = z.object({
  quantity: z.coerce.number({ error: 'Quantity must be a number' }).int().min(1, 'Quantity must be at least 1').max(100_000),
});
