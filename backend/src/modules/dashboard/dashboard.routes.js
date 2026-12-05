// GET /api/dashboard - returns the dashboard for the logged-in user's role.
// One endpoint keeps the frontend simple: call it after login and render
// whichever dashboard matches user.role.
import { Router } from 'express';
import * as service from './dashboard.service.js';
import { authenticate } from '../../middlewares/auth.js';
import { sendSuccess } from '../../utils/response.js';

const builders = {
  PATIENT: service.patientDashboard,
  DOCTOR: service.doctorDashboard,
  PHARMACIST: service.pharmacistDashboard,
  ADMIN: service.adminDashboard,
};

const router = Router();

router.get('/', authenticate, async (req, res) => {
  const data = await builders[req.user.role](req.user);
  sendSuccess(res, { data: { role: req.user.role, ...data } });
});

export default router;
