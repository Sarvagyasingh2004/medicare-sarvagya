// All the app's pages and who can open them.
//
// Pages are lazy-loaded: each page's code is downloaded only when someone
// opens it (a patient never downloads the admin screens). Login, register
// and 404 load immediately because they are small and usually seen first.
import { lazy } from 'react';
import { Route, Routes } from 'react-router';
import { ProtectedRoute, PublicOnlyRoute, RoleRedirect } from './routes/guards';
import AppLayout from './components/layout/AppLayout';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import NotFoundPage from './pages/NotFoundPage';
// lazy() wants a module with a default export; this also handles named exports.
const page = (load, name = 'default') => lazy(() => load().then((m) => ({ default: m[name] })));

const PatientDashboard = page(() => import('./pages/patient/PatientDashboard'));
const DoctorsPage = page(() => import('./pages/patient/DoctorsPage'));
const DoctorProfilePage = page(() => import('./pages/patient/DoctorProfilePage'));
const BookAppointmentPage = page(() => import('./pages/patient/BookAppointmentPage'));
const AppointmentsPage = page(() => import('./pages/patient/AppointmentsPage'));
const AppointmentDetailPage = page(() => import('./pages/patient/AppointmentDetailPage'));
const DoctorDashboard = page(() => import('./pages/doctor/DoctorDashboard'));
const QueuePage = page(() => import('./pages/doctor/QueuePage'));
const PrescriptionFormPage = page(() => import('./pages/doctor/PrescriptionFormPage'));
const DoctorAppointmentsPage = page(() => import('./pages/doctor/DoctorListsPages'), 'DoctorAppointmentsPage');
const DoctorPrescriptionsPage = page(() => import('./pages/doctor/DoctorListsPages'), 'DoctorPrescriptionsPage');
const PrescriptionDetailPage = page(() => import('./pages/shared/PrescriptionDetailPage'));
const OrderDetailPage = page(() => import('./pages/shared/OrderDetailPage'));
const PharmacyPage = page(() => import('./pages/patient/PharmacyPage'));
const CheckoutPage = page(() => import('./pages/patient/CheckoutPage'));
const PatientOrdersPage = page(() => import('./pages/patient/PatientListsPages'), 'PatientOrdersPage');
const PatientPrescriptionsPage = page(() => import('./pages/patient/PatientListsPages'), 'PatientPrescriptionsPage');
const PatientLabPage = page(() => import('./pages/patient/LabPage'));
const DoctorLabPage = page(() => import('./pages/doctor/DoctorLabPage'));
const LabDeskPage = page(() => import('./pages/admin/LabDeskPage'));
const AdminDashboard = page(() => import('./pages/admin/AdminDashboard'));
const DoctorsAdminPage = page(() => import('./pages/admin/DoctorsAdminPage'));
const PatientsAdminPage = page(() => import('./pages/admin/PatientsAdminPage'), 'PatientsAdminPage');
const PatientDetailAdminPage = page(() => import('./pages/admin/PatientsAdminPage'), 'PatientDetailAdminPage');
const UsersPage = page(() => import('./pages/admin/UsersPage'));
const AdminAppointmentsPage = page(() => import('./pages/admin/AdminRecordsPages'), 'AdminAppointmentsPage');
const AdminOrdersPage = page(() => import('./pages/admin/AdminRecordsPages'), 'AdminOrdersPage');
const AdminPrescriptionsPage = page(() => import('./pages/admin/AdminRecordsPages'), 'AdminPrescriptionsPage');
const ReportsPage = page(() => import('./pages/admin/ReportsPage'));
const PharmacistDashboard = page(() => import('./pages/pharmacist/PharmacistDashboard'));
const MedicinesPage = page(() => import('./pages/pharmacist/MedicinesPage'));
const AlertsPage = page(() => import('./pages/pharmacist/AlertsPage'));
const PharmacistOrdersPage = page(() => import('./pages/pharmacist/PharmacistListsPages'), 'PharmacistOrdersPage');
const PharmacistPrescriptionsPage = page(() => import('./pages/pharmacist/PharmacistListsPages'), 'PharmacistPrescriptionsPage');
const ProfilePage = page(() => import('./pages/ProfilePage'));

export default function App() {
  return (
    <Routes>
      {/* Public: only when logged out */}
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      {/* "/" sends you to your role's dashboard */}
      <Route path="/" element={<RoleRedirect />} />

      {/* Logged in: everything inside the app layout */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/profile" element={<ProfilePage />} />
          <Route element={<ProtectedRoute roles={['PATIENT']} />}>
            <Route path="/patient" element={<PatientDashboard />} />
            <Route path="/patient/doctors" element={<DoctorsPage />} />
            <Route path="/patient/doctors/:id" element={<DoctorProfilePage />} />
            <Route path="/patient/book/:doctorId" element={<BookAppointmentPage />} />
            <Route path="/patient/appointments" element={<AppointmentsPage />} />
            <Route path="/patient/appointments/:id" element={<AppointmentDetailPage />} />
            <Route path="/patient/prescriptions" element={<PatientPrescriptionsPage />} />
            <Route path="/patient/prescriptions/:id" element={<PrescriptionDetailPage />} />
            <Route path="/patient/pharmacy" element={<PharmacyPage />} />
            <Route path="/patient/pharmacy/checkout" element={<CheckoutPage />} />
            <Route path="/patient/orders" element={<PatientOrdersPage />} />
            <Route path="/patient/orders/:id" element={<OrderDetailPage />} />
            <Route path="/patient/lab" element={<PatientLabPage />} />
          </Route>
          <Route element={<ProtectedRoute roles={['DOCTOR']} />}>
            <Route path="/doctor" element={<DoctorDashboard />} />
            <Route path="/doctor/queue" element={<QueuePage />} />
            <Route path="/doctor/appointments" element={<DoctorAppointmentsPage />} />
            <Route path="/doctor/prescriptions" element={<DoctorPrescriptionsPage />} />
            <Route path="/doctor/prescriptions/new" element={<PrescriptionFormPage />} />
            <Route path="/doctor/prescriptions/:id" element={<PrescriptionDetailPage />} />
            <Route path="/doctor/prescriptions/:id/edit" element={<PrescriptionFormPage />} />
            <Route path="/doctor/lab" element={<DoctorLabPage />} />
          </Route>
          <Route element={<ProtectedRoute roles={['PHARMACIST']} />}>
            <Route path="/pharmacy" element={<PharmacistDashboard />} />
            <Route path="/pharmacy/medicines" element={<MedicinesPage />} />
            <Route path="/pharmacy/alerts" element={<AlertsPage />} />
            <Route path="/pharmacy/orders" element={<PharmacistOrdersPage />} />
            <Route path="/pharmacy/orders/:id" element={<OrderDetailPage />} />
            <Route path="/pharmacy/prescriptions" element={<PharmacistPrescriptionsPage />} />
            <Route path="/pharmacy/prescriptions/:id" element={<PrescriptionDetailPage />} />
          </Route>
          <Route element={<ProtectedRoute roles={['ADMIN']} />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/doctors" element={<DoctorsAdminPage />} />
            <Route path="/admin/patients" element={<PatientsAdminPage />} />
            <Route path="/admin/patients/:id" element={<PatientDetailAdminPage />} />
            <Route path="/admin/users" element={<UsersPage />} />
            <Route path="/admin/appointments" element={<AdminAppointmentsPage />} />
            <Route path="/admin/medicines" element={<MedicinesPage />} />
            <Route path="/admin/orders" element={<AdminOrdersPage />} />
            <Route path="/admin/orders/:id" element={<OrderDetailPage />} />
            <Route path="/admin/prescriptions" element={<AdminPrescriptionsPage />} />
            <Route path="/admin/prescriptions/:id" element={<PrescriptionDetailPage />} />
            <Route path="/admin/reports" element={<ReportsPage />} />
            <Route path="/admin/lab" element={<LabDeskPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
