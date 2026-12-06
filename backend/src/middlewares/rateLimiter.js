// Rate limiting: caps how many requests can be made in a time window.
// Protects login from password-guessing (brute force) and the API from spam.
import jwt from 'jsonwebtoken';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { env } from '../config/env.js';

// Who is this request from? Logged-in users get their own bucket (by user id),
// so a whole hospital behind one shared IP doesn't share one limit. Requests
// without a valid token are counted per IP address.
function requesterKey(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  if (token) {
    try {
      const { id } = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
      return `user:${id}`;
    } catch {
      // invalid/expired token -> fall through to the IP
    }
  }
  return `ip:${ipKeyGenerator(req.ip)}`;
}

const jsonHandler = (message) => (_req, res) =>
  res.status(429).json({ success: false, message });

// General limit for all /api routes
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: env.RATE_LIMIT_MAX, // default 500 requests per user (or per IP if logged out) per window
  keyGenerator: requesterKey,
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

// Sign-ups: every attempt counts (successful ones too), per IP. Stops scripts
// from creating hundreds of accounts (spam, or to get many rate-limit buckets).
export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  limit: 20,                // 20 sign-ups per IP per hour
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: jsonHandler('Too many sign-ups from this network. Please try again later.'),
});
