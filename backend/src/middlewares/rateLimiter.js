// Rate limiting: caps how many requests one IP can make in a time window.
// Protects login from password-guessing (brute force) and the API from spam.
import rateLimit from 'express-rate-limit';

const jsonHandler = (message) => (_req, res) =>
  res.status(429).json({ success: false, message });

// General limit for all /api routes
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 500,               // 500 requests per IP per window (generous for a dashboard app)
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: jsonHandler('Too many requests. Please try again in a few minutes.'),
});

// Strict limit for login / register
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,                    // 20 attempts per IP per 15 minutes
  skipSuccessfulRequests: true, // only failed attempts count
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: jsonHandler('Too many login attempts. Please try again after 15 minutes.'),
});
