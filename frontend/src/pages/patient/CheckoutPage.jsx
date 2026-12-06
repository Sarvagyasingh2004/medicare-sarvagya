// Checkout. Two ways in:
//   /patient/pharmacy/checkout                     -> the cart
//   /patient/pharmacy/checkout?prescriptionId=1    -> all orderable medicines of a prescription
//
// The backend re-checks everything (R4 stock, R8 expiry) and lists every
// problem at once; we show each problem on its line and offer a one-click fix
// ("Use 8" when only 8 are left, "Remove" when out of stock).
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import toast from 'react-hot-toast';
import { ArrowLeft, ShoppingCart, Trash2, AlertTriangle, PackageX } from 'lucide-react';
import api, { getErrorMessage, unwrap } from '../../api/client';
import { useCart } from '../../context/CartContext';
import { formatCurrency, humanize } from '../../utils/format';
import QuantityStepper from '../../components/ui/QuantityStepper';
import { Alert, Button, Card, CardHeader, EmptyState, ErrorState, PageLoader } from '../../components/ui';

export default function CheckoutPage() {
  const [params] = useSearchParams();
  const prescriptionId = params.get('prescriptionId');
  const navigate = useNavigate();
  const cart = useCart();

  // Prescription mode keeps its own list (doesn't touch the cart)
  const [rxItems, setRxItems] = useState([]);
  const [rxInfo, setRxInfo] = useState(null);
  const [rxLoading, setRxLoading] = useState(Boolean(prescriptionId));
  const [rxError, setRxError] = useState('');
  const [problems, setProblems] = useState({}); // medicineId -> { message, available }
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    if (!prescriptionId) return;
    (async () => {
      try {
        const rx = unwrap(await api.get(`/prescriptions/${prescriptionId}`));
        setRxInfo(rx);
        // Order what's available, capped to stock
        setRxItems(rx.medicines.filter((m) => m.canOrder).map((m) => ({
          medicineId: m.medicineId, name: m.name, category: m.category, price: m.unitPrice,
          stock: m.stock, quantity: Math.min(m.quantity, m.stock), prescribed: m.quantity,
        })));
      } catch (err) {
        setRxError(getErrorMessage(err));
      } finally {
        setRxLoading(false);
      }
    })();
  }, [prescriptionId]);

  const items = prescriptionId ? rxItems : cart.items;
  const total = useMemo(() => items.reduce((s, i) => s + i.price * i.quantity, 0), [items]);

  const setQty = (id, q) => {
    setProblems((p) => ({ ...p, [id]: undefined }));
    if (prescriptionId) setRxItems((l) => l.map((i) => (i.medicineId === id ? { ...i, quantity: q } : i)));
    else cart.setQuantity(id, q);
  };
  const removeItem = (id) => {
    setProblems((p) => ({ ...p, [id]: undefined }));
    if (prescriptionId) setRxItems((l) => l.filter((i) => i.medicineId !== id));
    else cart.remove(id);
  };

  const placeOrder = async () => {
    setPlacing(true);
    setProblems({});
    try {
      const res = await api.post('/orders', {
        items: items.map(({ medicineId, quantity }) => ({ medicineId, quantity })),
        ...(prescriptionId && { prescriptionId: Number(prescriptionId) }),
      });
      const order = unwrap(res);
      if (!prescriptionId) cart.clear();
      toast.success(res.data.message, { id: 'checkout' });
      navigate(`/patient/orders/${order.id}`, { replace: true });
    } catch (err) {
      const list = err.response?.data?.errors;
      if (Array.isArray(list) && list.some((e) => e.medicineId)) {
        // Show each stock problem next to its medicine
        setProblems(Object.fromEntries(list.map((e) => [e.medicineId, e])));
        toast.error('Some items need your attention', { id: 'checkout' });
      } else {
        toast.error(getErrorMessage(err), { id: 'checkout' });
      }
    } finally {
      setPlacing(false);
    }
  };

  if (rxLoading) return <PageLoader />;
  if (rxError) return <ErrorState message={rxError} />;

  const unavailable = rxInfo?.medicines.filter((m) => !m.canOrder) ?? [];
  const capped = rxItems.filter((i) => i.quantity < i.prescribed);

  return (
    <div className="mx-auto max-w-4xl">
      <Link to={prescriptionId ? `/patient/prescriptions/${prescriptionId}` : '/patient/pharmacy'} className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" /> {prescriptionId ? 'Back to prescription' : 'Continue shopping'}
      </Link>
      <h1 className="mb-5 text-2xl font-semibold tracking-tight text-slate-900">
        {prescriptionId ? `Order medicines from Rx #${prescriptionId}` : 'Your cart'}
      </h1>

      {unavailable.length > 0 && (
        <Alert type="warning" title="Some prescribed medicines can't be ordered right now" className="mb-4">
          <ul className="mt-1 list-inside list-disc">
            {unavailable.map((m) => <li key={m.id}>{m.name}: {humanize(m.availability)}</li>)}
          </ul>
        </Alert>
      )}
      {capped.length > 0 && (
        <Alert type="info" className="mb-4">
          Limited stock: {capped.map((i) => `${i.name} (only ${i.stock} of ${i.prescribed})`).join(', ')}. We've added what's available.
        </Alert>
      )}

      {items.length === 0 ? (
        <EmptyState
          icon={ShoppingCart}
          title={prescriptionId ? 'Nothing to order from this prescription' : 'Your cart is empty'}
          message={prescriptionId ? 'All medicines are currently unavailable.' : 'Add medicines from the pharmacy.'}
          action={<Button onClick={() => navigate('/patient/pharmacy')}>Browse pharmacy</Button>}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
          <Card>
            <CardHeader title={`${items.length} item${items.length > 1 ? 's' : ''}`} />
            <ul className="divide-y divide-slate-100">
              {items.map((i) => {
                const prob = problems[i.medicineId];
                return (
                  <li key={i.medicineId} className={`px-5 py-4 ${prob ? 'bg-rose-50/50' : ''}`}>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-slate-900">{i.name}</p>
                        <p className="text-xs text-slate-500">{i.category} · {formatCurrency(i.price)} each</p>
                      </div>
                      <QuantityStepper value={i.quantity} max={500} onChange={(q) => setQty(i.medicineId, q)} size="sm" />
                      <p className="w-24 text-right font-semibold text-slate-800">{formatCurrency(i.price * i.quantity)}</p>
                      <button onClick={() => removeItem(i.medicineId)} className="self-end rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 sm:self-auto" aria-label={`Remove ${i.name}`}>
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                    {prob && (
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-rose-700">
                        {prob.available > 0 ? <AlertTriangle className="size-4" /> : <PackageX className="size-4" />}
                        <span className="font-medium">{prob.message}</span>
                        {prob.available > 0 ? (
                          <Button size="sm" variant="secondary" onClick={() => setQty(i.medicineId, prob.available)}>Use {prob.available}</Button>
                        ) : (
                          <Button size="sm" variant="secondary" onClick={() => removeItem(i.medicineId)}>Remove</Button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card className="h-fit lg:sticky lg:top-6">
            <CardHeader title="Order summary" />
            <div className="space-y-3 p-5 text-sm">
              <div className="flex justify-between"><span className="text-slate-500">Items</span><span>{items.reduce((n, i) => n + i.quantity, 0)}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Delivery</span><span className="text-emerald-700">Free pickup at pharmacy</span></div>
              <div className="flex justify-between border-t border-slate-100 pt-3 text-base font-semibold"><span>Total</span><span>{formatCurrency(total)}</span></div>
              <Button size="lg" className="w-full" loading={placing} onClick={placeOrder}>Place order</Button>
              <p className="text-center text-xs text-slate-500">Pay at the pharmacy counter. Stock is reserved as soon as you order.</p>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
