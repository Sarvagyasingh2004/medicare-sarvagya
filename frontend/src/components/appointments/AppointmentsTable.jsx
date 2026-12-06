// Appointments table for doctor and admin screens, with tabs, search,
// status/date filters and pagination. `renderActions(appointment, refetch)`
// lets each screen add its own buttons.
import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import api from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { formatDate, formatTime } from '../../utils/format';
import {
  Card, EmptyState, ErrorState, Input, Pagination, SearchInput, Select, Skeleton, StatusBadge, Tabs,
} from '../ui';

export default function AppointmentsTable({
  showDoctor = true, showPatient = true, renderActions, extraParams = {}, initialScope = 'upcoming',
}) {
  const [scope, setScope] = useState(initialScope);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [date, setDate] = useState('');
  const [page, setPage] = useState(1);

  const { data, meta, loading, error, refetch } = useFetch(
    () => api.get('/appointments', {
      params: { scope, search: search || undefined, status: status || undefined, date: date || undefined, page, limit: 10, ...extraParams },
    }),
    [scope, search, status, date, page, JSON.stringify(extraParams)]
  );

  const reset = (fn) => (v) => { fn(v); setPage(1); };

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <Tabs
          value={scope}
          onChange={reset(setScope)}
          tabs={[
            { value: 'today', label: 'Today' },
            { value: 'upcoming', label: 'Upcoming' },
            { value: 'past', label: 'Past' },
            { value: 'all', label: 'All' },
          ]}
        />
        <div className="flex flex-col gap-2 sm:flex-row">
          <SearchInput className="sm:w-64" value={search} onSearch={reset(setSearch)} placeholder="Search name, reason or ID" />
          <Select aria-label="Status" value={status} onChange={(e) => reset(setStatus)(e.target.value)} className="sm:w-40">
            <option value="">All statuses</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="NO_SHOW">No-show</option>
          </Select>
          <Input aria-label="Date" type="date" value={date} onChange={(e) => reset(setDate)(e.target.value)} className="sm:w-44" />
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : loading && !data ? (
        <Skeleton className="h-64" />
      ) : data.length === 0 ? (
        <EmptyState icon={CalendarDays} title="No appointments found" message="Try another tab or clear the filters." />
      ) : (
        <>
          <Card className={`overflow-x-auto ${loading ? 'opacity-60' : ''}`} tabIndex={0} role="region" aria-label="Appointments table">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">ID</th>
                  <th className="px-4 py-3 font-medium">Date & time</th>
                  {showPatient && <th className="px-4 py-3 font-medium">Patient</th>}
                  {showDoctor && <th className="px-4 py-3 font-medium">Doctor</th>}
                  <th className="hidden px-4 py-3 font-medium lg:table-cell">Reason</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  {renderActions && <th className="px-4 py-3 text-right font-medium">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 text-slate-500">#{a.id}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <p className="font-medium text-slate-800">{formatDate(a.date)}</p>
                      <p className="text-xs text-slate-500">{formatTime(a.slotTime)}</p>
                    </td>
                    {showPatient && (
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800">{a.patient.name}</p>
                        <p className="text-xs text-slate-500">{a.patient.phone}</p>
                      </td>
                    )}
                    {showDoctor && (
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800">{a.doctor.name}</p>
                        <p className="text-xs text-slate-500">{a.doctor.specialization}</p>
                      </td>
                    )}
                    <td className="hidden max-w-xs truncate px-4 py-3 text-slate-600 lg:table-cell">{a.reason}</td>
                    <td className="px-4 py-3"><StatusBadge status={a.status} /></td>
                    {renderActions && <td className="whitespace-nowrap px-4 py-3 text-right">{renderActions(a, refetch)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Pagination meta={meta} onPageChange={setPage} label="appointments" />
        </>
      )}
    </>
  );
}
