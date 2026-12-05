// A custom error that carries an HTTP status code.
// Throw it anywhere in a controller/service and the global error handler
// turns it into a clean JSON response:
//
//   throw new AppError(404, 'Doctor not found');
//   throw AppError.conflict('Slot already booked, please pick another');
export class AppError extends Error {
  constructor(statusCode, message, details) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details; // optional extra info, e.g. field errors
  }

  static badRequest(message = 'Bad request', details) {
    return new AppError(400, message, details);
  }
  static unauthorized(message = 'Authentication required') {
    return new AppError(401, message);
  }
  static forbidden(message = 'You do not have permission to perform this action') {
    return new AppError(403, message);
  }
  static notFound(message = 'Resource not found') {
    return new AppError(404, message);
  }
  static conflict(message = 'Conflict') {
    return new AppError(409, message);
  }
}
