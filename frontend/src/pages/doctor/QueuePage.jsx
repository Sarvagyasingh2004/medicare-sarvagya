// Today's Queue: patients in slot order. Mark Complete / No-show, then write
// the prescription. Can step to other days (future days are read-only).
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { addDays, format, isAfter, parseISO, startOfDay } from 'date-fns';
import toast from 'react-hot-toast';
import { CheckCircle2, ChevronLeft, ChevronRight, FilePlus2, FileText, ShieldAlert, UserX, CalendarDays } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { formatDate, formatTime, humanize } from '../../utils/format';
import {
  Avatar, Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, PageHeader, Skeleton, StatusBadge,
} from '../../components/ui';

export default function QueuePage() {
  const navigate = useNavigate();
  const today = format(new Date(), 'yyyy-MM-dd');
  const [date, setDate] = useState(today);
  const [busyId, setBusyId] = useState(null);
  const [noShow, setNoShow] = useState(null);
  const { data, loading, error, refetch } = useFetch(() => api.get('/appointments/queue', { params: { date } }), [date]);

  const isFuture = isAfter(parseISO(date), startOfDay(new Date()));
  const shift = (days) => setDate(format(addDays(parseISO(date), days), 'yyyy-MM-dd'));

  const setStatus = async (item, status) => {
    setBusyId(item.appointmentId);
    try {
      await api.patch(`/appointments/${item.appointmentId}/status`, { status });
      if (status === 'COMPLETED') {
        toast.success(`${item.patient.name}'s visit completed. You can write the prescription now.`);
      } else {
        toast.success(`${item.patient.name} marked as no-show`);
      }
      setNoShow(null);
      refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const s = data?.summary;

  return (
    <>
      <PageHeader title="Patient queue" subtitle="Your appointments in slot order." />

      {/* Day switcher */}
      <Card className="mb-5 flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => shift(-1)} aria-label="Previous day"><ChevronLeft className="size-4" /></Button>
          <p className="min-w-44 text-center font-semibold text-slate-800">
            {date === today ? 'Today' : formatDate(date, 'EEEE')}, {formatDate(date, 'd MMM yyyy')}
          </p>
          <Button variant="ghost" size="sm" onClick={() => shift(1)} aria-label="Next day"><ChevronRight className="size-4" /></Button>
          {date !== today && <Button variant="soft" size="sm" onClick={() => setDate(today)}>Today</Button>}
        </div>
        {s && (
          <div className="flex flex-wrap gap-2 text-sm">
            <Badge tone="blue">{s.waiting} waiting</Badge>
            <Badge tone="green">{s.completed} completed</Badge>
            <Badge tone="amber">{s.noShow} no-show</Badge>
            {s.cancelled > 0 && <Badge tone="gray">{s.cancelled} cancelled</Badge>}
          </div>
        )}
      </Card>

      {error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : loading && !data ? (
        <div className="space-y-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : data.queue.length === 0 ? (
        <EmptyState icon={CalendarDays} title="No appointments on this day" message="Use the arrows to look at other days." />
      ) : (
        <ol className={`space-y-3 ${loading ? 'opacity-60' : ''}`}>
          {data.queue.map((q) => {
            const waiting = q.status === 'CONFIRMED';
            return (
              <li key={q.appointmentId}>
                <Card className={`p-4 sm:p-5 ${waiting ? '' : 'bg-slate-50/60'}`}>
                  <div className="flex flex-col gap-4 md:flex-row md:items-center">
                    <div className="flex items-center gap-4 md:w-40">
                      <span className={`flex size-10 items-center justify-center rounded-full text-sm font-bold ${waiting ? 'bg-brand-700 text-white' : 'bg-slate-200 text-slate-600'}`}>
                        {q.queueNumber}
                      </span>
                      <div>
                        <p className="font-semibold text-slate-800">{formatTime(q.slotTime)}</p>
                        <StatusBadge status={q.status} />
                      </div>
                    </div>

                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <Avatar name={q.patient.name} />
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900">{q.patient.name}</p>
                        <p className="text-sm text-slate-500">
                          {[q.patient.age && `${q.patient.age} yrs`, q.patient.gender && humanize(q.patient.gender), q.patient.bloodGroup, q.patient.phone].filter(Boolean).join(' · ')}
                        </p>
                        <p className="mt-1 text-sm text-slate-700">“{q.reason}”</p>
                        {q.patient.allergies && (
                          <p className="mt-1 inline-flex items-center gap-1 rounded bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700">
                            <ShieldAlert className="size-3.5" /> Allergies: {q.patient.allergies}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 md:justify-end">
                      {waiting && !isFuture && (
                        <>
                          <Button size="sm" icon={CheckCircle2} loading={busyId === q.appointmentId} onClick={() => setStatus(q, 'COMPLETED')}>
                            Complete
                          </Button>
                          <Button
                            size="sm" variant="secondary" icon={UserX}
                            disabled={busyId === q.appointmentId || !q.hasStarted}
                            title={q.hasStarted ? undefined : `Available from ${q.slotTime}`}
                            onClick={() => setNoShow(q)}
                          >
                            No-show
                          </Button>
                        </>
                      )}
                      {q.status === 'COMPLETED' && !q.prescriptionId && (
                        <Button size="sm" icon={FilePlus2} onClick={() => navigate(`/doctor/prescriptions/new?appointmentId=${q.appointmentId}`)}>
                          Write prescription
                        </Button>
                      )}
                      {q.prescriptionId && (
                        <Button size="sm" variant="soft" icon={FileText} onClick={() => navigate(`/doctor/prescriptions/${q.prescriptionId}`)}>
                          View Rx #{q.prescriptionId}
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              </li>
            );
          })}
        </ol>
      )}

      <ConfirmDialog
        open={Boolean(noShow)}
        title="Mark as no-show?"
        message={noShow && `${noShow.patient.name} (${formatTime(noShow.slotTime)}) did not come for the appointment.`}
        confirmLabel="Mark no-show"
        loading={busyId === noShow?.appointmentId}
        onConfirm={() => setStatus(noShow, 'NO_SHOW')}
        onClose={() => setNoShow(null)}
      />
    </>
  );
}
