import * as doctorsService from './doctors.service.js';
import { sendSuccess } from '../../utils/response.js';

export async function list(req, res) {
  const { doctors, meta } = await doctorsService.listDoctors(req.validated.query);
  sendSuccess(res, { data: doctors, meta });
}

export async function specializations(_req, res) {
  sendSuccess(res, { data: await doctorsService.listSpecializations() });
}

export async function profile(req, res) {
  const doctor = await doctorsService.getDoctorProfile(req.validated.params.id, req.user);
  sendSuccess(res, { data: doctor });
}

export async function reviews(req, res) {
  const { reviews: items, meta } = await doctorsService.getDoctorReviews(
    req.validated.params.id, req.validated.query, req.user
  );
  sendSuccess(res, { data: items, meta });
}

export async function slots(req, res) {
  const result = await doctorsService.getDoctorSlots(
    req.validated.params.id, req.validated.query.date, req.user
  );
  sendSuccess(res, { data: result });
}
