// Pharmacist dashboard: stock KPIs, alerts that need action, last-7-days
// sales and the orders waiting to be handed over. Data: GET /api/dashboard.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import toast from 'react-hot-toast';
import {
  Pill, AlertTriangle, PackageX, ShoppingBag, IndianRupee, PackagePlus, CheckCircle2, ChevronRight,
} from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { useAuth } from '../../context/AuthContext';
import { displayName, formatCurrency, formatDate, timeAgo } from '../../utils/format';
import { greeting } from '../../utils/greeting';
import RestockModal from '../../components/medicines/RestockModal';
import {
  Badge, Button, Card, CardHeader, EmptyState, ErrorState, PageHeader, Skeleton, StatCard, StatusBadge,
} from '../../components/ui';

const ALERT_LABEL = {
  OUT_OF_STOCK: { label: 'Out of stock', tone: 'red' },
  EXPIRED: { label: 'Expired', tone: 'red' },
  LOW_STOCK: { label: 'Low stock', tone: 'amber' },
  EXPIRING_SOON: { label: 'Expiring soon', tone: 'amber' },
};

function SalesTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm">
      <p className="font-medium text-slate-800">{formatDate(d.date, 'EEE, d MMM')}</p>
      <p className="text-slate-600">{formatCurrency(d.amount)} · {d.orders} order{d.orders === 1 ? '' : 's'}</p>
    </div>
  );
}

export default function PharmacistDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, loading, error, refetch } = useFetch(() => api.get('/dashboard'), []);
  const [restockFor, setRestockFor] = useState(null);
  const [delivering, setDelivering] = useState(null);

  if (error) return <ErrorState message={error} onRetry={refetch} />;
  const k = data?.kpis;

  const deliver = async (order) => {
    setDelivering(order.id);
    try {
      const res = await api.patch(`/orders/${order.id}/status`, { status: 'DELIVERED' });
      toast.success(res.data.message);
      refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDelivering(null);
    }
  };

  // Restock needs the medicine's current stock - the alert row has it
  const openRestock = async (alert) => {
    try {
      const res = await api.get(`/medicines/${alert.id}`);
      setRestockFor(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <>
      <PageHeader
        docTitle="Dashboard"
        title={`${greeting()}, ${displayName(user.name, user.role)}`}
        subtitle={`${formatDate(new Date(), 'EEEE, d MMMM yyyy')} · Hospital pharmacy`}
        actions={<Button icon={ShoppingBag} onClick={() => navigate('/pharmacy/orders')}>Orders to fulfil</Button>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {loading ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[104px]" />) : (
          <>
            <StatCard label="Pending orders" value={k.pendingOrders} icon={ShoppingBag} tone="amber" hint={`${k.deliveredToday} delivered today`} />
            <StatCard label="Sales this month" value={formatCurrency(k.salesThisMonth)} icon={IndianRupee} tone="green" hint="Delivered + pending orders" />
            <StatCard label="Low / out of stock" value={`${k.lowStock} / ${k.outOfStock}`} icon={PackageX} tone="red" hint="Below 10 units / none left" />
            <StatCard label="Medicines in catalogue" value={k.totalMedicines} icon={Pill} tone="teal" hint={`${k.expired} expired · ${k.expiringSoon} expiring in 30 days`} />
          </>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Sales chart */}
        <Card className="lg:col-span-2">
          <CardHeader title="Sales - last 7 days" subtitle="Value of orders placed each day (cancelled orders excluded)" />
          <div className="h-64 p-4">
            {loading ? <Skeleton className="h-full" /> : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.charts.salesLast7Days} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis tickLine={false} axisLine={false} fontSize={12} width={48} tickFormatter={(v) => `₹${v}`} />
                  <Tooltip cursor={{ fill: '#f1f5f9' }} content={<SalesTooltip />} />
                  <Bar dataKey="amount" name="Sales" fill="#0f766e" radius={[4, 4, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        {/* Stock alerts */}
        <Card>
          <CardHeader
            title="Needs attention"
            subtitle="Stock and expiry alerts"
            action={<Link to="/pharmacy/alerts" className="text-sm font-medium text-brand-700 hover:underline">All alerts</Link>}
          />
          {loading ? <div className="p-5"><Skeleton className="h-48" /></div> : data.stockAlerts.length === 0 ? (
            <div className="p-5"><EmptyState icon={CheckCircle2} title="All good" message="No low-stock or expired medicines." /></div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.stockAlerts.slice(0, 6).map((a) => (
                <li key={`${a.id}-${a.alert}`} className="flex items-center gap-3 px-5 py-3">
                  <AlertTriangle className={`size-4 shrink-0 ${ALERT_LABEL[a.alert]?.tone === 'red' ? 'text-rose-500' : 'text-amber-500'}`} aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800">{a.name}</p>
                    <p className="text-xs text-slate-500">
                      {a.alert === 'EXPIRED' || a.alert === 'EXPIRING_SOON' ? `Expiry ${formatDate(a.expiryDate)}` : `${a.stock} in stock`}
                    </p>
                  </div>
                  <Badge tone={ALERT_LABEL[a.alert]?.tone ?? 'gray'}>{ALERT_LABEL[a.alert]?.label ?? a.alert}</Badge>
                  {(a.alert === 'OUT_OF_STOCK' || a.alert === 'LOW_STOCK') && (
                    <Button size="sm" variant="ghost" icon={PackagePlus} onClick={() => openRestock(a)} aria-label={`Restock ${a.name}`} />
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Pending orders */}
      <Card className="mt-6">
        <CardHeader
          title="Orders waiting for pickup"
          subtitle="Hand over the medicines, then mark the order delivered"
          action={<Link to="/pharmacy/orders?status=PENDING" className="text-sm font-medium text-brand-700 hover:underline">All pending</Link>}
        />
        {loading ? <div className="p-5"><Skeleton className="h-32" /></div> : data.pendingOrders.length === 0 ? (
          <div className="p-5"><EmptyState icon={ShoppingBag} title="No pending orders" message="New patient orders will show up here." /></div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.pendingOrders.map((o) => (
              <li key={o.id} className="flex flex-col gap-3 px-5 py-3 sm:flex-row sm:items-center">
                <Link to={`/pharmacy/orders/${o.id}`} className="flex min-w-0 flex-1 items-center gap-3 hover:opacity-80">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-800">
                      Order #{o.id} <span className="font-normal text-slate-500">· {o.patient.name}</span>
                      {o.prescriptionId && <span className="font-normal text-slate-400"> · Rx #{o.prescriptionId}</span>}
                    </p>
                    <p className="truncate text-xs text-slate-500">{o.summary} · {timeAgo(o.createdAt)}</p>
                  </div>
                  <ChevronRight className="hidden size-4 text-slate-400 sm:block" aria-hidden />
                </Link>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold text-slate-800">{formatCurrency(o.totalAmount)}</span>
                  <StatusBadge status={o.status} />
                  <Button size="sm" icon={CheckCircle2} loading={delivering === o.id} onClick={() => deliver(o)}>Delivered</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <RestockModal medicine={restockFor} onClose={() => setRestockFor(null)} onSaved={refetch} />
    </>
  );
}

