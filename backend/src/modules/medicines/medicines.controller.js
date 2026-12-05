import * as service from './medicines.service.js';
import { sendSuccess } from '../../utils/response.js';

export async function list(req, res) {
  const { medicines, meta } = await service.listMedicines(req.user, req.validated.query);
  sendSuccess(res, { data: medicines, meta });
}

export async function categories(_req, res) {
  sendSuccess(res, { data: await service.listCategories() });
}

export async function alerts(_req, res) {
  sendSuccess(res, { data: await service.getAlerts() });
}

export async function getOne(req, res) {
  sendSuccess(res, { data: await service.getMedicine(req.validated.params.id, req.user) });
}

export async function create(req, res) {
  const medicine = await service.createMedicine(req.validated.body, req.user);
  sendSuccess(res, { status: 201, message: `${medicine.name} added`, data: medicine });
}

export async function update(req, res) {
  const medicine = await service.updateMedicine(req.validated.params.id, req.validated.body, req.user);
  sendSuccess(res, { message: `${medicine.name} updated`, data: medicine });
}

export async function restock(req, res) {
  const medicine = await service.restockMedicine(req.validated.params.id, req.validated.body.quantity, req.user);
  sendSuccess(res, { message: `${medicine.name} restocked. New stock: ${medicine.stock}`, data: medicine });
}

export async function remove(req, res) {
  await service.deleteMedicine(req.validated.params.id);
  sendSuccess(res, { message: 'Medicine removed (soft delete - existing prescriptions keep it)' });
}
