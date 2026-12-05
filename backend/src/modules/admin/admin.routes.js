// /api/admin/*  - ADMIN only
// (Admins also use the normal endpoints - e.g. /api/appointments, /api/orders,
//  /api/prescriptions - where they automatically see everything.)
import { Router } from 'express';
import * as controller from './admin.controller.js';
import * as s from './admin.schemas.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { idParam } from '../../utils/validators.js';

const router = Router();
router.use(authenticate, authorize('ADMIN'));

// Users of every role: list, activate / deactivate
router.get('/users',              validate({ query: s.listUsersQuery }),                     controller.listUsers);
router.patch('/users/:id/status', validate({ params: idParam, body: s.userStatusSchema }),   controller.setUserStatus);

// Doctors
router.get('/doctors',      validate({ query: s.listDoctorsAdminQuery }),                    controller.listDoctors);
router.post('/doctors',     validate({ body: s.createDoctorSchema }),                        controller.createDoctor);
router.get('/doctors/:id',  validate({ params: idParam }),                                   controller.getDoctor);
router.patch('/doctors/:id', validate({ params: idParam, body: s.updateDoctorSchema }),      controller.updateDoctor);

// Pharmacists
router.post('/pharmacists', validate({ body: s.createPharmacistSchema }),                    controller.createPharmacist);

// Patients
router.get('/patients',       validate({ query: s.listPatientsQuery }),                      controller.listPatients);
router.get('/patients/:id',   validate({ params: idParam }),                                 controller.getPatient);
router.patch('/patients/:id', validate({ params: idParam, body: s.updatePatientSchema }),    controller.updatePatient);

// CSV export: appointments | orders | patients | doctors
router.get('/export/:resource', validate({ params: s.exportParams, query: s.exportQuery }), controller.exportCsv);

export default router;
