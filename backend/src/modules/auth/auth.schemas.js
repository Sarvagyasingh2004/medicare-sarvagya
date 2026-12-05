// Input rules for the auth endpoints.
import { z } from 'zod';
import {
  emailField, passwordField, phoneField, nameField, dateField, timeField,
} from '../../utils/validators.js';

// POST /api/auth/register  - only patients can sign up themselves
export const registerSchema = z.object({
  name: nameField,
  email: emailField,
  password: passwordField,
  phone: phoneField,
});

// POST /api/auth/login
export const loginSchema = z.object({
  email: emailField,
  password: z.string({ error: 'Password is required' }).min(1, 'Password is required'),
});

// PATCH /api/auth/change-password
export const changePasswordSchema = z
  .object({
    currentPassword: z.string({ error: 'Current password is required' }).min(1, 'Current password is required'),
    newPassword: passwordField,
  })
  .refine((d) => d.currentPassword !== d.newPassword, {
    message: 'New password must be different from the current password',
    path: ['newPassword'],
  });

// PATCH /api/auth/me  - every field optional; the service only applies the
// fields that belong to the logged-in user's role.
const nullableText = (max) => z.string().trim().max(max).nullable().optional();

export const updateProfileSchema = z
  .object({
    // everyone
    name: nameField.optional(),
    phone: phoneField.optional(),

    // patient health info
    dateOfBirth: dateField
      .refine((v) => new Date(v) <= new Date(), 'Date of birth cannot be in the future')
      .nullable()
      .optional(),
    gender: z.enum(['MALE', 'FEMALE', 'OTHER']).nullable().optional(),
    bloodGroup: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']).nullable().optional(),
    address: nullableText(255),
    allergies: nullableText(500),
    emergencyContact: phoneField.nullable().optional(),

    // doctor practice info
    specialization: z.string().trim().min(2).max(80).optional(),
    qualifications: nullableText(255),
    experienceYears: z.coerce.number().int().min(0).max(70).optional(),
    consultationFee: z.coerce.number().min(0, 'Fee cannot be negative').max(100000).optional(),
    bio: nullableText(2000),
    startTime: timeField.optional(),
    endTime: timeField.optional(),
    slotDurationMinutes: z.coerce.number().int().min(5).max(120).optional(),
    weeklyOff: z.coerce.number().int().min(0).max(6).nullable().optional(),
  })
  .refine((d) => !(d.startTime && d.endTime) || d.startTime < d.endTime, {
    message: 'Start time must be before end time',
    path: ['endTime'],
  });
