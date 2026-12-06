// Everything that depends on the user's role, in one place.
import { LayoutDashboard, Stethoscope, CalendarDays, ListOrdered, ClipboardList, Pill, ShoppingBag, AlertTriangle, FlaskConical, Users, ShieldCheck, FileDown } from 'lucide-react';

// Where each role lands after login
export const ROLE_HOME = {
  PATIENT: '/patient',
  DOCTOR: '/doctor',
  PHARMACIST: '/pharmacy',
  ADMIN: '/admin',
};

export const ROLE_LABEL = {
  PATIENT: 'Patient',
  DOCTOR: 'Doctor',
  PHARMACIST: 'Pharmacist',
  ADMIN: 'Admin',
};

// Sidebar / bottom-nav items. Items are added here as each screen is built.
// `mobile: true` = also shown in the bottom navigation bar on phones (max 5).
export const NAV_ITEMS = {
  PATIENT: [
    { to: '/patient', label: 'Dashboard', icon: LayoutDashboard, end: true, mobile: true },
    { to: '/patient/doctors', label: 'Find Doctors', icon: Stethoscope, mobile: true },
    { to: '/patient/appointments', label: 'Appointments', icon: CalendarDays, mobile: true },
    { to: '/patient/prescriptions', label: 'Prescriptions', icon: ClipboardList, mobile: true },
    { to: '/patient/pharmacy', label: 'Pharmacy', icon: Pill, mobile: true },
    { to: '/patient/orders', label: 'My Orders', icon: ShoppingBag },
    { to: '/patient/lab', label: 'Lab Tests', icon: FlaskConical },
  ],
  DOCTOR: [
    { to: '/doctor', label: 'Dashboard', icon: LayoutDashboard, end: true, mobile: true },
    { to: '/doctor/queue', label: "Today's Queue", icon: ListOrdered, mobile: true },
    { to: '/doctor/appointments', label: 'Appointments', icon: CalendarDays, mobile: true },
    { to: '/doctor/prescriptions', label: 'Prescriptions', icon: ClipboardList, mobile: true },
    { to: '/doctor/lab', label: 'Lab Tests', icon: FlaskConical, mobile: true },
  ],
  PHARMACIST: [
    { to: '/pharmacy', label: 'Dashboard', icon: LayoutDashboard, end: true, mobile: true },
    { to: '/pharmacy/medicines', label: 'Medicines', icon: Pill, mobile: true },
    { to: '/pharmacy/alerts', label: 'Stock Alerts', icon: AlertTriangle, mobile: true },
    { to: '/pharmacy/orders', label: 'Orders', icon: ShoppingBag, mobile: true },
    { to: '/pharmacy/prescriptions', label: 'Prescriptions', icon: ClipboardList, mobile: true },
  ],
  ADMIN: [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true, mobile: true },
    { to: '/admin/appointments', label: 'Appointments', icon: CalendarDays, mobile: true },
    { to: '/admin/doctors', label: 'Doctors', icon: Stethoscope, mobile: true },
    { to: '/admin/patients', label: 'Patients', icon: Users, mobile: true },
    { to: '/admin/medicines', label: 'Medicines', icon: Pill },
    { to: '/admin/orders', label: 'Pharmacy Orders', icon: ShoppingBag },
    { to: '/admin/prescriptions', label: 'Prescriptions', icon: ClipboardList },
    { to: '/admin/lab', label: 'Lab', icon: FlaskConical, mobile: true },
    { to: '/admin/reports', label: 'Reports', icon: FileDown },
    { to: '/admin/users', label: 'Users & Access', icon: ShieldCheck },
  ],
};

