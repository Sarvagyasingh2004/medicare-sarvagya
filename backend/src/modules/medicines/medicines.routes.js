// /api/medicines/*
//   read   -> any logged-in user (patients order, doctors prescribe)
//   manage -> PHARMACIST, ADMIN
import { Router } from 'express';
import * as controller from './medicines.controller.js';
import {
  listMedicinesQuery, createMedicineSchema, updateMedicineSchema, restockSchema,
} from './medicines.schemas.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { idParam } from '../../utils/validators.js';

const router = Router();
const staff = authorize('PHARMACIST', 'ADMIN');

router.use(authenticate);

router.get('/',            validate({ query: listMedicinesQuery }), controller.list);
router.get('/categories',  controller.categories);
router.get('/alerts',      staff, controller.alerts);
router.get('/:id',         validate({ params: idParam }), controller.getOne);

router.post('/',           staff, validate({ body: createMedicineSchema }),                  controller.create);
router.patch('/:id',       staff, validate({ params: idParam, body: updateMedicineSchema }), controller.update);
router.post('/:id/restock', staff, validate({ params: idParam, body: restockSchema }),       controller.restock);
router.delete('/:id',      staff, validate({ params: idParam }),                              controller.remove);

export default router;
