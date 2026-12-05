// /api/reviews  (bonus feature)
// A patient reviews a COMPLETED visit, once. The doctor's rating is then
// recalculated from all reviews in the same transaction.
// Reading reviews: GET /api/doctors/:id/reviews
import { Router } from 'express';
import { z } from 'zod';
import { withTransaction } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import { sendSuccess } from '../../utils/response.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate, authorize } from '../../middlewares/auth.js';

const createReviewSchema = z.object({
  appointmentId: z.coerce.number({ error: 'appointmentId must be a number' }).int().positive(),
  rating: z.coerce.number({ error: 'Rating is required' }).int('Rating must be a whole number').min(1, 'Rating must be between 1 and 5').max(5, 'Rating must be between 1 and 5'),
  comment: z.string().trim().max(500, 'Comment is too long (max 500 characters)').nullable().optional(),
});

async function createReview(user, { appointmentId, rating, comment }) {
  return withTransaction(async (client) => {
    const { rows } = await client.query('SELECT * FROM appointments WHERE id = $1', [appointmentId]);
    const appt = rows[0];
    if (!appt) throw AppError.notFound('Appointment not found');
    if (appt.patient_id !== user.patientId) throw AppError.forbidden('You can only review your own visits');
    if (appt.status !== 'COMPLETED') throw AppError.badRequest('You can review a doctor only after a completed visit');

    // Lock the doctor row FIRST. If two patients review the same doctor at the
    // same moment, the second waits here until the first commits, so its
    // AVG() below includes both reviews (no stale rating).
    await client.query('SELECT 1 FROM doctors WHERE id = $1 FOR UPDATE', [appt.doctor_id]);

    // UNIQUE(appointment_id) in the schema also blocks a second review (-> 409)
    const review = await client.query(
      `INSERT INTO reviews (appointment_id, doctor_id, patient_id, rating, comment)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, rating, comment, created_at`,
      [appt.id, appt.doctor_id, appt.patient_id, rating, comment ?? null]
    );

    // Recalculate the average from all reviews
    const doctor = await client.query(
      `UPDATE doctors d
          SET rating = (SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.doctor_id = d.id)
        WHERE d.id = $1
        RETURNING rating, (SELECT COUNT(*)::INT FROM reviews WHERE doctor_id = $1) AS review_count`,
      [appt.doctor_id]
    );

    return {
      id: review.rows[0].id,
      appointmentId: appt.id,
      doctorId: appt.doctor_id,
      rating: review.rows[0].rating,
      comment: review.rows[0].comment,
      createdAt: review.rows[0].created_at,
      doctorRating: doctor.rows[0].rating,
      doctorReviewCount: doctor.rows[0].review_count,
    };
  });
}

const router = Router();

router.post('/', authenticate, authorize('PATIENT'), validate({ body: createReviewSchema }), async (req, res) => {
  const review = await createReview(req.user, req.validated.body);
  sendSuccess(res, {
    status: 201,
    message: `Thanks for your feedback! Doctor's rating is now ${review.doctorRating}`,
    data: review,
  });
});

export default router;
