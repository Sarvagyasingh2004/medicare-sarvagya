// /api/prescriptions/*
//   write / edit -> DOCTOR (own patients only, R5), ADMIN
//   view         -> PATIENT (own), DOCTOR (written by them), PHARMACIST, ADMIN
import { Router } from 'express';
import * as controller from './prescriptions.controller.js';
import {
  createPrescriptionSchema, updatePrescriptionSchema, listPrescriptionsQuery,
} from './prescriptions.schemas.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { idParam } from '../../utils/validators.js';

const router = Router();
router.use(authenticate);

router.post('/',   authorize('DOCTOR', 'ADMIN'), validate({ body: createPrescriptionSchema }), controller.create);
router.get('/',    validate({ query: listPrescriptionsQuery }), controller.list);
router.get('/:id', validate({ params: idParam }), controller.getOne);
router.put('/:id', authorize('DOCTOR', 'ADMIN'), validate({ params: idParam, body: updatePrescriptionSchema }), controller.update);

export default router;
