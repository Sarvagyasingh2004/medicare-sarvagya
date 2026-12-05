// One consistent response shape for every endpoint, so the frontend
// always knows where to look:
//   success: { success: true,  message?, data, meta? }
//   error:   { success: false, message, errors? }   (see errorHandler.js)

export function sendSuccess(res, { status = 200, message, data = null, meta } = {}) {
  const body = { success: true };
  if (message) body.message = message;
  body.data = data;
  if (meta) body.meta = meta;
  return res.status(status).json(body);
}
