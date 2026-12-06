// Patient dashboard: KPI cards, next appointment, quick actions, recent visits,
// notification bell. Everything comes from GET /api/dashboard.
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  Bell, CalendarDays, CalendarPlus, ClipboardList, Download, FlaskConical, Pill, Wallet,
  CalendarClock, ChevronRight, PackageCheck, Stethoscope,
} from 'lucide-react';
import api from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { useAuth } from '../../context/AuthContext';
import { displayName, formatCurrency, formatDate, formatFriendlyDate, formatTime } from '../../utils/format';
import { greeting } from '../../utils/greeting';
import { useAppointmentActions } from '../../components/appointments/AppointmentActions';
import {
  Avatar, Button, Card, CardHeader, EmptyState, ErrorState, PageHeader, Skeleton, StatCard, StatusBadge,
} from '../../components/ui';

const NOTIFICATION_ICON = { APPOINTMENT_SOON: CalendarClock, REPORT_READY: FlaskConical, ORDER_DELIVERED: PackageCheck };
const notificationLink = (n) =>
  n.type === 'APPOINTMENT_SOON' ? `/patient/appointments/${n.refId}` : n.type === 'REPORT_READY' ? '/patient/lab' : `/patient/orders/${n.refId}`;

function NotificationBell({ notifications }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative inline-flex size-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
        aria-label={`${notifications.count} new notifications`}
        aria-expanded={open}
      >
        <Bell className="size-5" />
        {notifications.count > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-rose-600 text-[11px] font-bold text-white">
            {notifications.count}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          <p className="border-b border-slate-100 px-4 py-3 text-sm font-semibold">Notifications</p>
          {notifications.items.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-slate-500">You're all caught up.</p>
          ) : (
            <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
              {notifications.items.map((n) => {
                const Icon = NOTIFICATION_ICON[n.type] ?? Bell;
                return (
                  <li key={`${n.type}-${n.refId}`}>
                    <Link to={notificationLink(n)} className="flex gap-3 px-4 py-3 text-sm hover:bg-slate-50" onClick={() => setOpen(false)}>
                      <Icon className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden />
                      <span className="text-slate-700">{n.message}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

const QUICK_ACTIONS = [
  { to: '/patient/doctors', label: 'Book appointment', icon: CalendarPlus, tone: 'bg-brand-50 text-brand-700' },
  { to: '/patient/pharmacy', label: 'Order medicine', icon: Pill, tone: 'bg-sky-50 text-sky-700' },
  { to: '/patient/lab', label: 'Book lab test', icon: FlaskConical, tone: 'bg-violet-50 text-violet-700' },
  { to: '/patient/lab?status=REPORT_READY', label: 'Download report', icon: Download, tone: 'bg-amber-50 text-amber-700' },
];

export default function PatientDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, loading, error, refetch } = useFetch(() => api.get('/dashboard'), []);
  const actions = useAppointmentActions(refetch);

  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const k = data?.kpis;
  const next = data?.nextAppointment;

  return (
    <>
      <PageHeader
        docTitle="Dashboard"
        title={`${greeting()}, ${displayName(user.name, user.role)}`}
        subtitle="Your health at a glance."
        actions={
          <>
            {data && <NotificationBell notifications={data.notifications} />}
            <Button icon={CalendarPlus} onClick={() => navigate('/patient/doctors')}>Book appointment</Button>
          </>
        }
      />

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {loading ? (
          Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[104px]" />)
        ) : (
          <>
            <StatCard label="Upcoming appointments" value={k.upcomingAppointments} icon={CalendarDays} tone="teal" />
            <StatCard label="Active prescriptions" value={k.activePrescriptions} icon={ClipboardList} tone="blue" hint="Last 30 days" />
            <StatCard label="Lab reports ready" value={k.labReportsReady} icon={FlaskConical} tone="purple" />
            <StatCard label="Medicine spend this month" value={formatCurrency(k.medicineSpendThisMonth)} icon={Wallet} tone="amber" />
          </>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Next appointment */}
        <Card className="lg:col-span-2">
          <CardHeader title="Next appointment" />
          <div className="p-5">
            {loading ? (
              <Skeleton className="h-28" />
            ) : !next ? (
              <EmptyState
                icon={Stethoscope}
                title="No upcoming appointments"
                message="Find a doctor and book a slot in a few clicks."
                action={<Button onClick={() => navigate('/patient/doctors')}>Find a doctor</Button>}
              />
            ) : (
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <div className="flex flex-1 items-center gap-4">
                  <Avatar name={next.doctor.name} size="lg" />
                  <div>
                    <p className="font-semibold text-slate-900">{next.doctor.name}</p>
                    <p className="text-sm text-slate-500">{next.doctor.specialization}</p>
                    <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-2.5 py-1 text-sm font-medium text-brand-800">
                      <CalendarClock className="size-4" aria-hidden />
                      {formatFriendlyDate(next.date)} · {formatTime(next.slotTime)}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 sm:flex-col">
                  <Button size="sm" variant="secondary" onClick={() => navigate(`/patient/appointments/${next.id}`)}>View details</Button>
                  <Button size="sm" variant="secondary" onClick={() => actions.reschedule(next)}>Reschedule</Button>
                  <Button size="sm" variant="ghost" className="text-rose-600 hover:bg-rose-50" onClick={() => actions.cancel(next)}>Cancel</Button>
                </div>
              </div>
            )}
          </div>
        </Card>

        {/* Quick actions */}
        <Card>
          <CardHeader title="Quick actions" />
          <div className="grid grid-cols-2 gap-3 p-5">
            {QUICK_ACTIONS.map((q) => (
              <Link key={q.label} to={q.to} className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 p-4 text-center text-sm font-medium text-slate-700 transition hover:border-brand-300 hover:bg-brand-50/40">
                <span className={`rounded-lg p-2.5 ${q.tone}`}><q.icon className="size-5" aria-hidden /></span>
                {q.label}
              </Link>
            ))}
          </div>
        </Card>
      </div>

      {/* Recent visits */}
      <Card className="mt-6">
        <CardHeader
          title="Recent visits"
          action={<Link to="/patient/appointments?tab=past" className="text-sm font-medium text-brand-700 hover:underline">View all</Link>}
        />
        {loading ? (
          <div className="space-y-2 p-5">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-10" />)}</div>
        ) : data.recentVisits.length === 0 ? (
          <div className="p-5"><EmptyState title="No visits yet" message="Your past consultations will appear here." /></div>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Recent visits">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium">Doctor</th>
                  <th className="hidden px-5 py-3 font-medium md:table-cell">Reason</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentVisits.map((v) => (
                  <tr key={v.id} onClick={() => navigate(`/patient/appointments/${v.id}`)} className="cursor-pointer hover:bg-slate-50">
                    <td className="whitespace-nowrap px-5 py-3 text-slate-700">{formatDate(v.date)}</td>
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-800">{v.doctor.name}</p>
                      <p className="text-xs text-slate-500">{v.doctor.specialization}</p>
                    </td>
                    <td className="hidden max-w-xs truncate px-5 py-3 text-slate-600 md:table-cell">{v.reason}</td>
                    <td className="px-5 py-3"><StatusBadge status={v.displayStatus} /></td>
                    <td className="px-5 py-3 text-right"><ChevronRight className="inline size-4 text-slate-500" aria-hidden /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {actions.modals}
    </>
  );
}
