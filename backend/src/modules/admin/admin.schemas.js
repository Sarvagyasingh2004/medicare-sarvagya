// Input rules for /api/admin
import { z } from 'zod';
import {
  emailField, passwordField, phoneField, nameField, dateField, timeField,
} from '../../utils/validators.js';

const page = z.coerce.number().int().min(1).optional();
const limit = z.coerce.number().int().min(1).max(50).optional();
const boolQuery = z.enum(['true', 'false']).transform((v) => v === 'true');
const nullableText = (max) => z.string().trim().max(max).nullable().optional();

// ---- users ----------------------------------------------------------
export const listUsersQuery = z.object({
  role: z.enum(['ADMIN', 'DOCTOR', 'PATIENT', 'PHARMACIST']).optional(),
  isActive: boolQuery.optional(),
  search: z.string().trim().min(1).max(100).optional(),
  page,
  limit,
});

export const userStatusSchema = z.object({
  isActive: z.boolean({ error: 'isActive must be true or false' }),
});

// ---- doctors --------------------------------------------------------
const doctorProfile = {
  specialization: z.string({ error: 'Specialization is required' }).trim().min(2).max(80),
  qualifications: nullableText(255),
  experienceYears: z.coerce.number().int().min(0).max(70),
  consultationFee: z.coerce.number().min(0, 'Fee cannot be negative').max(100000),
  bio: nullableText(2000),
  startTime: timeField,
  endTime: timeField,
  slotDurationMinutes: z.coerce.number().int().min(5).max(120),
  weeklyOff: z.coerce.number().int().min(0).max(6).nullable().optional(),
};

const timingsValid = (d) => !(d.startTime && d.endTime) || d.startTime < d.endTime;
const timingsMsg = { message: 'Start time must be before end time', path: ['endTime'] };

export const createDoctorSchema = z
  .object({
    name: nameField,
    email: emailField,
    password: passwordField, // initial password; the doctor can change it after login
    phone: phoneField,
    ...doctorProfile,
    slotDurationMinutes: doctorProfile.slotDurationMinutes.default(30),
    experienceYears: doctorProfile.experienceYears.default(0),
  })
  .refine(timingsValid, timingsMsg);

export const updateDoctorSchema = z
  .object({
    name: nameField.optional(),
    email: emailField.optional(),
    phone: phoneField.optional(),
    specialization: doctorProfile.specialization.optional(),
    qualifications: doctorProfile.qualifications,
    experienceYears: doctorProfile.experienceYears.optional(),
    consultationFee: doctorProfile.consultationFee.optional(),
    bio: doctorProfile.bio,
    startTime: timeField.optional(),
    endTime: timeField.optional(),
    slotDurationMinutes: doctorProfile.slotDurationMinutes.optional(),
    weeklyOff: doctorProfile.weeklyOff,
    isAvailable: z.boolean().optional(), // false = hidden from search, no new bookings (R9)
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'Nothing to update' })
  .refine(timingsValid, timingsMsg);

export const listDoctorsAdminQuery = z.object({
  search: z.string().trim().min(1).max(100).optional(),
  isAvailable: boolQuery.optional(),
  page,
  limit,
});

// ---- pharmacists ----------------------------------------------------
export const createPharmacistSchema = z.object({
  name: nameField,
  email: emailField,
  password: passwordField,
  phone: phoneField,
});

// ---- patients -------------------------------------------------------
export const listPatientsQuery = z.object({
  search: z.string().trim().min(1).max(100).optional(),
  isActive: boolQuery.optional(),
  page,
  limit,
});

export const updatePatientSchema = z
  .object({
    name: nameField.optional(),
    phone: phoneField.optional(),
    dateOfBirth: dateField.nullable().optional(),
    gender: z.enum(['MALE', 'FEMALE', 'OTHER']).nullable().optional(),
    bloodGroup: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']).nullable().optional(),
    address: nullableText(255),
    allergies: nullableText(500),
    emergencyContact: phoneField.nullable().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'Nothing to update' });

// ---- export ---------------------------------------------------------
export const exportParams = z.object({
  resource: z.enum(['appointments', 'orders', 'patients', 'doctors'], {
    error: 'Export one of: appointments, orders, patients, doctors',
  }),
});

export const exportQuery = z
  .object({ dateFrom: dateField.optional(), dateTo: dateField.optional() })
  .refine((q) => !q.dateFrom || !q.dateTo || q.dateFrom <= q.dateTo, {
    message: 'dateFrom must be before dateTo',
    path: ['dateFrom'],
  });
