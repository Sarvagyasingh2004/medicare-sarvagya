// Admin "Doctors": every doctor, including unavailable ones. Add, edit
// profile/hours/fee, and switch availability.
//
// R9: an unavailable doctor is hidden from patient search and new bookings
// are blocked. Existing appointments stay - the confirm dialog says how many.
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Star, Clock, Stethoscope } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { formatCurrency, formatTime } from '../../utils/format';
import DoctorFormModal from '../../components/admin/DoctorFormModal';
import {
  Avatar, Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, PageHeader, Pagination, SearchInput, Select, Skeleton,
} from '../../components/ui';

export default function DoctorsAdminPage() {
  const [search, setSearch] = useState('');
  const [availability, setAvailability] = useState('');
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, refetch } = useFetch(
    () => api.get('/admin/doctors', { params: { search: search || undefined, isAvailable: availability || undefined, page, limit: 10 } }),
    [search, availability, page]
  );
  const [editing, setEditing] = useState(undefined); // undefined closed, null add, object edit
  const [toggling, setToggling] = useState(null);
  const [busy, setBusy] = useState(false);

  const toggle = async () => {
    setBusy(true);
    try {
      const res = await api.patch(`/admin/doctors/${toggling.id}`, { isAvailable: !toggling.isAvailable });
      toast.success(res.data.message, { duration: 6000 });
      setToggling(null);
      refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Doctors"
        subtitle="Profiles, fees, working hours and availability."
        actions={<Button icon={Plus} onClick={() => setEditing(null)}>Add doctor</Button>}
      />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <SearchInput className="sm:w-80" value={search} onSearch={(v) => { setSearch(v); setPage(1); }} placeholder="Search name, specialization or email" />
        <Select aria-label="Availability" className="sm:w-48" value={availability} onChange={(e) => { setAvailability(e.target.value); setPage(1); }}>
          <option value="">All doctors</option>
          <option value="true">Available</option>
          <option value="false">Unavailable</option>
        </Select>
      </div>

      {error ? <ErrorState message={error} onRetry={refetch} /> : loading && !data ? (
        <div className="space-y-2">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : data.length === 0 ? (
        <EmptyState icon={Stethoscope} title="No doctors found" message={search || availability ? 'Try clearing the filters.' : 'Add the first doctor.'} />
      ) : (
        <>
          <Card className={`divide-y divide-slate-100 ${loading ? 'opacity-60' : ''}`}>
            {data.map((d) => (
              <div key={d.id} className="flex flex-col gap-4 px-5 py-4 lg:flex-row lg:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  <Avatar name={d.name} />
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900">
                      {d.name}
                      {!d.isActive && <Badge className="ml-2" tone="gray">Account off</Badge>}
                    </p>
                    <p className="text-sm text-slate-500">{d.specialization} · {d.experienceYears} yrs · <Star className="inline size-3.5 fill-amber-400 text-amber-400" aria-hidden /> {d.rating.toFixed(1)}</p>
                    <p className="truncate text-xs text-slate-400">{d.email} · {d.phone}</p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4 text-sm lg:w-96">
                  <div><p className="text-xs text-slate-400">Fee</p><p className="font-medium text-slate-800">{formatCurrency(d.consultationFee)}</p></div>
                  <div>
                    <p className="text-xs text-slate-400">Hours</p>
                    <p className="flex items-center gap-1 whitespace-nowrap text-slate-700"><Clock className="size-3.5" aria-hidden />{formatTime(d.startTime)}-{formatTime(d.endTime)}</p>
                    <p className="text-xs text-slate-400">{d.slotDurationMinutes} min{d.weeklyOffDay ? ` · off ${d.weeklyOffDay.slice(0, 3)}` : ''}</p>
                  </div>
                  <div><p className="text-xs text-slate-400">Visits</p><p className="text-slate-700">{d.upcomingAppointments} upcoming</p><p className="text-xs text-slate-400">{d.completedAppointments} completed</p></div>
                </div>
                <div className="flex items-center gap-2 lg:justify-end">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={d.isAvailable}
                    aria-label={`${d.name} available for booking`}
                    onClick={() => setToggling(d)}
                    className="flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm hover:bg-slate-50"
                  >
                    <span className={`relative inline-block h-6 w-11 shrink-0 rounded-full transition-colors ${d.isAvailable ? 'bg-brand-600' : 'bg-slate-300'}`}>
                      <span className={`absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform ${d.isAvailable ? 'translate-x-5' : 'translate-x-0'}`} />
                    </span>
                    <span className={d.isAvailable ? 'text-brand-800' : 'text-slate-500'}>{d.isAvailable ? 'Available' : 'Unavailable'}</span>
                  </button>
                  <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setEditing(d)}>Edit</Button>
                </div>
              </div>
            ))}
          </Card>
          <Pagination meta={meta} onPageChange={setPage} label="doctors" />
        </>
      )}

      {editing !== undefined && <DoctorFormModal doctor={editing} onClose={() => setEditing(undefined)} onSaved={refetch} />}
      <ConfirmDialog
        open={Boolean(toggling)}
        title={toggling?.isAvailable ? `Mark ${toggling?.name} unavailable?` : `Make ${toggling?.name} available?`}
        message={toggling?.isAvailable
          ? `Patients won't find this doctor in search and can't book new appointments.${toggling.upcomingAppointments ? ` ${toggling.upcomingAppointments} upcoming appointment(s) stay booked - review them in Appointments.` : ''}`
          : 'Patients will be able to find and book this doctor again.'}
        confirmLabel={toggling?.isAvailable ? 'Mark unavailable' : 'Make available'}
        danger={toggling?.isAvailable}
        loading={busy}
        onConfirm={toggle}
        onClose={() => setToggling(null)}
      />
    </>
  );
}
