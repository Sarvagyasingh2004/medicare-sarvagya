// One appointment in detail, with the actions allowed for its status.
import { useEffect } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, CalendarClock, FileText, Hash, IndianRupee, MessageSquareText, Star } from 'lucide-react';
import api from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { formatCurrency, formatDate, formatTime, timeAgo } from '../../utils/format';
import { useAppointmentActions } from '../../components/appointments/AppointmentActions';
import { Alert, Avatar, Badge, Button, Card, ErrorState, PageLoader, StatusBadge } from '../../components/ui';

const STATUS_TEXT = {
  CONFIRMED: 'Your appointment is confirmed. Please arrive 10 minutes early.',
  COMPLETED: 'This visit is complete.',
  CANCELLED: 'This appointment was cancelled.',
  NO_SHOW: 'This appointment was marked as a no-show.',
};

export default function AppointmentDetailPage() {
  const { id } = useParams();
  const { data: a, loading, error, refetch } = useFetch(() => api.get(`/appointments/${id}`), [id]);
  const actions = useAppointmentActions(refetch);
  useEffect(() => { document.title = `Appointment #${id} · MediCare`; }, [id]);

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const rows = [
    { icon: Hash, label: 'Appointment ID', value: `#${a.id}` },
    { icon: CalendarClock, label: 'Date & time', value: `${formatDate(a.date, 'EEEE, d MMMM yyyy')} at ${formatTime(a.slotTime)}` },
    { icon: IndianRupee, label: 'Consultation fee', value: formatCurrency(a.consultationFee) },
    { icon: MessageSquareText, label: 'Reason', value: a.reason || '-' },
  ];

  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/patient/appointments" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" /> My appointments
      </Link>
      <h1 className="mb-3 text-2xl font-semibold tracking-tight text-slate-900">Appointment #{a.id}</h1>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-4">
            <Avatar name={a.doctor.name} size="lg" />
            <div>
              <Link to={`/patient/doctors/${a.doctor.id}`} className="text-lg font-semibold text-slate-900 hover:text-brand-700">{a.doctor.name}</Link>
              <div className="mt-1"><Badge tone="teal">{a.doctor.specialization}</Badge></div>
            </div>
          </div>
          <StatusBadge status={a.status} />
        </div>

        <Alert type={a.status === 'CONFIRMED' ? 'info' : a.status === 'COMPLETED' ? 'success' : 'warning'} className="mt-5">
          {STATUS_TEXT[a.status]}
        </Alert>

        <dl className="mt-5 divide-y divide-slate-100">
          {rows.map((r) => (
            <div key={r.label} className="flex gap-3 py-3 text-sm">
              <r.icon className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden />
              <dt className="w-36 shrink-0 text-slate-500">{r.label}</dt>
              <dd className="font-medium text-slate-800">{r.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-xs text-slate-500">Booked {timeAgo(a.createdAt)}</p>

        <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-100 pt-5">
          {a.prescriptionId && (
            <Link to={`/patient/prescriptions/${a.prescriptionId}`} className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800">
              <FileText className="size-4" /> View prescription
            </Link>
          )}
          {a.canReschedule && <Button variant="secondary" onClick={() => actions.reschedule(a)}>Reschedule</Button>}
          {a.canCancel && <Button variant="ghost" className="text-rose-600 hover:bg-rose-50" onClick={() => actions.cancel(a)}>Cancel appointment</Button>}
          {a.canReview && <Button variant="soft" icon={Star} onClick={() => actions.review(a)}>Rate this visit</Button>}
          {a.hasReview && <Badge tone="green">You reviewed this visit</Badge>}
        </div>
      </Card>

      {actions.modals}
    </div>
  );
}
