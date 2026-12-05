// Input rules for /api/doctors
import { z } from 'zod';
import { dateField } from '../../utils/validators.js';

const page = z.coerce.number().int().min(1).optional();
const limit = z.coerce.number().int().min(1).max(50).optional();

// GET /api/doctors?search=fever&specialization=Cardiologist&minFee=300&maxFee=900
//                 &minRating=4&minExperience=5&availability=today&sort=fee_low&page=1&limit=10
export const listDoctorsQuery = z
  .object({
    search: z.string().trim().min(1).max(100).optional(),
    specialization: z.string().trim().min(1).max(80).optional(),
    minExperience: z.coerce.number().int().min(0).max(70).optional(),
    minRating: z.coerce.number().min(0).max(5).optional(),
    minFee: z.coerce.number().min(0).optional(),
    maxFee: z.coerce.number().min(0).optional(),
    availability: z.enum(['today', 'tomorrow']).optional(),
    sort: z.enum(['rating', 'fee_low', 'fee_high', 'experience', 'name']).default('rating'),
    page,
    limit,
  })
  .refine((q) => q.minFee === undefined || q.maxFee === undefined || q.minFee <= q.maxFee, {
    message: 'minFee cannot be greater than maxFee',
    path: ['minFee'],
  });

// GET /api/doctors/:id/slots?date=2026-12-10
export const slotsQuery = z.object({
  date: dateField,
});

// GET /api/doctors/:id/reviews?page=1&limit=10
export const reviewsQuery = z.object({ page, limit });
