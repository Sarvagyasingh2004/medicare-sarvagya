// Loads .env into process.env and validates it ONCE at startup.
// If something required is missing, the server refuses to start with a
// clear message - better than crashing later on the first request.
import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET must be at least 32 characters')
    // The value in .env.example is public - anyone could forge tokens with it
    .refine((v) => !v.startsWith('change-me'), 'JWT_SECRET is still the example value - generate your own (see .env.example)'),
  JWT_EXPIRES_IN: z.string().default('1d'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(8).max(14).default(10),
  // API requests per logged-in user (or per IP when logged out) per 15 minutes.
  RATE_LIMIT_MAX: z.coerce.number().int().min(50).default(500),
  // Hospital's local timezone. Decides what "today" and "past slot" mean,
  // no matter which timezone the server or the database runs in.
  APP_TIMEZONE: z
    .string()
    .regex(/^(UTC|[A-Za-z_]+\/[A-Za-z_]+)$/, 'APP_TIMEZONE must look like Asia/Kolkata')
    .default('Asia/Kolkata'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:');
  for (const issue of parsed.error.issues) {
    console.error(`   - ${issue.path.join('.')}: ${issue.message}`);
  }
  console.error('   Copy backend/.env.example to backend/.env and fill it in.');
  process.exit(1);
}

export const env = {
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === 'production',
  // CLIENT_URL may hold several origins separated by commas
  clientUrls: parsed.data.CLIENT_URL.split(',').map((u) => u.trim()),
};
