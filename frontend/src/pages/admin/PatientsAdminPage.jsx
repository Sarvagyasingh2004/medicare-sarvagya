// Admin "Patients": searchable list -> detail page with stats, profile
// editing, account on/off and the patient's appointment history.
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import {
  Users, ChevronRight, ArrowLeft, Pencil, ShieldAlert, Phone, Mail, MapPin, CalendarDays, ClipboardList, ShoppingBag, FlaskConical, IndianRupee,
} from 'lucide-react';
import api, { getErrorMessage, getFieldErrors } from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { formatCurrency, formatDate, humanize } from '../../utils/format';
import { nameRule, phoneRule } from '../../utils/validation';
import AppointmentsTable from '../../components/appointments/AppointmentsTable';
import { AccountToggle } from './UsersPage';
import {
  Alert, Avatar, Badge, Button, Card, CardHeader, EmptyState, ErrorState, Input, Modal, PageHeader, PageLoader,
  Pagination, SearchInput, Select, Skeleton, StatCard, Textarea,
} from '../../components/ui';

// ------------------------------------------------------------------ list
export function PatientsAdminPage() {
  const [search, setSearch] = useState('');
  const [active, setActive] = useState('');
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, refetch } = useFetch(
    () => api.get('/admin/patients', { params: { search: search || undefined, isActive: active || undefined, page, limit: 10 } }),
    [search, active, page]
  );

  return (
    <>
      <PageHeader title="Patients" subtitle="Everyone registered as a patient, with visit history." />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <SearchInput className="sm:w-80" value={search} onSearch={(v) => { setSearch(v); setPage(1); }} placeholder="Search name, email or phone" />
        <Select aria-label="Account status" className="sm:w-44" value={active} onChange={(e) => { setActive(e.target.value); setPage(1); }}>
          <option value="">All accounts</option>
          <option value="true">Active</option>
          <option value="false">Deactivated</option>
        </Select>
      </div>
      {error ? <ErrorState message={error} onRetry={refetch} /> : loading && !data ? (
        <Skeleton className="h-72" />
      ) : data.length === 0 ? (
        <EmptyState icon={Users} title="No patients found" message="Try another search." />
      ) : (
        <>
          <Card className={`divide-y divide-slate-100 ${loading ? 'opacity-60' : ''}`}>
            {data.map((p) => (
              <Link key={p.id} to={`/admin/patients/${p.id}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-slate-50">
                <Avatar name={p.name} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-900">
                    {p.name} {!p.isActive && <Badge className="ml-1">Deactivated</Badge>}
                  </p>
                  <p className="truncate text-sm text-slate-500">{p.email} · {p.phone}</p>
                </div>
                <div className="hidden text-sm text-slate-600 md:block md:w-40">
                  {[p.age && `${p.age} yrs`, p.gender && humanize(p.gender), p.bloodGroup].filter(Boolean).join(' · ') || '-'}
                </div>
                <div className="hidden text-right text-sm sm:block sm:w-36">
                  <p className="text-slate-700">{p.totalAppointments} visit{p.totalAppointments === 1 ? '' : 's'}</p>
                  <p className="text-xs text-slate-400">{p.lastVisit ? `last ${formatDate(p.lastVisit)}` : 'no visits yet'}</p>
                </div>
                <ChevronRight className="size-4 text-slate-400" aria-hidden />
              </Link>
            ))}
          </Card>
          <Pagination meta={meta} onPageChange={setPage} label="patients" />
        </>
      )}
    </>
  );
}

// ------------------------------------------------------------------ edit
const BLOOD = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const editSchema = z.object({
  name: nameRule,
  phone: phoneRule,
  dateOfBirth: z.string().optional(),
  gender: z.string().optional(),
  bloodGroup: z.string().optional(),
  address: z.string().trim().max(255).optional(),
  allergies: z.string().trim().max(500).optional(),
  emergencyContact: z.union([z.literal(''), phoneRule]).optional(),
});

function EditPatientModal({ patient, onClose, onSaved }) {
  const {
    register, handleSubmit, setError, formState: { errors, isSubmitting, dirtyFields },
  } = useForm({
    resolver: zodResolver(editSchema),
    defaultValues: {
      name: patient.name, phone: patient.phone, dateOfBirth: patient.dateOfBirth ?? '', gender: patient.gender ?? '',
      bloodGroup: patient.bloodGroup ?? '', address: patient.address ?? '', allergies: patient.allergies ?? '',
      emergencyContact: patient.emergencyContact ?? '',
    },
  });

  const onSubmit = async (v) => {
    const body = {};
    Object.keys(dirtyFields).forEach((k) => { body[k] = v[k] === '' ? null : v[k]; });
    if (!Object.keys(body).length) { onClose(); return; }
    try {
      const res = await api.patch(`/admin/patients/${patient.id}`, body);
      toast.success(res.data.message);
      onSaved();
      onClose();
    } catch (err) {
      const fields = getFieldErrors(err);
      Object.entries(fields).forEach(([f, message]) => setError(f, { message }));
      if (!Object.keys(fields).length) setError('root', { message: getErrorMessage(err) });
    }
  };

  return (
    <Modal
      open
      size="lg"
      onClose={isSubmitting ? undefined : onClose}
      title={`Edit ${patient.name}`}
      description="Email is the login, so only the patient can change it."
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
          <Button type="submit" form="patient-form" loading={isSubmitting}>Save changes</Button>
        </>
      )}
    >
      <form id="patient-form" noValidate onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
        {errors.root && <div className="sm:col-span-2"><Alert type="error">{errors.root.message}</Alert></div>}
        <Input label="Full name" required error={errors.name?.message} {...register('name')} />
        <Input label="Phone" required inputMode="numeric" maxLength={10} error={errors.phone?.message} {...register('phone')} />
        <Input label="Date of birth" type="date" max={new Date().toLocaleDateString('en-CA')} error={errors.dateOfBirth?.message} {...register('dateOfBirth')} />
        <div className="grid grid-cols-2 gap-3">
          <Select label="Gender" {...register('gender')}>
            <option value="">-</option><option value="MALE">Male</option><option value="FEMALE">Female</option><option value="OTHER">Other</option>
          </Select>
          <Select label="Blood group" {...register('bloodGroup')}>
            <option value="">-</option>{BLOOD.map((b) => <option key={b} value={b}>{b}</option>)}
          </Select>
        </div>
        <div className="sm:col-span-2"><Input label="Address" error={errors.address?.message} {...register('address')} /></div>
        <Textarea label="Allergies" rows={2} placeholder="e.g. Penicillin" error={errors.allergies?.message} {...register('allergies')} />
        <Input label="Emergency contact" inputMode="numeric" maxLength={10} error={errors.emergencyContact?.message} {...register('emergencyContact')} />
      </form>
    </Modal>
  );
}

// ------------------------------------------------------------------ detail
export function PatientDetailAdminPage() {
  const { id } = useParams();
  const { data: p, loading, error, refetch } = useFetch(() => api.get(`/admin/patients/${id}`), [id]);
  const [editing, setEditing] = useState(false);

  if (loading && !p) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const info = [
    { icon: Mail, value: p.email },
    { icon: Phone, value: p.phone },
    { icon: MapPin, value: p.address || 'No address' },
    { icon: Phone, value: p.emergencyContact ? `Emergency: ${p.emergencyContact}` : 'No emergency contact' },
  ];

  return (
    <>
      <Link to="/admin/patients" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" /> All patients
      </Link>
      <Card className="p-5">
        <div className="flex flex-col gap-5 md:flex-row md:items-start">
          <Avatar name={p.name} size="xl" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold text-slate-900">{p.name}</h1>
              {p.isActive ? <Badge tone="green">Active</Badge> : <Badge>Deactivated</Badge>}
            </div>
            <p className="text-sm text-slate-500">
              {[p.age && `${p.age} yrs`, p.gender && humanize(p.gender), p.bloodGroup && `Blood ${p.bloodGroup}`].filter(Boolean).join(' · ') || 'Profile incomplete'}
              {' · '}patient since {formatDate(p.createdAt.slice(0, 10), 'MMM yyyy')}
            </p>
            {p.allergies && <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-rose-700"><ShieldAlert className="size-4" /> Allergic to {p.allergies}</p>}
            <ul className="mt-3 grid gap-1.5 text-sm text-slate-600 sm:grid-cols-2">
              {info.map((i) => <li key={i.value} className="flex items-center gap-2"><i.icon className="size-4 text-slate-400" aria-hidden /><span className="truncate">{i.value}</span></li>)}
            </ul>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>Edit profile</Button>
            <AccountToggle user={{ id: p.userId, name: p.name, isActive: p.isActive }} onDone={refetch} />
          </div>
        </div>
      </Card>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Visits" value={p.totalAppointments} icon={CalendarDays} tone="teal" hint={`${p.stats.upcomingAppointments} upcoming`} />
        <StatCard label="Prescriptions" value={p.stats.prescriptions} icon={ClipboardList} tone="blue" />
        <StatCard label="Pharmacy orders" value={p.stats.orders} icon={ShoppingBag} tone="amber" />
        <StatCard label="Medicine spend" value={formatCurrency(p.stats.medicineSpend)} icon={IndianRupee} tone="green" />
        <StatCard label="Lab tests" value={p.stats.labTests} icon={FlaskConical} tone="purple" />
      </div>

      <Card className="mt-6">
        <CardHeader title="Appointments" subtitle={`All visits booked by ${p.name}`} />
        <div className="p-5">
          <AppointmentsTable
            showPatient={false}
            initialScope="all"
            extraParams={{ patientId: p.id }}
          />
        </div>
      </Card>

      {editing && <EditPatientModal patient={p} onClose={() => setEditing(false)} onSaved={refetch} />}
    </>
  );
}
