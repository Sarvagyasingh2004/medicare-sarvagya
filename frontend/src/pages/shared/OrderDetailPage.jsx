// One pharmacy order. Patient: cancel while pending.
// Pharmacist/Admin: mark delivered or cancel (stock goes back on cancel).
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import toast from 'react-hot-toast';
import { ArrowLeft, CheckCircle2, Clock, PackageCheck, XCircle, MapPin, Phone } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatDate, timeAgo } from '../../utils/format';
import { Button, Card, CardHeader, ConfirmDialog, ErrorState, PageLoader, StatusBadge } from '../../components/ui';

const BACK = { PATIENT: '/patient/orders', PHARMACIST: '/pharmacy/orders', ADMIN: '/admin/orders' };

function Timeline({ order }) {
  const steps = [
    { label: 'Order placed', done: true, icon: Clock, at: order.createdAt },
    order.status === 'CANCELLED'
      ? { label: 'Cancelled', done: true, icon: XCircle, at: order.updatedAt, tone: 'text-rose-600' }
      : { label: 'Delivered', done: order.status === 'DELIVERED', icon: PackageCheck, at: order.status === 'DELIVERED' ? order.updatedAt : null },
  ];
  return (
    <ol className="space-y-4">
      {steps.map((s) => (
        <li key={s.label} className="flex items-start gap-3">
          <s.icon className={`mt-0.5 size-5 ${s.done ? s.tone ?? 'text-emerald-600' : 'text-slate-300'}`} aria-hidden />
          <div>
            <p className={`text-sm font-medium ${s.done ? 'text-slate-800' : 'text-slate-500'}`}>{s.label}</p>
            {s.at && <p className="text-xs text-slate-500">{formatDate(s.at.slice(0, 10))} · {timeAgo(s.at)}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function OrderDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: o, loading, error, refetch } = useFetch(() => api.get(`/orders/${id}`), [id]);
  const [confirm, setConfirm] = useState(null); // 'DELIVERED' | 'CANCELLED'
  const [busy, setBusy] = useState(false);
  const isStaff = user.role === 'PHARMACIST' || user.role === 'ADMIN';

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const act = async () => {
    setBusy(true);
    try {
      const res = isStaff
        ? await api.patch(`/orders/${o.id}/status`, { status: confirm })
        : await api.patch(`/orders/${o.id}/cancel`);
      toast.success(res.data.message);
      setConfirm(null);
      refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl">
      <Link to={BACK[user.role]} className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" /> All orders
      </Link>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Order #{o.id}</h1>
          <p className="text-sm text-slate-500">
            Placed {timeAgo(o.createdAt)}
            {o.prescriptionId && <> · from <Link className="text-brand-700 hover:underline" to={`${BACK[user.role].replace('orders', 'prescriptions')}/${o.prescriptionId}`}>Rx #{o.prescriptionId}</Link></>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={o.status} />
          {o.canCancel && isStaff && <Button icon={CheckCircle2} onClick={() => setConfirm('DELIVERED')}>Mark delivered</Button>}
          {o.canCancel && <Button variant="secondary" className="text-rose-600" onClick={() => setConfirm('CANCELLED')}>Cancel order</Button>}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
        <Card>
          <CardHeader title="Items" />
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Order items">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr><th className="px-5 py-3 font-medium">Medicine</th><th className="px-5 py-3 font-medium">Qty</th><th className="px-5 py-3 text-right font-medium">Price</th><th className="px-5 py-3 text-right font-medium">Total</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {o.items.map((i) => (
                  <tr key={i.medicineId}>
                    <td className="px-5 py-3"><p className="font-medium text-slate-800">{i.name}</p><p className="text-xs text-slate-500">{i.category}</p></td>
                    <td className="px-5 py-3">{i.quantity}</td>
                    <td className="px-5 py-3 text-right">{formatCurrency(i.unitPrice)}</td>
                    <td className="px-5 py-3 text-right font-medium">{formatCurrency(i.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200"><td colSpan={3} className="px-5 py-3 text-right font-semibold">Total</td><td className="px-5 py-3 text-right text-base font-semibold">{formatCurrency(o.totalAmount)}</td></tr>
              </tfoot>
            </table>
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="p-5"><p className="mb-4 text-sm font-semibold text-slate-800">Status</p><Timeline order={o} /></Card>
          {isStaff && (
            <Card className="space-y-2 p-5 text-sm">
              <p className="font-semibold text-slate-800">{o.patient.name}</p>
              <p className="flex items-center gap-2 text-slate-600"><Phone className="size-4 text-slate-500" /> {o.patient.phone}</p>
              {o.patient.address && <p className="flex items-start gap-2 text-slate-600"><MapPin className="mt-0.5 size-4 text-slate-500" /> {o.patient.address}</p>}
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirm)}
        danger={confirm === 'CANCELLED'}
        loading={busy}
        title={confirm === 'DELIVERED' ? 'Mark this order as delivered?' : 'Cancel this order?'}
        message={confirm === 'DELIVERED'
          ? `Confirm that ${o.patient.name} has collected the medicines.`
          : 'The medicines go back into stock. This cannot be undone.'}
        confirmLabel={confirm === 'DELIVERED' ? 'Yes, delivered' : 'Yes, cancel order'}
        onConfirm={act}
        onClose={() => setConfirm(null)}
      />
    </div>
  );
}
