// Controllers: read the (already validated) request, call the service,
// send the response. No SQL and no business rules here.
import * as authService from './auth.service.js';
import { sendSuccess } from '../../utils/response.js';

export async function register(req, res) {
  const result = await authService.registerPatient(req.validated.body);
  sendSuccess(res, { status: 201, message: 'Registration successful', data: result });
}

export async function login(req, res) {
  const result = await authService.login(req.validated.body);
  sendSuccess(res, { message: `Welcome back, ${result.user.name}`, data: result });
}

// JWTs are stateless: the server keeps no session, so "logout" means the
// frontend deletes its token. This endpoint exists so the client has a clear
// call to make (and a place to add token blacklisting later if needed).
export async function logout(_req, res) {
  sendSuccess(res, { message: 'Logged out successfully' });
}

export async function getMe(req, res) {
  const me = await authService.getMe(req.user.id);
  sendSuccess(res, { data: me });
}

export async function updateMe(req, res) {
  const me = await authService.updateMe(req.user, req.validated.body);
  sendSuccess(res, { message: 'Profile updated', data: me });
}

export async function changePassword(req, res) {
  // Other sessions (old tokens) are logged out; this one gets a new token
  const data = await authService.changePassword(req.user.id, req.validated.body);
  sendSuccess(res, { message: 'Password changed. Other devices have been logged out.', data });
}
