// Medicine store: search, category chips, add to cart. Out-of-stock and
// expired medicines can't be added (and the backend blocks them anyway).
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import toast from 'react-hot-toast';
import { PackageSearch, ShoppingCart, Package, ClipboardList } from 'lucide-react';
import api from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { useCart } from '../../context/CartContext';
import { formatCurrency } from '../../utils/format';
import QuantityStepper from '../../components/ui/QuantityStepper';
import {
  Badge, Button, Card, EmptyState, ErrorState, PageHeader, Pagination, SearchInput, Skeleton,
} from '../../components/ui';

function StockBadge({ m }) {
  if (m.isExpired) return <Badge tone="red">Expired</Badge>;
  if (m.isOutOfStock) return <Badge tone="red">Out of stock</Badge>;
  if (m.isLowStock) return <Badge tone="amber">Only {m.stock} left</Badge>;
  return <Badge tone="green">In stock</Badge>;
}

function MedicineCard({ m }) {
  const { items, add } = useCart();
  const [qty, setQty] = useState(1);
  const inCart = items.find((i) => i.medicineId === m.id);

  const onAdd = () => {
    add(m, qty);
    toast.success(`${m.name} added to cart`);
    setQty(1);
  };

  return (
    <Card className="flex flex-col p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex size-10 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
          <Package className="size-5" aria-hidden />
        </div>
        <StockBadge m={m} />
      </div>
      <p className="mt-3 font-semibold text-slate-900">{m.name}</p>
      <p className="text-xs text-slate-500">{m.category}</p>
      <p className="mt-1 line-clamp-2 flex-1 text-sm text-slate-600">{m.description}</p>
      <p className="mt-3 text-lg font-semibold text-slate-900">
        {formatCurrency(m.price)} <span className="text-xs font-normal text-slate-500">/ {['Tablet', 'Capsule'].includes(m.category) ? 'unit' : 'pack'}</span>
      </p>
      {m.canOrder ? (
        <div className="mt-3 flex items-center gap-2">
          <QuantityStepper size="sm" value={qty} max={Math.max(1, m.stock - (inCart?.quantity ?? 0))} onChange={setQty} />
          <Button size="sm" className="flex-1" icon={ShoppingCart} onClick={onAdd} disabled={inCart && inCart.quantity >= m.stock}>
            {inCart ? `Add (${inCart.quantity} in cart)` : 'Add'}
          </Button>
        </div>
      ) : (
        <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-center text-xs text-slate-500">
          {m.isExpired ? 'Expired stock cannot be sold' : 'Currently unavailable'}
        </p>
      )}
    </Card>
  );
}

export default function PharmacyPage() {
  const navigate = useNavigate();
  const { count, total } = useCart();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);

  const { data, meta, loading, error, refetch } = useFetch(
    () => api.get('/medicines', { params: { search: search || undefined, category: category || undefined, page, limit: 12 } }),
    [search, category, page]
  );
  const cats = useFetch(() => api.get('/medicines/categories'), []);

  return (
    <>
      <PageHeader
        title="Pharmacy"
        subtitle="Order medicines from the hospital pharmacy."
        actions={
          <>
            <Link to="/patient/orders" className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50">
              My orders
            </Link>
            <Button icon={ShoppingCart} onClick={() => navigate('/patient/pharmacy/checkout')}>
              Cart {count > 0 && `(${count}) · ${formatCurrency(total)}`}
            </Button>
          </>
        }
      />

      <Card className="mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2 text-sm text-slate-600">
          <ClipboardList className="size-4 text-brand-600" />
          Have a prescription? Order all its medicines in one click.
        </p>
        <Link to="/patient/prescriptions" className="text-sm font-medium text-brand-700 hover:underline">Go to my prescriptions →</Link>
      </Card>

      <SearchInput className="sm:max-w-md" value={search} onSearch={(v) => { setSearch(v); setPage(1); }} placeholder="Search medicines" />
      <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
        {[{ name: '' }, ...(cats.data ?? [])].map((c) => (
          <button
            key={c.name || 'all'}
            onClick={() => { setCategory(c.name); setPage(1); }}
            className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium ${
              category === c.name ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-300 bg-white text-slate-600 hover:border-brand-400'
            }`}
          >
            {c.name || 'All'}
          </button>
        ))}
      </div>

      <div className="mt-5">
        {error ? <ErrorState message={error} onRetry={refetch} /> : loading && !data ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-60" />)}</div>
        ) : data.length === 0 ? (
          <EmptyState icon={PackageSearch} title="No medicines found" message="Try another name or category." />
        ) : (
          <>
            <div className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-4 ${loading ? 'opacity-60' : ''}`}>
              {data.map((m) => <MedicineCard key={m.id} m={m} />)}
            </div>
            <Pagination meta={meta} onPageChange={setPage} label="medicines" />
          </>
        )}
      </div>
    </>
  );
}
