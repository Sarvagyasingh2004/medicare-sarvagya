// Admin "Users": every login account (admin, doctors, pharmacists, patients).
// Deactivate / activate any account (soft delete: the data stays, the person
// just can't log in - their current session ends on the next request).
// Also: add a pharmacist account.
import { useState } from 'react';
import { Link } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { UserPlus, UserX, UserCheck, ShieldCheck } from 'lucide-react';
import api, { getErrorMessage, getFieldErrors } from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { useAuth } from '../../context/AuthContext';
import { ROLE_LABEL } from '../../config/roles';
import { timeAgo } from '../../utils/format';
import { emailRule, nameRule, passwordRule, phoneRule } from '../../utils/validation';
import {
  Alert, Avatar, Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, Input, Modal, PageHeader, Pagination,
  PasswordInput, SearchInput, Select, Skeleton, Tabs,
} from '../../components/ui';

const ROLE_TONE = { ADMIN: 'purple', DOCTOR: 'blue', PHARMACIST: 'amber', PATIENT: 'teal' };

/** Activate / deactivate button with a confirm dialog. Used here and on the patient page. */
export function AccountToggle({ user, onDone, size = 'md' }) {
  const { user: me } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  if (user.id === me.id) return <span className="text-xs text-slate-400">(you)</span>;

  const run = async () => {
    setBusy(true);
    try {
      const res = await api.patch(`/admin/users/${user.id}/status`, { isActive: !user.isActive });
      toast.success(res.data.message, { duration: 7000 });
      setOpen(false);
      onDone?.();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {user.isActive
        ? <Button size={size} variant="secondary" icon={UserX} className="text-rose-600" onClick={() => setOpen(true)}>Deactivate</Button>
        : <Button size={size} variant="soft" icon={UserCheck} onClick={() => setOpen(true)}>Activate</Button>}
      <ConfirmDialog
        open={open}
        title={user.isActive ? `Deactivate ${user.name}?` : `Activate ${user.name}?`}
        message={user.isActive
          ? 'They will be logged out and can no longer sign in. Their records (appointments, prescriptions, orders) are kept, and you can activate the account again at any time.'
          : 'They will be able to sign in again with their existing password.'}
        confirmLabel={user.isActive ? 'Deactivate' : 'Activate'}
        danger={user.isActive}
        loading={busy}
        onConfirm={run}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

const pharmacistSchema = z.object({ name: nameRule, email: emailRule, phone: phoneRule, password: passwordRule });

function AddPharmacistModal({ onClose, onSaved }) {
  const {
    register, handleSubmit, setError, formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(pharmacistSchema) });

  const onSubmit = async (v) => {
    try {
      const res = await api.post('/admin/pharmacists', v);
      toast.success(res.data.message);
      onSaved();
      onClose();
    } catch (err) {
      const fields = getFieldErrors(err);
      Object.entries(fields).forEach(([f, message]) => setError(f, { message }));
      if (err.response?.status === 409) setError('email', { message: getErrorMessage(err) });
      else if (!Object.keys(fields).length) setError('root', { message: getErrorMessage(err) });
    }
  };

  return (
    <Modal
      open
      onClose={isSubmitting ? undefined : onClose}
      title="Add pharmacist"
      description="They can manage medicines, stock and pharmacy orders. Share the first password privately."
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
          <Button type="submit" form="pharmacist-form" loading={isSubmitting}>Add pharmacist</Button>
        </>
      )}
    >
      <form id="pharmacist-form" noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {errors.root && <Alert type="error">{errors.root.message}</Alert>}
        <Input label="Full name" required error={errors.name?.message} {...register('name')} />
        <Input label="Email (login)" required type="email" error={errors.email?.message} {...register('email')} />
        <Input label="Phone" required inputMode="numeric" maxLength={10} error={errors.phone?.message} {...register('phone')} />
        <PasswordInput label="First password" required autoComplete="new-password" hint="6+ characters with a letter and a number" error={errors.password?.message} {...register('password')} />
      </form>
    </Modal>
  );
}

export default function UsersPage() {
  const [role, setRole] = useState('');
  const [active, setActive] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const { data, meta, loading, error, refetch } = useFetch(
    () => api.get('/admin/users', { params: { role: role || undefined, isActive: active || undefined, search: search || undefined, page, limit: 12 } }),
    [role, active, search, page]
  );
  const profileLink = (u) => (u.role === 'PATIENT' ? `/admin/patients/${u.patientId}` : u.role === 'DOCTOR' ? '/admin/doctors' : null);

  return (
    <>
      <PageHeader
        title="Users & access"
        subtitle="Every login account. Deactivating keeps all records but blocks sign-in."
        actions={<Button icon={UserPlus} onClick={() => setAdding(true)}>Add pharmacist</Button>}
      />
      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="overflow-x-auto">
          <Tabs
            value={role}
            onChange={(r) => { setRole(r); setPage(1); }}
            tabs={[{ value: '', label: 'All' }, { value: 'PATIENT', label: 'Patients' }, { value: 'DOCTOR', label: 'Doctors' }, { value: 'PHARMACIST', label: 'Pharmacists' }, { value: 'ADMIN', label: 'Admins' }]}
          />
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <SearchInput className="sm:w-72" value={search} onSearch={(v) => { setSearch(v); setPage(1); }} placeholder="Search name, email or phone" />
          <Select aria-label="Account status" className="sm:w-40" value={active} onChange={(e) => { setActive(e.target.value); setPage(1); }}>
            <option value="">Any status</option><option value="true">Active</option><option value="false">Deactivated</option>
          </Select>
        </div>
      </div>

      {error ? <ErrorState message={error} onRetry={refetch} /> : loading && !data ? (
        <Skeleton className="h-80" />
      ) : data.length === 0 ? (
        <EmptyState icon={ShieldCheck} title="No accounts found" message="Try another tab or search." />
      ) : (
        <>
          <Card className={`divide-y divide-slate-100 ${loading ? 'opacity-60' : ''}`}>
            {data.map((u) => (
              <div key={u.id} className={`flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center ${u.isActive ? '' : 'bg-slate-50/70'}`}>
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar name={u.name} size="sm" />
                  <div className="min-w-0">
                    <p className={`font-medium ${u.isActive ? 'text-slate-900' : 'text-slate-400 line-through'}`}>
                      {profileLink(u) ? <Link to={profileLink(u)} className="hover:underline">{u.name}</Link> : u.name}
                    </p>
                    <p className="truncate text-sm text-slate-500">{u.email} · {u.phone}{u.specialization ? ` · ${u.specialization}` : ''}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge tone={ROLE_TONE[u.role]}>{ROLE_LABEL[u.role]}</Badge>
                  <span className="hidden w-28 text-right text-xs text-slate-400 md:block">joined {timeAgo(u.createdAt)}</span>
                  <AccountToggle user={u} onDone={refetch} size="sm" />
                </div>
              </div>
            ))}
          </Card>
          <Pagination meta={meta} onPageChange={setPage} label="accounts" />
        </>
      )}
      {adding && <AddPharmacistModal onClose={() => setAdding(false)} onSaved={refetch} />}
    </>
  );
}
