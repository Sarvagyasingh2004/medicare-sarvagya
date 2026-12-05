// /api/appointments/*
//
// Who can do what (matches the role table in the task):
//   book / cancel / reschedule  -> PATIENT (own) , ADMIN (any)
//   list / view one             -> PATIENT (own) , DOCTOR (own) , ADMIN (all)
//   today's queue / mark status -> DOCTOR (own)  , ADMIN
// "own" is enforced inside the service using the JWT user (rule R6).
import { Router } from 'express';
import * as controller from './appointments.controller.js';
import { bookSchema, rescheduleSchema, statusSchema, listQuery, queueQuery } from './appointments.schemas.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { idParam } from '../../utils/validators.js';

const router = Router();
router.use(authenticate);

router.post('/',     authorize('PATIENT', 'ADMIN'),           validate({ body: bookSchema }),  controller.book);
router.get('/',      authorize('PATIENT', 'DOCTOR', 'ADMIN'), validate({ query: listQuery }),  controller.list);
router.get('/queue', authorize('DOCTOR', 'ADMIN'),            validate({ query: queueQuery }), controller.queue); // before /:id
router.get('/:id',   authorize('PATIENT', 'DOCTOR', 'ADMIN'), validate({ params: idParam }),   controller.getOne);

router.patch('/:id/cancel',     authorize('PATIENT', 'ADMIN'), validate({ params: idParam }),                           controller.cancel);
router.patch('/:id/reschedule', authorize('PATIENT', 'ADMIN'), validate({ params: idParam, body: rescheduleSchema }),   controller.reschedule);
router.patch('/:id/status',     authorize('DOCTOR', 'ADMIN'),  validate({ params: idParam, body: statusSchema }),       controller.updateStatus);

export default router;
