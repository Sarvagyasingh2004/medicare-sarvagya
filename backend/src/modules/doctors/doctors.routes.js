// /api/doctors/*  - patients and admins can search doctors (see role table in README)
import { Router } from 'express';
import * as controller from './doctors.controller.js';
import { listDoctorsQuery, slotsQuery, reviewsQuery } from './doctors.schemas.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { idParam } from '../../utils/validators.js';

const router = Router();

router.use(authenticate, authorize('PATIENT', 'ADMIN'));

router.get('/',                 validate({ query: listDoctorsQuery }),           controller.list);
router.get('/specializations',                                                    controller.specializations);
router.get('/:id',              validate({ params: idParam }),                    controller.profile);
router.get('/:id/reviews',      validate({ params: idParam, query: reviewsQuery }), controller.reviews);
router.get('/:id/slots',        validate({ params: idParam, query: slotsQuery }),   controller.slots);

export default router;
