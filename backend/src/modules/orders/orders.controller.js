import * as service from './orders.service.js';
import { sendSuccess } from '../../utils/response.js';

export async function create(req, res) {
  const order = await service.createOrder(req.user, req.validated.body);
  sendSuccess(res, {
    status: 201,
    message: `Order #${order.id} placed. Total ₹${order.totalAmount.toFixed(2)}`,
    data: order,
  });
}

export async function list(req, res) {
  const { orders, meta } = await service.listOrders(req.user, req.validated.query);
  sendSuccess(res, { data: orders, meta });
}

export async function getOne(req, res) {
  sendSuccess(res, { data: await service.getOrder(req.validated.params.id, req.user) });
}

export async function updateStatus(req, res) {
  const order = await service.updateOrderStatus(req.validated.params.id, req.user, req.validated.body);
  const msg = order.status === 'DELIVERED' ? 'marked as delivered' : 'cancelled and stock restored';
  sendSuccess(res, { message: `Order #${order.id} ${msg}`, data: order });
}

export async function cancel(req, res) {
  const order = await service.cancelOwnOrder(req.validated.params.id, req.user);
  sendSuccess(res, { message: `Order #${order.id} cancelled`, data: order });
}
