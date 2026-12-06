// Admin dashboard: hospital-wide numbers and three charts.
//   - appointments in the last 7 days (bar)
//   - patients by department (donut)
//   - revenue for the last 6 months (line)
// Every number is computed live by GET /api/dashboard - nothing hard-coded.
import { Link, useNavigate } from 'react-router';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  Users, Stethoscope, CalendarDays, IndianRupee, ShoppingBag, FlaskConical, AlertTriangle, Download, ChevronRight,
} from 'lucide-react';
import api from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { useAuth } from '../../context/AuthContext';
import { displayName, formatCurrency, formatDate, formatFriendlyDate, formatTime, timeAgo } from '../../utils/format';
import { greeting } from '../../utils/greeting';
import {
  Badge, Button, Card, CardHeader, EmptyState, ErrorState, PageHeader, Skeleton, StatCard, StatusBadge,
} from '../../components/ui';

// One colour per department slice (colour-blind friendly order)
const SLICE_COLORS = ['#0f766e', '#0284c7', '#f59e0b', '#7c3aed', '#e11d48', '#65a30d', '#0891b2', '#c2410c', '#64748b'];
const tooltipStyle = { borderRadius: 8, fontSize: 13 };
const rupees = (v) => (v >= 1000 ? `₹${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : `₹${v}`);

function MiniStat({ to, icon: Icon, label, value, tone }) {
  return (
    <Link to={to} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 hover:border-brand-300 hover:bg-brand-50/30">
      <Icon className={`size-5 ${tone}`} aria-hidden />
      <span className="flex-1 text-sm text-slate-600">{label}</span>
      <span className="text-lg font-semibold text-slate-900">{value}</span>
      <ChevronRight className="size-4 text-slate-500" aria-hidden />
    </Link>
  );
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, loading, error, refetch } = useFetch(() => api.get('/dashboard'), []);

  if (error) return <ErrorState message={error} onRetry={refetch} />;
  const k = data?.kpis;
  const departments = data?.charts.patientsByDepartment.filter((d) => d.patients > 0) ?? [];

  return (
    <>
      <PageHeader
        docTitle="Dashboard"
        title={`${greeting()}, ${displayName(user.name, user.role)}`}
        subtitle={`${formatDate(new Date(), 'EEEE, d MMMM yyyy')} · Hospital overview`}
        actions={<Button variant="secondary" icon={Download} onClick={() => navigate('/admin/reports')}>Export reports</Button>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {loading ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[104px]" />) : (
          <>
            <StatCard label="Total patients" value={k.totalPatients} icon={Users} tone="teal" />
            <StatCard label="Doctors" value={k.totalDoctors} icon={Stethoscope} tone="blue" hint="Active accounts" />
            <StatCard label="Today's appointments" value={k.todaysAppointments} icon={CalendarDays} tone="amber" hint={`${k.todaysCompleted} completed so far`} />
            <StatCard
              label="Total revenue" value={formatCurrency(k.revenue.total)} icon={IndianRupee} tone="green"
              hint={`Visits ${formatCurrency(k.revenue.consultations)} · Pharmacy ${formatCurrency(k.revenue.medicines)} · Lab ${formatCurrency(k.revenue.labTests)}`}
            />
          </>
        )}
      </div>

      {/* Things that need someone */}
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {loading ? Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-14" />) : (
          <>
            <MiniStat to="/admin/orders?status=PENDING" icon={ShoppingBag} label="Pending pharmacy orders" value={k.pendingOrders} tone="text-sky-600" />
            <MiniStat to="/admin/lab" icon={FlaskConical} label="Lab tests in progress" value={k.pendingLabTests} tone="text-violet-600" />
            <MiniStat to="/admin/medicines?stockStatus=low_stock" icon={AlertTriangle} label="Medicine stock alerts" value={k.stockAlerts} tone="text-amber-600" />
          </>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Appointments - last 7 days" subtitle="Booked per day, by outcome" />
          <div className="h-72 p-4">
            {loading ? <Skeleton className="h-full" /> : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.charts.appointmentsLast7Days} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} />
                  <Tooltip cursor={{ fill: '#f1f5f9' }} contentStyle={tooltipStyle} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="total" name="Total" fill="#94a3b8" radius={[4, 4, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="completed" name="Completed" fill="#0f766e" radius={[4, 4, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="cancelled" name="Cancelled" fill="#f59e0b" radius={[4, 4, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Patients by department" subtitle="Unique patients per specialization" />
          <div className="h-72 p-4">
            {loading ? <Skeleton className="h-full" /> : departments.length === 0 ? (
              <EmptyState title="No visits yet" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={departments} dataKey="patients" nameKey="department" innerRadius="55%" outerRadius="80%" paddingAngle={2}>
                    {departments.map((d, i) => <Cell key={d.department} fill={SLICE_COLORS[i % SLICE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} formatter={(v, _n, p) => [`${v} patients · ${p.payload.appointments} visits`, p.payload.department]} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="Revenue - last 6 months" subtitle="Completed visits + pharmacy orders (not cancelled) + lab tests" />
        <div className="h-72 p-4">
          {loading ? <Skeleton className="h-full" /> : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.charts.revenueTrend} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis tickLine={false} axisLine={false} fontSize={12} width={52} tickFormatter={rupees} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatCurrency(v)} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="total" name="Total" stroke="#0f766e" strokeWidth={3} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="consultations" name="Consultations" stroke="#0284c7" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="medicines" name="Pharmacy" stroke="#f59e0b" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="labTests" name="Lab" stroke="#7c3aed" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </Card>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Latest bookings" action={<Link to="/admin/appointments" className="text-sm font-medium text-brand-700 hover:underline">All appointments</Link>} />
          {loading ? <div className="p-5"><Skeleton className="h-40" /></div> : data.tables.latestAppointments.length === 0 ? (
            <div className="p-5"><EmptyState icon={CalendarDays} title="No bookings yet" /></div>
          ) : (
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Latest bookings">
              <table className="w-full text-sm">
                <thead className="border-y border-slate-100 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr><th className="px-5 py-2 font-medium">Patient</th><th className="px-5 py-2 font-medium">Doctor</th><th className="px-5 py-2 font-medium">When</th><th className="px-5 py-2 font-medium">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.tables.latestAppointments.map((a) => (
                    <tr key={a.id}>
                      <td className="px-5 py-2.5"><p className="font-medium text-slate-800">{a.patientName}</p><p className="text-xs text-slate-500">booked {timeAgo(a.bookedAt)}</p></td>
                      <td className="px-5 py-2.5"><p className="text-slate-700">{a.doctorName}</p><p className="text-xs text-slate-500">{a.specialization}</p></td>
                      <td className="whitespace-nowrap px-5 py-2.5 text-slate-700">{formatFriendlyDate(a.date)}, {formatTime(a.slotTime)}</td>
                      <td className="px-5 py-2.5"><StatusBadge status={a.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="New patients" action={<Link to="/admin/patients" className="text-sm font-medium text-brand-700 hover:underline">All</Link>} />
            {loading ? <div className="p-5"><Skeleton className="h-24" /></div> : (
              <ul className="divide-y divide-slate-100">
                {data.tables.recentRegistrations.map((r) => (
                  <li key={r.userId}>
                    <Link to={`/admin/patients/${r.patientId}`} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm hover:bg-slate-50">
                      <span className="min-w-0"><span className="block truncate font-medium text-slate-800">{r.name}</span><span className="block truncate text-xs text-slate-500">{r.email}</span></span>
                      <span className="shrink-0 text-xs text-slate-500">{timeAgo(r.registeredAt)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <CardHeader title="Stock alerts" action={<Link to="/admin/medicines" className="text-sm font-medium text-brand-700 hover:underline">Inventory</Link>} />
            {loading ? <div className="p-5"><Skeleton className="h-24" /></div> : data.tables.lowStockMedicines.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">All medicines are in stock.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {data.tables.lowStockMedicines.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                    <span className="truncate text-slate-800">{m.name}</span>
                    <Badge tone={m.alert === 'LOW_STOCK' ? 'amber' : 'red'}>{m.alert === 'EXPIRED' ? 'Expired' : `${m.stock} left`}</Badge>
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
