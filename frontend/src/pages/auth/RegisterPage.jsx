// Patient self-registration. Doctors, pharmacists and admins are created by
// the hospital admin (task rule) - so there is no role picker here.
import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Mail, Phone, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getErrorMessage, getFieldErrors } from '../../api/client';
import { emailRule, nameRule, passwordRule, phoneRule } from '../../utils/validation';
import { displayName } from '../../utils/format';
import { Alert, Button, Input, PasswordInput } from '../../components/ui';
import Logo from '../../components/layout/Logo';

const schema = z
  .object({
    name: nameRule,
    email: emailRule,
    phone: phoneRule,
    password: passwordRule,
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export default function RegisterPage() {
  useEffect(() => { document.title = 'Create account · MediCare'; }, []);
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    mode: 'onTouched', // validate a field when the user leaves it
  });

  const onSubmit = async ({ confirmPassword, ...form }) => {
    setServerError('');
    try {
      const user = await registerUser(form);
      toast.success(`Welcome to MediCare, ${displayName(user.name)}!`, { duration: 2500 });
      navigate('/patient', { replace: true });
    } catch (err) {
      // Show backend errors next to the right field (e.g. "Email is already registered")
      const fields = getFieldErrors(err);
      if (err.response?.status === 409) fields.email = getErrorMessage(err);
      Object.entries(fields).forEach(([field, message]) => setError(field, { message }));
      if (!Object.keys(fields).length) setServerError(getErrorMessage(err));
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-brand-50 to-slate-50 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-xl font-semibold text-slate-900">Create your patient account</h1>
          <p className="mt-1 text-sm text-slate-500">Book appointments, see prescriptions and order medicines.</p>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
            {serverError && <Alert type="error">{serverError}</Alert>}
            <Input label="Full name" icon={User} autoComplete="name" placeholder="e.g. Priya Sharma" required
              error={errors.name?.message} {...register('name')} />
            <Input label="Email" type="email" icon={Mail} autoComplete="email" placeholder="you@example.com" required
              error={errors.email?.message} {...register('email')} />
            <Input label="Mobile number" type="tel" icon={Phone} autoComplete="tel" inputMode="numeric" maxLength={10}
              placeholder="10-digit mobile" required error={errors.phone?.message} {...register('phone')} />
            <PasswordInput label="Password" autoComplete="new-password" required
              hint="At least 6 characters, with a letter and a number"
              error={errors.password?.message} {...register('password')} />
            <PasswordInput label="Confirm password" autoComplete="new-password" required
              error={errors.confirmPassword?.message} {...register('confirmPassword')} />
            <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
              Create account
            </Button>
          </form>

          <Alert type="info" className="mt-5">
            Doctor and pharmacist accounts are created by the hospital admin.
          </Alert>
        </div>
        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-brand-700 hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
