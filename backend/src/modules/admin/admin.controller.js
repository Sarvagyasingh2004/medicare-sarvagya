import * as service from './admin.service.js';
import { sendSuccess } from '../../utils/response.js';

// ---- users
export async function listUsers(req, res) {
  const { users, meta } = await service.listUsers(req.validated.query);
  sendSuccess(res, { data: users, meta });
}
export async function setUserStatus(req, res) {
  const user = await service.setUserActive(req.validated.params.id, req.validated.body.isActive, req.user);
  let message = `${user.name} ${user.isActive ? 'activated' : 'deactivated'}`;
  if (user.upcomingAppointments > 0) {
    message += `. Note: ${user.upcomingAppointments} upcoming appointment(s) are still booked - review them in Appointments.`;
  }
  sendSuccess(res, { message, data: user });
}

// ---- doctors
export async function listDoctors(req, res) {
  const { doctors, meta } = await service.listDoctors(req.validated.query);
  sendSuccess(res, { data: doctors, meta });
}
export async function getDoctor(req, res) {
  sendSuccess(res, { data: await service.getDoctor(req.validated.params.id) });
}
export async function createDoctor(req, res) {
  const doctor = await service.createDoctor(req.validated.body);
  sendSuccess(res, { status: 201, message: `${doctor.name} added as ${doctor.specialization}`, data: doctor });
}
export async function updateDoctor(req, res) {
  const doctor = await service.updateDoctor(req.validated.params.id, req.validated.body);
  let message = `${doctor.name} updated`;
  if (req.validated.body.isAvailable === false && doctor.upcomingAppointments > 0) {
    message += `. Hidden from search; ${doctor.upcomingAppointments} upcoming appointment(s) still need attention.`;
  }
  sendSuccess(res, { message, data: doctor });
}

// ---- pharmacists
export async function createPharmacist(req, res) {
  const user = await service.createPharmacist(req.validated.body);
  sendSuccess(res, { status: 201, message: `${user.name} added as pharmacist`, data: user });
}

// ---- patients
export async function listPatients(req, res) {
  const { patients, meta } = await service.listPatients(req.validated.query);
  sendSuccess(res, { data: patients, meta });
}
export async function getPatient(req, res) {
  sendSuccess(res, { data: await service.getPatient(req.validated.params.id) });
}
export async function updatePatient(req, res) {
  const patient = await service.updatePatient(req.validated.params.id, req.validated.body);
  sendSuccess(res, { message: `${patient.name} updated`, data: patient });
}

// ---- CSV export: GET /api/admin/export/appointments?dateFrom=...&dateTo=...
export async function exportCsv(req, res) {
  const { csv, filename, rowCount } = await service.exportCsv(req.validated.params.resource, req.validated.query);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('X-Row-Count', String(rowCount));
  res.send(csv);
}
