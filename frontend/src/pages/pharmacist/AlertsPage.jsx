// Stock alerts in four groups, each with the action that fixes it:
//   out of stock / low stock  -> Restock
//   expired / expiring soon   -> Edit (new batch's expiry date) or Delete
// R8: expired medicines are already blocked from orders by the backend;
// this page makes sure the pharmacist sees them.
import { useState } from 'react';
import { Link } from 'react-router';
import toast from 'react-hot-toast';
import { PackageX, TrendingDown, CalendarX2, CalendarClock, PackagePlus, Pencil, Trash2, CheckCircle2 } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { formatCurrency, formatDate } from '../../utils/format';
import MedicineFormModal from '../../components/medicines/MedicineFormModal';
import RestockModal from '../../components/medicines/RestockModal';
import {
  Button, Card, CardHeader, ConfirmDialog, EmptyState, ErrorState, PageHeader, Skeleton, StatCard,
} from '../../components/ui';

const GROUPS = [
  { key: 'outOfStock', title: 'Out of stock', hint: 'Patients cannot order these', icon: PackageX, tone: 'red', filter: 'out_of_stock', fix: 'restock' },
  { key: 'lowStock', title: 'Low stock', hint: 'Fewer than 10 units left', icon: TrendingDown, tone: 'amber', filter: 'low_stock', fix: 'restock' },
  { key: 'expired', title: 'Expired', hint: 'Blocked from sale - remove or replace the batch', icon: CalendarX2, tone: 'red', filter: 'expired', fix: 'expiry' },
  { key: 'expiringSoon', title: 'Expiring in 30 days', hint: 'Sell first or plan a return', icon: CalendarClock, tone: 'purple', filter: 'expiring_soon', fix: 'expiry' },
];

export default function AlertsPage() {
  const { data, loading, error, refetch } = useFetch(() => api.get('/medicines/alerts'), []);
  const [restockFor, setRestockFor] = useState(null);
  const [editFor, setEditFor] = useState(null);
  const [deleteFor, setDeleteFor] = useState(null);
  const [busy, setBusy] = useState(false);

  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const remove = async () => {
    setBusy(true);
    try {
      await api.delete(`/medicines/${deleteFor.id}`);
      toast.success(`${deleteFor.name} deleted. You can restore it from "Show deleted medicines".`);
      setDeleteFor(null);
      refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const total = data ? Object.values(data.counts).reduce((a, b) => a + b, 0) : 0;

  return (
    <>
      <PageHeader title="Stock alerts" subtitle="Everything in the pharmacy that needs action, worst first." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {loading ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[104px]" />)
          : GROUPS.map((g) => <StatCard key={g.key} label={g.title} value={data.counts[g.key]} icon={g.icon} tone={g.tone} hint={g.hint} />)}
      </div>

      {loading ? <Skeleton className="mt-6 h-64" /> : total === 0 ? (
        <div className="mt-6"><EmptyState icon={CheckCircle2} title="No alerts" message="Every medicine is in stock and within its expiry date." /></div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {GROUPS.filter((g) => data[g.key].length > 0).map((g) => (
            <Card key={g.key}>
              <CardHeader
                title={`${g.title} (${data[g.key].length})`}
                subtitle={g.hint}
                action={<Link to={`/pharmacy/medicines?stockStatus=${g.filter}`} className="text-sm font-medium text-brand-700 hover:underline">Open in inventory</Link>}
              />
              <ul className="divide-y divide-slate-100">
                {data[g.key].map((m) => (
                  <li key={m.id} className="flex items-center gap-3 px-5 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-800">{m.name}</p>
                      <p className="text-xs text-slate-500">
                        {m.category} · {formatCurrency(m.price)} · <span className={m.stock === 0 ? 'font-medium text-rose-600' : ''}>{m.stock} in stock</span>
                        {' · '}
                        <span className={m.isExpired ? 'font-medium text-rose-600' : m.isExpiringSoon ? 'font-medium text-amber-700' : ''}>exp {formatDate(m.expiryDate)}</span>
                      </p>
                    </div>
                    {g.fix === 'restock' ? (
                      <Button size="sm" variant="soft" icon={PackagePlus} onClick={() => setRestockFor(m)}>Restock</Button>
                    ) : (
                      <div className="flex gap-1">
                        <Button size="sm" variant="soft" icon={Pencil} onClick={() => setEditFor(m)}>New batch</Button>
                        <Button size="sm" variant="ghost" icon={Trash2} className="text-rose-600 hover:bg-rose-50" onClick={() => setDeleteFor(m)} aria-label={`Delete ${m.name}`} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}

      <RestockModal medicine={restockFor} onClose={() => setRestockFor(null)} onSaved={refetch} />
      <MedicineFormModal open={Boolean(editFor)} medicine={editFor} onClose={() => setEditFor(null)} onSaved={refetch} />
      <ConfirmDialog
        open={Boolean(deleteFor)}
        title={`Delete ${deleteFor?.name}?`}
        message="It will be removed from the pharmacy. Past prescriptions and orders keep it, and you can restore it from the inventory."
        confirmLabel="Delete medicine"
        danger
        loading={busy}
        onConfirm={remove}
        onClose={() => setDeleteFor(null)}
      />
    </>
  );
}
