// My Appointments: Upcoming / Past tabs, search, status filter, pagination,
// and Cancel / Reschedule / Prescription / Rate actions.
import { useSearchParams, useNavigate } from 'react-router';
import { CalendarPlus, CalendarDays } from 'lucide-react';
import api from '../../api/client';
import useFetch from '../../hooks/useFetch';
import AppointmentCard from '../../components/appointments/AppointmentCard';
import { useAppointmentActions } from '../../components/appointments/AppointmentActions';
import {
  Button, EmptyState, ErrorState, PageHeader, Pagination, SearchInput, Select, Skeleton, Tabs,
} from '../../components/ui';

export default function AppointmentsPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const tab = params.get('tab') === 'past' ? 'past' : 'upcoming';
  const search = params.get('search') ?? '';
  const status = params.get('status') ?? '';
  const page = Number(params.get('page') || 1);

  const set = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  };

  const { data, meta, loading, error, refetch } = useFetch(
    () => api.get('/appointments', {
      params: { scope: tab, search: search || undefined, status: status || undefined, page, limit: 10 },
    }),
    [tab, search, status, page]
  );
  const actions = useAppointmentActions(refetch);

  return (
    <>
      <PageHeader
        title="My appointments"
        subtitle="Upcoming visits and your consultation history."
        actions={<Button icon={CalendarPlus} onClick={() => navigate('/patient/doctors')}>Book new</Button>}
      />

      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Tabs
          value={tab}
          onChange={(t) => set({ tab: t === 'past' ? 'past' : '', status: '' })}
          tabs={[{ value: 'upcoming', label: 'Upcoming' }, { value: 'past', label: 'Past' }]}
        />
        <div className="flex flex-col gap-2 sm:flex-row">
          <SearchInput className="sm:w-72" value={search} onSearch={(v) => set({ search: v })} placeholder="Search doctor, reason or ID" />
          {tab === 'past' && (
            <Select aria-label="Filter by status" value={status} onChange={(e) => set({ status: e.target.value })} className="sm:w-44">
              <option value="">All statuses</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="NO_SHOW">No-show</option>
              <option value="CONFIRMED">Missed (not marked)</option>
            </Select>
          )}
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : loading && !data ? (
        <div className="space-y-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-28" />)}</div>
      ) : data.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={search || status ? 'No matching appointments' : tab === 'upcoming' ? 'No upcoming appointments' : 'No past appointments'}
          message={tab === 'upcoming' ? 'Book a doctor and it will show up here.' : 'Your completed and cancelled visits will appear here.'}
          action={tab === 'upcoming' && <Button onClick={() => navigate('/patient/doctors')}>Find a doctor</Button>}
        />
      ) : (
        <>
          <div className={`space-y-3 ${loading ? 'opacity-60' : ''}`}>
            {data.map((a) => <AppointmentCard key={a.id} appointment={a} actions={actions} />)}
          </div>
          <Pagination meta={meta} onPageChange={(p) => set({ page: String(p) })} label="appointments" />
        </>
      )}

      {actions.modals}
    </>
  );
}
