// Add / edit a doctor (admin). Creating one makes a login account + the
// doctor profile in one go (the backend does both in a single transaction).
// The working hours decide the bookable slots: 10:00-14:00 with 30-minute
// slots = 8 slots a day.
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import api, { getErrorMessage, getFieldErrors } from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { emailRule, nameRule, passwordRule, phoneRule } from '../../utils/validation';
import { Alert, Button, Input, Modal, PasswordInput, Select, Textarea } from '../ui';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SLOT_LENGTHS = [10, 15, 20, 30, 45, 60];
const empty = (v) => (v === '' || v === null ? undefined : v);

const base = z.object({
  name: nameRule,
  email: emailRule,
  phone: phoneRule,
  specialization: z.string().trim().min(2, 'Specialization is required').max(80),
  qualifications: z.string().trim().max(255).optional(),
  experienceYears: z.preprocess(empty, z.coerce.number({ error: 'Enter years of experience' }).int('Whole years only').min(0).max(70, 'Max 70 years')),
  consultationFee: z.preprocess(empty, z.coerce.number({ error: 'Enter the fee' }).min(0, 'Fee cannot be negative').max(100000)),
  startTime: z.string().min(1, 'Start time is required'),
  endTime: z.string().min(1, 'End time is required'),
  slotDurationMinutes: z.coerce.number(),
  weeklyOff: z.string(),
  bio: z.string().trim().max(2000).optional(),
});
const timings = (d) => !d.startTime || !d.endTime || d.startTime < d.endTime;
const createSchema = base.extend({ password: passwordRule }).refine(timings, { message: 'End time must be after start time', path: ['endTime'] });
const editSchema = base.extend({ password: z.string().optional() }).refine(timings, { message: 'End time must be after start time', path: ['endTime'] });

const EMPTY = {
  name: '', email: '', password: '', phone: '', specialization: '', qualifications: '', experienceYears: '',
  consultationFee: '', startTime: '10:00', endTime: '17:00', slotDurationMinutes: '30', weeklyOff: '0', bio: '',
};

export default function DoctorFormModal({ doctor, onClose, onSaved }) {
  const isEdit = Boolean(doctor?.id);
  const specs = useFetch(() => api.get('/doctors/specializations'), []);
  const {
    register, handleSubmit, reset, setError, watch, formState: { errors, isSubmitting, dirtyFields },
  } = useForm({ resolver: zodResolver(isEdit ? editSchema : createSchema), defaultValues: EMPTY });

  useEffect(() => {
    reset(isEdit ? {
      ...EMPTY,
      ...doctor,
      qualifications: doctor.qualifications ?? '',
      bio: doctor.bio ?? '',
      slotDurationMinutes: String(doctor.slotDurationMinutes),
      weeklyOff: doctor.weeklyOff === null ? '' : String(doctor.weeklyOff),
      password: '',
    } : EMPTY);
  }, [doctor, isEdit, reset]);

  // Live preview: how many slots a day these hours give
  const [st, et, len] = [watch('startTime'), watch('endTime'), Number(watch('slotDurationMinutes'))];
  const minutes = (t) => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : 0);
  const slotsPerDay = st && et && et > st ? Math.floor((minutes(et) - minutes(st)) / len) : 0;

  const onSubmit = async (v) => {
    const body = {
      ...v,
      qualifications: v.qualifications || null,
      bio: v.bio || null,
      slotDurationMinutes: Number(v.slotDurationMinutes),
      weeklyOff: v.weeklyOff === '' ? null : Number(v.weeklyOff),
    };
    if (isEdit) {
      delete body.password;
      Object.keys(body).forEach((k) => { if (!dirtyFields[k]) delete body[k]; });
      if (!Object.keys(body).length) { onClose(); return; }
    }
    try {
      const res = isEdit ? await api.patch(`/admin/doctors/${doctor.id}`, body) : await api.post('/admin/doctors', body);
      toast.success(res.data.message, { duration: 6000 });
      onSaved?.(res.data.data);
      onClose();
    } catch (err) {
      const fields = getFieldErrors(err);
      Object.entries(fields).forEach(([f, message]) => setError(f, { message }));
      // 409 is either "email already registered" or "timings would strand booked visits"
      if (err.response?.status === 409 && /email|registered/i.test(getErrorMessage(err))) setError('email', { message: getErrorMessage(err) });
      else if (!Object.keys(fields).length) setError('root', { message: getErrorMessage(err) });
    }
  };

  return (
    <Modal
      open
      onClose={isSubmitting ? undefined : onClose}
      size="lg"
      title={isEdit ? `Edit ${doctor.name}` : 'Add doctor'}
      description={isEdit ? 'Changes to hours only affect slots that are not booked yet.' : 'Creates the login account and the doctor profile. Share the first password with the doctor privately.'}
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
          <Button type="submit" form="doctor-form" loading={isSubmitting}>{isEdit ? 'Save changes' : 'Add doctor'}</Button>
        </>
      )}
    >
      <form id="doctor-form" noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {errors.root && <Alert type="error">{errors.root.message}</Alert>}
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Account</legend>
          <Input label="Full name" required placeholder="Dr. Meera Iyer" error={errors.name?.message} {...register('name')} />
          <Input label="Phone" required inputMode="numeric" maxLength={10} error={errors.phone?.message} {...register('phone')} />
          <Input label="Email (login)" required type="email" error={errors.email?.message} {...register('email')} />
          {!isEdit && <PasswordInput label="First password" required autoComplete="new-password" error={errors.password?.message} hint="6+ characters with a letter and a number" {...register('password')} />}
        </fieldset>

        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Profile</legend>
          <div>
            <Input label="Specialization" required list="specializations" placeholder="Cardiologist" error={errors.specialization?.message} {...register('specialization')} />
            <datalist id="specializations">{(specs.data ?? []).map((s) => <option key={s.name} value={s.name} />)}</datalist>
          </div>
          <Input label="Qualifications" placeholder="MBBS, MD" error={errors.qualifications?.message} {...register('qualifications')} />
          <Input label="Experience (years)" required type="number" min="0" max="70" error={errors.experienceYears?.message} {...register('experienceYears')} />
          <Input label="Consultation fee (₹)" required type="number" min="0" error={errors.consultationFee?.message} {...register('consultationFee')} />
          <div className="sm:col-span-2"><Textarea label="Bio" rows={2} placeholder="Shown on the doctor's public profile" error={errors.bio?.message} {...register('bio')} /></div>
        </fieldset>

        <fieldset className="grid gap-4 sm:grid-cols-4">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Working hours</legend>
          <Input label="Starts" required type="time" step="300" error={errors.startTime?.message} {...register('startTime')} />
          <Input label="Ends" required type="time" step="300" error={errors.endTime?.message} {...register('endTime')} />
          <Select label="Slot length" {...register('slotDurationMinutes')}>
            {SLOT_LENGTHS.map((m) => <option key={m} value={m}>{m} min</option>)}
          </Select>
          <Select label="Weekly off" {...register('weeklyOff')}>
            <option value="">No day off</option>
            {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
          </Select>
          <p className="text-sm text-slate-500 sm:col-span-4">
            {slotsPerDay > 0 ? <>= <span className="font-medium text-slate-800">{slotsPerDay} slots</span> a day</> : 'Set the hours to see how many slots that gives.'}
          </p>
        </fieldset>
      </form>
    </Modal>
  );
}
