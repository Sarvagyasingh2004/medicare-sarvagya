// Lab bookings list with status tabs, search and pagination.
// Shared by patient ("My lab tests"), doctor ("Tests I ordered") and admin
// ("Lab desk"). The backend already limits what each role can see.
//
// The status tab is kept in the URL (?status=REPORT_READY), so the patient
// dashboard's "Download report" tile opens the right tab.
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import toast from 'react-hot-toast';
import { FlaskConical, Download, CalendarDays, Stethoscope, FileText } from 'lucide-react';
import api from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { downloadFile } from '../../utils/download';
import { formatCurrency, formatFriendlyDate, timeAgo } from '../../utils/format';
import { Button, Card, EmptyState, ErrorState, Pagination, SearchInput, Skeleton, StatusBadge, Tabs } from '../ui';

const STATUS_TABS = [
  { value: '', label: 'All' },
  { value: 'BOOKED', label: 'Booked' },
  { value: 'SAMPLE_COLLECTED', label: 'Sample collected' },
  { value: 'REPORT_READY', label: 'Report ready' },
];

export function DownloadReportButton({ booking, size = 'sm' }) {
  const [busy, setBusy] = useState(false);
  if (!booking.reportAvailable) return null;
  const download = async () => {
    setBusy(true);
    try {
      const name = await downloadFile(`/lab-bookings/${booking.id}/report`, `MediCare-Report-${booking.id}`);
      toast.success(`Downloaded ${name}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  return <Button size={size} variant="soft" icon={Download} loading={busy} onClick={download}>Report</Button>;
}

export default function LabBookingList({
  showPatient = false, showOrderedBy = true, renderActions, refreshKey = 0, emptyMessage, emptyAction,
}) {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? '';
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const setStatus = (s) => {
    const next = new URLSearchParams(params);
    if (s) next.set('status', s); else next.delete('status');
    setParams(next, { replace: true });
    setPage(1);
  };

  const { data, meta, loading, error, refetch } = useFetch(
    () => api.get('/lab-bookings', { params: { status: status || undefined, search: search || undefined, page, limit: 10 } }),
    [status, search, page, refreshKey]
  );

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="overflow-x-auto"><Tabs value={status} onChange={setStatus} tabs={STATUS_TABS} /></div>
        <SearchInput
          className="lg:w-72"
          value={search}
          onSearch={(v) => { setSearch(v); setPage(1); }}
          placeholder={showPatient ? 'Search test or patient' : 'Search test'}
        />
      </div>

      {error ? <ErrorState message={error} onRetry={refetch} /> : loading && !data ? (
        <div className="space-y-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-20" />)}</div>
      ) : data.length === 0 ? (
        <EmptyState
          icon={FlaskConical}
          title={status || search ? 'No lab tests match' : 'No lab tests yet'}
          message={status || search ? 'Try another tab or search.' : emptyMessage}
          action={!status && !search ? emptyAction : undefined}
        />
      ) : (
        <>
          <Card className={`divide-y divide-slate-100 ${loading ? 'opacity-60' : ''}`}>
            {data.map((b) => (
              <div key={b.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-start gap-4">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-700">
                    <FlaskConical className="size-5" aria-hidden />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-900">
                      {b.test.name}
                      {showPatient && <span className="font-normal text-slate-500"> · {b.patient.name}</span>}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
                      <span className="inline-flex items-center gap-1"><CalendarDays className="size-3.5" aria-hidden />{formatFriendlyDate(b.bookingDate)}</span>
                      {showOrderedBy && b.orderedBy && (
                        <span className="inline-flex items-center gap-1"><Stethoscope className="size-3.5" aria-hidden />{b.orderedBy.name}</span>
                      )}
                      {b.prescriptionId && <span className="inline-flex items-center gap-1"><FileText className="size-3.5" aria-hidden />Rx #{b.prescriptionId}</span>}
                    </p>
                    <p className="text-xs text-slate-500">
                      Booking #{b.id} · {b.status === 'REPORT_READY' ? `report ready ${timeAgo(b.updatedAt)}` : `results in ~${b.test.turnaroundHours} h after sample`}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                  <span className="font-semibold text-slate-800">{formatCurrency(b.price)}</span>
                  <StatusBadge status={b.status} />
                  <DownloadReportButton booking={b} />
                  {renderActions?.(b, refetch)}
                </div>
              </div>
            ))}
          </Card>
          <Pagination meta={meta} onPageChange={setPage} label="lab tests" />
        </>
      )}
    </>
  );
}
