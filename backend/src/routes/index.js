// Central router: every feature module is mounted here under /api.
import { Router } from 'express';
import { checkDatabaseConnection } from '../config/db.js';
import { sendSuccess } from '../utils/response.js';
import authRoutes from '../modules/auth/auth.routes.js';
import doctorRoutes from '../modules/doctors/doctors.routes.js';
import appointmentRoutes from '../modules/appointments/appointments.routes.js';
import medicineRoutes from '../modules/medicines/medicines.routes.js';
import prescriptionRoutes from '../modules/prescriptions/prescriptions.routes.js';
import orderRoutes from '../modules/orders/orders.routes.js';
import { labTestRoutes, labBookingRoutes } from '../modules/lab/lab.routes.js';
import reviewRoutes from '../modules/reviews/reviews.routes.js';
import dashboardRoutes from '../modules/dashboard/dashboard.routes.js';
import adminRoutes from '../modules/admin/admin.routes.js';

const router = Router();

// GET /api/health - is the API up, and can it reach the database?
router.get('/health', async (_req, res) => {
  const db = await checkDatabaseConnection();
  sendSuccess(res, {
    message: 'MediCare API is running',
    data: { status: 'ok', database: db.db, serverTime: db.now, uptimeSeconds: Math.round(process.uptime()) },
  });
});

// Feature modules
router.use('/auth', authRoutes);
router.use('/doctors', doctorRoutes);
router.use('/appointments', appointmentRoutes);
router.use('/medicines', medicineRoutes);
router.use('/prescriptions', prescriptionRoutes);
router.use('/orders', orderRoutes);
router.use('/lab-tests', labTestRoutes);
router.use('/lab-bookings', labBookingRoutes);
router.use('/reviews', reviewRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/admin', adminRoutes);

export default router;
