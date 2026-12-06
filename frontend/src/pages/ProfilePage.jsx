// "My profile" for every role (open it from your name in the sidebar).
//   - everyone: name, phone (email is the login and is shown read-only)
//   - patient:  date of birth, gender, blood group, address, allergies, emergency contact
//   - doctor:   qualifications, experience, fee, bio, working hours
//   - everyone: change password
// Data: GET /auth/me, saved with PATCH /auth/me and PATCH /auth/change-password.
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { KeyRound, Save, ShieldAlert } from 'lucide-react';
import api, { getErrorMessage, getFieldErrors } from '../api/client';
import { useAuth } from '../context/AuthContext';
import useFetch from '../hooks/useFetch';
import { ROLE_LABEL } from '../config/roles';
import { formatDate } from '../utils/format';
import { nameRule, passwordRule, phoneRule } from '../utils/validation';
import {
  Alert, Avatar, Badge, Button, Card, CardHeader, Input, PageHeader, PasswordInput, Select, Textarea,
} from '../components/ui';

const BLOOD = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const today = () => new Date().toLocaleDateString('en-CA');
const empty = (v) => (v === '' || v === null ? undefined : v);

const profileSchema = z.object({
  name: nameRule,
  phone: phoneRule,
  // patient
  dateOfBirth: z.string().optional().refine((v) => !v || v <= today(), 'Date of birth cannot be in the future'),
  gender: z.string().optional(),
  bloodGroup: z.string().optional(),
  address: z.string().trim().max(255).optional(),
  allergies: z.string().trim().max(500).optional(),
  emergencyContact: z.union([z.literal(''), phoneRule]).optional(),
  // doctor
  specialization: z.string().trim().max(80).optional().refine((v) => v === undefined || v.length === 0 || v.length >= 2, 'Specialization is too short'),
  qualifications: z.string().trim().max(255).optional(),
  experienceYears: z.preprocess(empty, z.coerce.number().int('Whole years only').min(0).max(70).optional()),
  consultationFee: z.preprocess(empty, z.coerce.number().min(0, 'Fee cannot be negative').max(100000).optional()),
  bio: z.string().trim().max(2000).optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  slotDurationMinutes: z.string().optional(),
  weeklyOff: z.string().optional(),
}).refine((d) => !d.startTime || !d.endTime || d.startTime < d.endTime, { message: 'End time must be after start time', path: ['endTime'] });

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password'),
  newPassword: passwordRule,
  confirmPassword: z.string(),
})
  .refine((d) => d.newPassword === d.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] })
  .refine((d) => d.currentPassword !== d.newPassword, { message: 'Choose a different password from the current one', path: ['newPassword'] });

// Turn GET /auth/me into form values ('' for empty, strings for selects)
function toForm(me) {
  const p = me.profile ?? {};
  const s = (v) => (v === null || v === undefined ? '' : String(v));
  return {
    name: me.name, phone: me.phone,
    dateOfBirth: s(p.dateOfBirth), gender: s(p.gender), bloodGroup: s(p.bloodGroup), address: s(p.address),
    allergies: s(p.allergies), emergencyContact: s(p.emergencyContact),
    specialization: s(p.specialization), qualifications: s(p.qualifications), experienceYears: s(p.experienceYears), consultationFee: s(p.consultationFee),
    bio: s(p.bio), startTime: s(p.startTime), endTime: s(p.endTime), slotDurationMinutes: s(p.slotDurationMinutes), weeklyOff: s(p.weeklyOff),
  };
}

const NUMBER_FIELDS = ['experienceYears', 'consultationFee', 'slotDurationMinutes', 'weeklyOff'];

function ProfileForm({ me, onSaved }) {
  const isPatient = me.role === 'PATIENT';
  const isDoctor = me.role === 'DOCTOR';
  const specs = useFetch(() => api.get('/doctors/specializations'), [], { enabled: isDoctor });
  const {
    register, handleSubmit, reset, setError, formState: { errors, isSubmitting, dirtyFields, isDirty },
  } = useForm({ resolver: zodResolver(profileSchema), defaultValues: toForm(me) });

  useEffect(() => { reset(toForm(me)); }, [me, reset]);

  const onSubmit = async (v) => {
    if (isDoctor && !v.specialization.trim()) {
      setError('specialization', { message: 'Specialization is required' });
      return;
    }
    // Send only the fields that changed; '' means "clear it" (null)
    const body = {};
    Object.keys(dirtyFields).forEach((k) => {
      if (v[k] === '' || v[k] === undefined) body[k] = null;
      else body[k] = NUMBER_FIELDS.includes(k) ? Number(v[k]) : v[k];
    });
    if (!Object.keys(body).length) return;
    try {
      const res = await api.patch('/auth/me', body);
      toast.success(res.data.message || 'Profile saved');
      await onSaved();
    } catch (err) {
      const fields = getFieldErrors(err);
      Object.entries(fields).forEach(([f, message]) => setError(f, { message }));
      if (!Object.keys(fields).length) setError('root', { message: getErrorMessage(err) });
    }
  };

  return (
    <Card>
      <CardHeader title="Personal details" subtitle="Only changed fields are saved." />
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-6 p-5">
        {errors.root && <Alert type="error">{errors.root.message}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Full name" required error={errors.name?.message} {...register('name')} />
          <Input label="Phone" required inputMode="numeric" maxLength={10} error={errors.phone?.message} {...register('phone')} />
          <Input label="Email" value={me.email} disabled hint="Your login - contact the admin to change it" readOnly />
        </div>

        {isPatient && (
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Health information - your doctors see this</legend>
            <Input label="Date of birth" type="date" max={today()} error={errors.dateOfBirth?.message} {...register('dateOfBirth')} />
            <div className="grid grid-cols-2 gap-3">
              <Select label="Gender" {...register('gender')}>
                <option value="">-</option><option value="MALE">Male</option><option value="FEMALE">Female</option><option value="OTHER">Other</option>
              </Select>
              <Select label="Blood group" {...register('bloodGroup')}>
                <option value="">-</option>{BLOOD.map((b) => <option key={b} value={b}>{b}</option>)}
              </Select>
            </div>
            <div className="sm:col-span-2"><Input label="Address" error={errors.address?.message} {...register('address')} /></div>
            <Textarea label="Allergies" rows={2} placeholder="e.g. Penicillin - leave empty if none" error={errors.allergies?.message} {...register('allergies')} />
            <Input label="Emergency contact" inputMode="numeric" maxLength={10} error={errors.emergencyContact?.message} {...register('emergencyContact')} />
          </fieldset>
        )}

        {isDoctor && (
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Practice - shown to patients</legend>
            <div>
              <Input label="Specialization" list="profile-specializations" error={errors.specialization?.message} hint="Patients find you by this in search" {...register('specialization')} />
              <datalist id="profile-specializations">{(specs.data ?? []).map((sp) => <option key={sp.name} value={sp.name} />)}</datalist>
            </div>
            <Input label="Qualifications" error={errors.qualifications?.message} {...register('qualifications')} />
            <Input label="Experience (years)" type="number" min="0" max="70" error={errors.experienceYears?.message} {...register('experienceYears')} />
            <Input label="Consultation fee (₹)" type="number" min="0" error={errors.consultationFee?.message} hint="New bookings only - booked visits keep their fee" {...register('consultationFee')} />
            <div className="sm:col-span-2"><Textarea label="Bio" rows={3} error={errors.bio?.message} {...register('bio')} /></div>
            <div className="grid grid-cols-2 gap-3 sm:col-span-2 md:grid-cols-4">
              <Input label="Starts" type="time" step="300" error={errors.startTime?.message} {...register('startTime')} />
              <Input label="Ends" type="time" step="300" error={errors.endTime?.message} {...register('endTime')} />
              <Select label="Slot length" {...register('slotDurationMinutes')}>
                {[10, 15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} min</option>)}
              </Select>
              <Select label="Weekly off" {...register('weeklyOff')}>
                <option value="">No day off</option>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
              </Select>
            </div>
            <p className="text-xs text-slate-500 sm:col-span-2">Changing hours never removes booked appointments - they stay as they are.</p>
          </fieldset>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button variant="secondary" disabled={!isDirty || isSubmitting} onClick={() => reset(toForm(me))}>Discard</Button>
          <Button type="submit" icon={Save} loading={isSubmitting} disabled={!isDirty}>Save changes</Button>
        </div>
      </form>
    </Card>
  );
}

function PasswordForm() {
  const { replaceToken } = useAuth();
  const {
    register, handleSubmit, reset, setError, formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(passwordSchema), defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' } });

  const onSubmit = async ({ currentPassword, newPassword }) => {
    try {
      const res = await api.patch('/auth/change-password', { currentPassword, newPassword });
      if (res.data.data?.token) replaceToken(res.data.data.token); // stay logged in on this device
      toast.success(res.data.message || 'Password changed');
      reset();
    } catch (err) {
      const fields = getFieldErrors(err);
      Object.entries(fields).forEach(([f, message]) => setError(f, { message }));
      if (!Object.keys(fields).length) setError('root', { message: getErrorMessage(err) });
    }
  };

  return (
    <Card>
      <CardHeader title="Change password" subtitle="Use 6+ characters with at least one letter and one number." />
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4 p-5">
        {errors.root && <Alert type="error">{errors.root.message}</Alert>}
        <PasswordInput label="Current password" autoComplete="current-password" error={errors.currentPassword?.message} {...register('currentPassword')} />
        <PasswordInput label="New password" autoComplete="new-password" error={errors.newPassword?.message} {...register('newPassword')} />
        <PasswordInput label="Repeat new password" autoComplete="new-password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />
        <Button type="submit" icon={KeyRound} loading={isSubmitting} className="w-full">Update password</Button>
      </form>
    </Card>
  );
}

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  return (
    <>
      <PageHeader title="My profile" subtitle="Your details and sign-in settings." />
      <Card className="mb-6 flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center">
        <Avatar name={user.name} size="xl" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-semibold text-slate-900">{user.name}</h2>
            <Badge tone="teal">{ROLE_LABEL[user.role]}</Badge>
          </div>
          <p className="text-sm text-slate-500">{user.email} · member since {formatDate(user.createdAt.slice(0, 10), 'MMM yyyy')}</p>
          {user.role === 'PATIENT' && user.profile?.allergies && (
            <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-rose-700"><ShieldAlert className="size-4" /> Allergies on file: {user.profile.allergies}</p>
          )}
        </div>
      </Card>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2"><ProfileForm me={user} onSaved={refreshUser} /></div>
        <div><PasswordForm /></div>
      </div>
    </>
  );
}
