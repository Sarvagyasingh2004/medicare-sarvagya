// Doctor dashboard: today's numbers, next patient, today's queue preview,
// last-7-days chart, rating and recent prescriptions. Data: GET /api/dashboard.
import { Link, useNavigate } from 'react-router';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarDays, Clock, ClipboardList, Users, ShieldAlert, ChevronRight, Star } from 'lucide-react';
import api from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { useAuth } from '../../context/AuthContext';
import { displayName, formatDate, formatTime, humanize } from '../../utils/format';
import { greeting } from '../../utils/greeting';
import {
  Avatar, Button, Card, CardHeader, EmptyState, ErrorState, PageHeader, Skeleton, StarRating, StatCard, StatusBadge,
} from '../../components/ui';

export default function DoctorDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, loading, error, refetch } = useFetch(() => api.get('/dashboard'), []);
  const queue = useFetch(() => api.get('/appointments/queue'), []);

  if (error) return <ErrorState message={error} onRetry={refetch} />;
  const k = data?.kpis;
  const next = data?.today.nextPatient;

  return (
    <>
      <PageHeader
        docTitle="Dashboard"
        title={`${greeting()}, ${displayName(user.name, user.role)}`}
        subtitle={`${formatDate(new Date(), 'EEEE, d MMMM yyyy')}`}
        actions={<Button icon={CalendarDays} onClick={() => navigate('/doctor/queue')}>Open today's queue</Button>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {loading ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[104px]" />) : (
          <>
            <StatCard label="Today's appointments" value={k.todayAppointments} icon={CalendarDays} tone="teal" />
            <StatCard label="Waiting now" value={k.waitingToday} icon={Clock} tone="amber" />
            <StatCard label="Prescriptions this month" value={k.prescriptionsThisMonth} icon={ClipboardList} tone="blue" />
            <StatCard label="Patients treated" value={k.totalPatients} icon={Users} tone="green" hint={`${k.upcoming7Days} booked in the next 7 days`} />
          </>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Next patient */}
        <Card>
          <CardHeader title="Next patient" />
          <div className="p-5">
            {loading ? <Skeleton className="h-32" /> : !next ? (
              <EmptyState title="No one waiting" message="All of today's patients have been seen." />
            ) : (
              <div>
                <div className="flex items-center gap-3">
                  <Avatar name={next.patient.name} size="lg" />
                  <div>
                    <p className="font-semibold text-slate-900">{next.patient.name}</p>
                    <p className="text-sm text-slate-500">
                      {[next.patient.age && `${next.patient.age} yrs`, next.patient.gender && humanize(next.patient.gender)].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-sm"><span className="font-medium text-slate-700">{formatTime(next.slotTime)}</span> · <span className="text-slate-600">{next.reason}</span></p>
                {next.patient.allergies && (
                  <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-rose-700">
                    <ShieldAlert className="size-4" /> Allergic to {next.patient.allergies}
                  </p>
                )}
                <Button className="mt-4 w-full" onClick={() => navigate('/doctor/queue')}>Go to queue</Button>
              </div>
            )}
          </div>
        </Card>

        {/* 7-day chart */}
        <Card className="lg:col-span-2">
          <CardHeader title="Last 7 days" subtitle="Completed visits and no-shows" />
          <div className="h-64 p-4">
            {loading ? <Skeleton className="h-full" /> : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.charts.last7Days} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} />
                  <Tooltip cursor={{ fill: '#f1f5f9' }} contentStyle={{ borderRadius: 8, fontSize: 13 }} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="completed" name="Completed" fill="#0f766e" radius={[4, 4, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="noShow" name="No-show" fill="#f59e0b" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Today's queue preview */}
        <Card className="lg:col-span-2">
          <CardHeader title="Today's queue" action={<Link to="/doctor/queue" className="text-sm font-medium text-brand-700 hover:underline">Open queue</Link>} />
          {queue.loading ? <div className="p-5"><Skeleton className="h-40" /></div> : queue.error ? (
            <div className="p-5"><ErrorState message={queue.error} onRetry={queue.refetch} /></div>
          ) : queue.data.queue.length === 0 ? (
            <div className="p-5"><EmptyState icon={CalendarDays} title="No appointments today" /></div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {queue.data.queue.slice(0, 6).map((q) => (
                <li key={q.appointmentId} className="flex items-center gap-4 px-5 py-3">
                  <span className="w-16 text-sm font-medium text-slate-700">{formatTime(q.slotTime)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800">{q.patient.name}</p>
                    <p className="truncate text-xs text-slate-500">{q.reason}</p>
                  </div>
                  <StatusBadge status={q.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Rating + recent prescriptions */}
        <div className="space-y-6">
          <Card className="p-5">
            <p className="text-sm text-slate-500">Your rating</p>
            {loading ? <Skeleton className="mt-2 h-8" /> : (
              <div className="mt-1 flex items-center gap-3">
                <span className="text-3xl font-semibold text-slate-900">{k.rating.toFixed(1)}</span>
                <div>
                  <StarRating value={k.rating} />
                  <p className="text-xs text-slate-500"><Star className="inline size-3" /> {k.reviewCount} reviews</p>
                </div>
              </div>
            )}
          </Card>
          <Card>
            <CardHeader title="Recent prescriptions" action={<Link to="/doctor/prescriptions" className="text-sm font-medium text-brand-700 hover:underline">All</Link>} />
            {loading ? <div className="p-5"><Skeleton className="h-24" /></div> : data.recentPrescriptions.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">No prescriptions yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {data.recentPrescriptions.map((rx) => (
                  <li key={rx.id}>
                    <Link to={`/doctor/prescriptions/${rx.id}`} className="flex items-center gap-3 px-5 py-3 text-sm hover:bg-slate-50">
                      <span className="min-w-0 flex-1">
                        <span className="font-medium text-slate-800">{rx.patient.name}</span>
                        <span className="block truncate text-xs text-slate-500">{rx.medicineNames}</span>
                      </span>
                      <ChevronRight className="size-4 text-slate-400" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
