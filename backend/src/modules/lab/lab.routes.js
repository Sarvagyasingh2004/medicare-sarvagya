// Two routers:
//   /api/lab-tests    - catalogue: everyone reads, ADMIN manages
//   /api/lab-bookings - PATIENT books, DOCTOR orders for own patients,
//                       ADMIN (lab staff) updates status and uploads reports
import { Router } from 'express';
import * as controller from './lab.controller.js';
import {
  labTestsQuery, createLabTestSchema, updateLabTestSchema,
  bookLabSchema, listLabBookingsQuery, labStatusSchema,
} from './lab.schemas.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { idParam } from '../../utils/validators.js';
import { reportUpload } from '../../config/uploads.js';

export const labTestRoutes = Router();
labTestRoutes.use(authenticate);
labTestRoutes.get('/',      validate({ query: labTestsQuery }), controller.listTests);
labTestRoutes.post('/',     authorize('ADMIN'), validate({ body: createLabTestSchema }), controller.createTest);
labTestRoutes.patch('/:id', authorize('ADMIN'), validate({ params: idParam, body: updateLabTestSchema }), controller.updateTest);

export const labBookingRoutes = Router();
labBookingRoutes.use(authenticate, authorize('PATIENT', 'DOCTOR', 'ADMIN'));
labBookingRoutes.post('/',            validate({ body: bookLabSchema }),          controller.book);
labBookingRoutes.get('/',             validate({ query: listLabBookingsQuery }),  controller.listBookings);
labBookingRoutes.get('/:id',          validate({ params: idParam }),              controller.getBooking);
labBookingRoutes.get('/:id/report',   validate({ params: idParam }),              controller.downloadReport);
labBookingRoutes.patch('/:id/status', authorize('ADMIN'), validate({ params: idParam, body: labStatusSchema }), controller.updateStatus);
// multer runs after the role check, so only an admin's file ever touches the disk
labBookingRoutes.post('/:id/report',  authorize('ADMIN'), validate({ params: idParam }), reportUpload, controller.uploadReport);
