// All the app's pages and who can open them.
import { Route, Routes } from 'react-router';
import { ProtectedRoute, PublicOnlyRoute, RoleRedirect } from './routes/guards';
import AppLayout from './components/layout/AppLayout';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import NotFoundPage from './pages/NotFoundPage';
import PatientDashboard from './pages/patient/PatientDashboard';
import DoctorsPage from './pages/patient/DoctorsPage';
import DoctorProfilePage from './pages/patient/DoctorProfilePage';
import BookAppointmentPage from './pages/patient/BookAppointmentPage';
import AppointmentsPage from './pages/patient/AppointmentsPage';
import AppointmentDetailPage from './pages/patient/AppointmentDetailPage';
import DoctorDashboard from './pages/doctor/DoctorDashboard';
import QueuePage from './pages/doctor/QueuePage';
import PrescriptionFormPage from './pages/doctor/PrescriptionFormPage';
import { DoctorAppointmentsPage, DoctorPrescriptionsPage } from './pages/doctor/DoctorListsPages';
import PrescriptionDetailPage from './pages/shared/PrescriptionDetailPage';
import OrderDetailPage from './pages/shared/OrderDetailPage';
import PharmacyPage from './pages/patient/PharmacyPage';
import CheckoutPage from './pages/patient/CheckoutPage';
import { PatientOrdersPage, PatientPrescriptionsPage } from './pages/patient/PatientListsPages';
import PatientLabPage from './pages/patient/LabPage';
import DoctorLabPage from './pages/doctor/DoctorLabPage';
import LabDeskPage from './pages/admin/LabDeskPage';
import AdminDashboard from './pages/admin/AdminDashboard';
import DoctorsAdminPage from './pages/admin/DoctorsAdminPage';
import { PatientsAdminPage, PatientDetailAdminPage } from './pages/admin/PatientsAdminPage';
import UsersPage from './pages/admin/UsersPage';
import { AdminAppointmentsPage, AdminOrdersPage, AdminPrescriptionsPage } from './pages/admin/AdminRecordsPages';
import ReportsPage from './pages/admin/ReportsPage';
import PharmacistDashboard from './pages/pharmacist/PharmacistDashboard';
import MedicinesPage from './pages/pharmacist/MedicinesPage';
import AlertsPage from './pages/pharmacist/AlertsPage';
import { PharmacistOrdersPage, PharmacistPrescriptionsPage } from './pages/pharmacist/PharmacistListsPages';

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
