// One appointment in a list (patient view).
import { Link } from 'react-router';
import { CalendarClock, FileText, Star, RefreshCw, X } from 'lucide-react';
import { formatCurrency, formatDate, formatFriendlyDate, formatTime } from '../../utils/format';
import { Avatar, Button, Card, StatusBadge } from '../ui';

export default function AppointmentCard({ appointment: a, actions }) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        {/* Date block */}
        <div className="flex w-full shrink-0 items-center gap-3 sm:w-auto">
          <div className="flex size-14 flex-col items-center justify-center rounded-xl bg-brand-50 text-brand-800">
            <span className="text-[11px] font-semibold uppercase">{formatDate(a.date, 'MMM')}</span>
            <span className="text-xl font-bold leading-none">{formatDate(a.date, 'd')}</span>
          </div>
          <div className="sm:hidden">
            <StatusBadge status={a.status} />
          </div>
        </div>

        {/* Doctor + reason */}
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <Avatar name={a.doctor.name} />
          <div className="min-w-0">
            <Link to={`/patient/appointments/${a.id}`} className="font-semibold text-slate-900 hover:text-brand-700">
              {a.doctor.name}
            </Link>
            <p className="text-sm text-slate-500">{a.doctor.specialization}</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-700">
              <CalendarClock className="size-4 text-slate-400" aria-hidden />
              {formatFriendlyDate(a.date)}, {formatTime(a.slotTime)}
              <span className="text-slate-300">·</span>
              <span className="text-slate-500">#{a.id}</span>
              <span className="text-slate-300">·</span>
              <span className="text-slate-500">{formatCurrency(a.consultationFee)}</span>
            </p>
            {a.reason && <p className="mt-1 line-clamp-1 text-sm text-slate-500">"{a.reason}"</p>}
          </div>
        </div>

        {/* Status + actions */}
        <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
          <div className="hidden sm:block">
            <StatusBadge status={a.status} />
          </div>
          <div className="flex flex-wrap gap-2">
            {a.canReschedule && (
              <Button size="sm" variant="secondary" icon={RefreshCw} onClick={() => actions.reschedule(a)}>Reschedule</Button>
            )}
            {a.canCancel && (
              <Button size="sm" variant="ghost" icon={X} className="text-rose-600 hover:bg-rose-50" onClick={() => actions.cancel(a)}>
                Cancel
              </Button>
            )}
            {a.prescriptionId && (
              <Link to={`/patient/prescriptions/${a.prescriptionId}`}>
                <span className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-50 px-3 text-sm font-medium text-brand-800 hover:bg-brand-100">
                  <FileText className="size-4" aria-hidden /> Prescription
                </span>
              </Link>
            )}
            {a.canReview && (
              <Button size="sm" variant="soft" icon={Star} onClick={() => actions.review(a)}>Rate visit</Button>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
