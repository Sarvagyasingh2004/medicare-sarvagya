// First version of each role's dashboard: greeting + 4 KPI cards from
// GET /api/dashboard. Each role gets its full dashboard (tables, charts,
// quick actions) in the following steps.
import {
  CalendarDays, ClipboardList, FlaskConical, Wallet, Users, Stethoscope, IndianRupee,
  Clock, Package, AlertTriangle, PackageX, ShoppingBag,
} from 'lucide-react';
import api from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { useAuth } from '../../context/AuthContext';
import { displayName, formatCurrency } from '../../utils/format';
import { ErrorState, PageHeader, Skeleton, StatCard } from '../../components/ui';

const KPI_CARDS = {
  PATIENT: [
    { key: 'upcomingAppointments', label: 'Upcoming appointments', icon: CalendarDays, tone: 'teal' },
    { key: 'activePrescriptions', label: 'Active prescriptions', icon: ClipboardList, tone: 'blue' },
    { key: 'labReportsReady', label: 'Lab reports ready', icon: FlaskConical, tone: 'purple' },
    { key: 'medicineSpendThisMonth', label: 'Medicine spend this month', icon: Wallet, tone: 'amber', money: true },
  ],
  DOCTOR: [
    { key: 'todayAppointments', label: "Today's appointments", icon: CalendarDays, tone: 'teal' },
    { key: 'waitingToday', label: 'Waiting now', icon: Clock, tone: 'amber' },
    { key: 'upcoming7Days', label: 'Next 7 days', icon: ClipboardList, tone: 'blue' },
    { key: 'totalPatients', label: 'Patients treated', icon: Users, tone: 'green' },
  ],
  PHARMACIST: [
    { key: 'totalMedicines', label: 'Medicines in catalogue', icon: Package, tone: 'teal' },
    { key: 'lowStock', label: 'Low stock', icon: AlertTriangle, tone: 'amber' },
    { key: 'outOfStock', label: 'Out of stock', icon: PackageX, tone: 'red' },
    { key: 'pendingOrders', label: 'Pending orders', icon: ShoppingBag, tone: 'blue' },
  ],
  ADMIN: [
    { key: 'totalPatients', label: 'Total patients', icon: Users, tone: 'teal' },
    { key: 'totalDoctors', label: 'Doctors', icon: Stethoscope, tone: 'blue' },
    { key: 'todaysAppointments', label: "Today's appointments", icon: CalendarDays, tone: 'purple' },
    { key: 'revenue', label: 'Revenue', icon: IndianRupee, tone: 'green', money: true, pick: (k) => k.revenue.total },
  ],
};

export function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function RoleDashboard() {
  const { user } = useAuth();
  const { data, loading, error, refetch } = useFetch(() => api.get('/dashboard'), []);
  const cards = KPI_CARDS[user.role];

  return (
    <>
      <PageHeader title={`${greeting()}, ${displayName(user.name, user.role)}`}
        subtitle="Here's what's happening today." />

      {error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((c) =>
            loading || !data ? (
              <Skeleton key={c.key} className="h-[104px]" />
            ) : (
              <StatCard
                key={c.key}
                label={c.label}
                icon={c.icon}
                tone={c.tone}
                value={(() => {
                  const v = c.pick ? c.pick(data.kpis) : data.kpis[c.key];
                  return c.money ? formatCurrency(v) : v;
                })()}
              />
            )
          )}
        </div>
      )}
    </>
  );
}
