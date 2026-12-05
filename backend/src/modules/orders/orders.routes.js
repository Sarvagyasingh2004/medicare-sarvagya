// /api/orders/*
//   place / cancel own -> PATIENT
//   view               -> PATIENT (own), PHARMACIST, ADMIN
//   fulfil             -> PHARMACIST, ADMIN
import { Router } from 'express';
import * as controller from './orders.controller.js';
import { createOrderSchema, orderStatusSchema, listOrdersQuery } from './orders.schemas.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { idParam } from '../../utils/validators.js';

const router = Router();
router.use(authenticate, authorize('PATIENT', 'PHARMACIST', 'ADMIN'));

router.post('/',            authorize('PATIENT'),             validate({ body: createOrderSchema }),                   controller.create);
router.get('/',                                                validate({ query: listOrdersQuery }),                    controller.list);
router.get('/:id',                                             validate({ params: idParam }),                           controller.getOne);
router.patch('/:id/status', authorize('PHARMACIST', 'ADMIN'), validate({ params: idParam, body: orderStatusSchema }),  controller.updateStatus);
router.patch('/:id/cancel', authorize('PATIENT'),             validate({ params: idParam }),                           controller.cancel);

export default router;
