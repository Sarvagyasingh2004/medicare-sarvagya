import * as service from './appointments.service.js';
import { sendSuccess } from '../../utils/response.js';

export async function book(req, res) {
  const appointment = await service.bookAppointment(req.user, req.validated.body);
  sendSuccess(res, {
    status: 201,
    message: `Appointment confirmed! Your appointment ID is #${appointment.id}`,
    data: appointment,
  });
}

export async function list(req, res) {
  const { appointments, meta } = await service.listAppointments(req.user, req.validated.query);
  sendSuccess(res, { data: appointments, meta });
}

export async function queue(req, res) {
  sendSuccess(res, { data: await service.getQueue(req.user, req.validated.query) });
}

export async function getOne(req, res) {
  sendSuccess(res, { data: await service.getAppointment(req.validated.params.id, req.user) });
}

export async function cancel(req, res) {
  const appointment = await service.cancelAppointment(req.validated.params.id, req.user);
  sendSuccess(res, { message: 'Appointment cancelled', data: appointment });
}

export async function reschedule(req, res) {
  const appointment = await service.rescheduleAppointment(req.validated.params.id, req.user, req.validated.body);
  sendSuccess(res, {
    message: `Appointment rescheduled to ${appointment.date} at ${appointment.slotTime}`,
    data: appointment,
  });
}

export async function updateStatus(req, res) {
  const appointment = await service.updateStatus(req.validated.params.id, req.user, req.validated.body);
  const label = appointment.status === 'COMPLETED' ? 'completed' : 'no-show';
  sendSuccess(res, { message: `Appointment marked as ${label}`, data: appointment });
}
