// /api/auth/*
import { Router } from 'express';
import * as controller from './auth.controller.js';
import {
  registerSchema, loginSchema, changePasswordSchema, updateProfileSchema,
} from './auth.schemas.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/auth.js';
import { authLimiter, registerLimiter } from '../../middlewares/rateLimiter.js';

const router = Router();

// Public
router.post('/register', registerLimiter, validate({ body: registerSchema }), controller.register);
router.post('/login',    authLimiter, validate({ body: loginSchema }),    controller.login);

// Logged-in users (any role)
router.post('/logout',           authenticate, controller.logout);
router.get('/me',                authenticate, controller.getMe);
router.patch('/me',              authenticate, validate({ body: updateProfileSchema }),  controller.updateMe);
router.patch('/change-password', authenticate, validate({ body: changePasswordSchema }), controller.changePassword);

export default router;
