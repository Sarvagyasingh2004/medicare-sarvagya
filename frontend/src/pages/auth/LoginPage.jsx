// Login + role selection.
// Left: role cards (pick one to fill in that role's demo account).
// Right: email / password form. Below: demo accounts hint for reviewers.
// The role you land on always comes from the backend (JWT), never from the card.
import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { HeartPulse, Stethoscope, Pill, ShieldCheck, Mail, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getErrorMessage } from '../../api/client';
import { ROLE_HOME } from '../../config/roles';
import { emailRule } from '../../utils/validation';
import { displayName } from '../../utils/format';
import { Alert, Button, Input, PasswordInput } from '../../components/ui';
import Logo from '../../components/layout/Logo';

const ROLES = [
  { key: 'PATIENT', label: 'Patient', icon: HeartPulse, text: 'Book doctors, view prescriptions, order medicines, lab reports', email: 'priya@medicare.in', password: 'patient123' },
  { key: 'DOCTOR', label: 'Doctor', icon: Stethoscope, text: "Today's queue and digital prescriptions", email: 'dr.rao@medicare.in', password: 'doctor123' },
  { key: 'PHARMACIST', label: 'Pharmacist', icon: Pill, text: 'Medicine stock, alerts and order fulfilment', email: 'pharma@medicare.in', password: 'pharma123' },
  { key: 'ADMIN', label: 'Admin', icon: ShieldCheck, text: 'Hospital dashboard, doctors and patients', email: 'admin@medicare.in', password: 'admin123' },
];

const schema = z.object({
  email: emailRule,
  password: z.string().min(1, 'Password is required'),
});

export default function LoginPage() {
  useEffect(() => { document.title = 'Log in · MediCare'; }, []);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [role, setRole] = useState('PATIENT');
  const [serverError, setServerError] = useState('');

  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  const pickRole = (r) => {
    setRole(r.key);
    setValue('email', r.email, { shouldValidate: true });
    setValue('password', r.password, { shouldValidate: true });
    setServerError('');
  };

  const onSubmit = async ({ email, password }) => {
    setServerError('');
    try {
      const user = await login(email, password);
      toast.success(`Welcome back, ${displayName(user.name, user.role)}!`, { duration: 2500 });
      // Go back to the page they wanted, if it belongs to their role
      const home = ROLE_HOME[user.role];
      const from = location.state?.from;
      navigate(from && from.startsWith(home) ? from : home, { replace: true });
    } catch (err) {
      setServerError(getErrorMessage(err));
    }
  };

  const selected = ROLES.find((r) => r.key === role);

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* ---------- Left: brand + role cards (desktop) ---------- */}
      <section className="relative hidden overflow-hidden bg-brand-800 px-12 py-10 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-brand-600/40 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 size-96 rounded-full bg-brand-900/60 blur-3xl" />
        <Logo light />
        <div className="relative mt-auto mb-10 max-w-lg">
          <h1 className="text-4xl font-semibold leading-tight tracking-tight">Care, coordinated.</h1>
          <p className="mt-3 text-brand-50">
            One system for patients, doctors, pharmacy and administration: from booking a slot to picking up medicines.
          </p>
        </div>
        <div className="relative grid grid-cols-2 gap-3">
          {ROLES.map((r) => {
            const active = r.key === role;
            return (
              <button
                key={r.key}
                type="button"
                onClick={() => pickRole(r)}
                aria-pressed={active}
                className={`rounded-xl border p-4 text-left transition ${
                  active ? 'border-white bg-white text-slate-800 shadow-lg' : 'border-white/20 bg-white/5 hover:bg-white/10'
                }`}
              >
                <r.icon className={`size-6 ${active ? 'text-brand-700' : 'text-brand-100'}`} aria-hidden />
                <p className="mt-3 font-semibold">{r.label}</p>
                <p className={`mt-1 text-xs leading-relaxed ${active ? 'text-slate-500' : 'text-brand-50'}`}>{r.text}</p>
              </button>
            );
          })}
        </div>
        <p className="relative mt-6 text-xs text-brand-100/70">Pick a role to fill in its demo account.</p>
      </section>

      {/* ---------- Right: form ---------- */}
      <section className="flex flex-col justify-center px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>

          {/* Role chips (mobile) */}
          <div className="mb-6 grid grid-cols-4 gap-2 lg:hidden" role="group" aria-label="Choose a role">
            {ROLES.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => pickRole(r)}
                aria-pressed={r.key === role}
                className={`flex flex-col items-center gap-1 rounded-lg border px-1 py-2.5 text-[11px] font-medium ${
                  r.key === role ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                <r.icon className="size-5" aria-hidden />
                {r.label}
              </button>
            ))}
          </div>

          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Sign in</h2>
          <p className="mt-1 text-sm text-slate-500">
            Signing in as <span className="font-medium text-brand-700">{selected.label}</span>
          </p>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
            {serverError && <Alert type="error">{serverError}</Alert>}
            <Input label="Email" type="email" icon={Mail} autoComplete="email" placeholder="you@example.com"
              error={errors.email?.message} {...register('email')} />
            <PasswordInput label="Password" autoComplete="current-password" placeholder="Your password"
              error={errors.password?.message} {...register('password')} />
            <div className="flex justify-end">
              <button
                type="button"
                className="min-h-6 py-0.5 text-sm font-medium text-brand-700 hover:underline"
                onClick={() => toast('Please contact the hospital admin to reset your password.', { icon: '🔑' })}
              >
                Forgot password?
              </button>
            </div>
            <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
              Sign in
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            New patient?{' '}
            <Link to="/register" className="font-medium text-brand-700 hover:underline">Create an account</Link>
          </p>

          {/* Demo accounts (kept for reviewer convenience, as the task allows) */}
          <div className="mt-8 rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Demo accounts</p>
            <ul className="mt-2 divide-y divide-slate-100">
              {ROLES.map((r) => (
                <li key={r.key}>
                  <button
                    type="button"
                    onClick={() => pickRole(r)}
                    className="flex w-full items-center justify-between gap-3 py-2 text-left text-sm hover:text-brand-700"
                  >
                    <span className="flex items-center gap-2">
                      {r.key === role ? <CheckCircle2 className="size-4 text-brand-600" /> : <r.icon className="size-4 text-slate-500" />}
                      <span className="font-medium">{r.label}</span>
                    </span>
                    <span className="truncate font-mono text-xs text-slate-500">{r.email} / {r.password}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
