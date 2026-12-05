import * as service from './prescriptions.service.js';
import { sendSuccess } from '../../utils/response.js';

export async function create(req, res) {
  const rx = await service.createPrescription(req.user, req.validated.body);
  const labs = rx.labTests.length ? ` and ${rx.labTests.length} lab test(s) ordered` : '';
  sendSuccess(res, { status: 201, message: `Prescription #${rx.id} saved${labs}`, data: rx });
}

export async function update(req, res) {
  const rx = await service.updatePrescription(req.validated.params.id, req.user, req.validated.body);
  sendSuccess(res, { message: `Prescription #${rx.id} updated`, data: rx });
}

export async function list(req, res) {
  const { prescriptions, meta } = await service.listPrescriptions(req.user, req.validated.query);
  sendSuccess(res, { data: prescriptions, meta });
}

export async function getOne(req, res) {
  sendSuccess(res, { data: await service.getPrescription(req.validated.params.id, req.user) });
}
