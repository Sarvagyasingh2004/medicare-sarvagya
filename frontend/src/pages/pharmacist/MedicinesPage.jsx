// Medicine inventory (pharmacist; the admin reuses it later).
// Search, filter by category / stock status, sort, show deleted ones,
// add, edit, restock, soft-delete and restore.
//
// Filters live in the URL (?stockStatus=low_stock&page=2), so the dashboard
// alerts can link straight to a filtered list and the browser Back button works.
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import toast from 'react-hot-toast';
import { Plus, PackagePlus, Pencil, Trash2, RotateCcw, Pill } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { formatCurrency, formatDate } from '../../utils/format';
import StockBadge from '../../components/medicines/StockBadge';
import MedicineFormModal from '../../components/medicines/MedicineFormModal';
import RestockModal from '../../components/medicines/RestockModal';
import {
  Button, Card, ConfirmDialog, EmptyState, ErrorState, PageHeader, Pagination, SearchInput, Select, Skeleton,
} from '../../components/ui';

const STOCK_FILTERS = [
  { value: '', label: 'All stock levels' },
  { value: 'in_stock', label: 'In stock' },
  { value: 'low_stock', label: 'Low stock (< 10)' },
  { value: 'out_of_stock', label: 'Out of stock' },
  { value: 'expiring_soon', label: 'Expiring in 30 days' },
  { value: 'expired', label: 'Expired' },
];

const SORTS = [
  { value: 'name', label: 'Name (A-Z)' },
  { value: 'stock_low', label: 'Stock (lowest first)' },
  { value: 'expiry', label: 'Expiry (soonest first)' },
  { value: 'price_low', label: 'Price (low to high)' },
  { value: 'price_high', label: 'Price (high to low)' },
];

function RowActions({ m, onEdit, onRestock, onDelete, onRestore }) {
  if (m.isActive === false) {
    return <Button size="sm" variant="secondary" icon={RotateCcw} onClick={() => onRestore(m)}>Restore</Button>;
  }
  return (
    <div className="flex items-center justify-end gap-1">
      <Button size="sm" variant="soft" icon={PackagePlus} onClick={() => onRestock(m)}>Restock</Button>
      <Button size="sm" variant="ghost" icon={Pencil} onClick={() => onEdit(m)} aria-label={`Edit ${m.name}`} />
      <Button size="sm" variant="ghost" icon={Trash2} className="text-rose-600 hover:bg-rose-50" onClick={() => onDelete(m)} aria-label={`Delete ${m.name}`} />
    </div>
  );
}

export default function MedicinesPage() {
  const [params, setParams] = useSearchParams();
  const search = params.get('search') ?? '';
  const category = params.get('category') ?? '';
  const stockStatus = params.get('stockStatus') ?? '';
  const sort = params.get('sort') ?? 'name';
  const showDeleted = params.get('deleted') === '1';
  const page = Number(params.get('page')) || 1;

  // Change one filter and go back to page 1
  const setFilter = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: key === 'search' });
  };

  const categories = useFetch(() => api.get('/medicines/categories'), []);
  const { data, meta, loading, error, refetch } = useFetch(
    () => api.get('/medicines', {
      params: {
        search: search || undefined,
        category: category || undefined,
        stockStatus: stockStatus || undefined,
        sort,
        includeInactive: showDeleted ? 'true' : undefined,
        page,
        limit: 12,
      },
    }),
    [search, category, stockStatus, sort, showDeleted, page]
  );

  const [formFor, setFormFor] = useState(undefined); // undefined = closed, null = add, object = edit
  const [restockFor, setRestockFor] = useState(null);
  const [deleteFor, setDeleteFor] = useState(null);
  const [busy, setBusy] = useState(false);

  const refreshAll = () => { refetch(); categories.refetch(); };

  const remove = async () => {
    setBusy(true);
    try {
      await api.delete(`/medicines/${deleteFor.id}`);
      toast.success(`${deleteFor.name} deleted. You can restore it from "Show deleted medicines".`);
      setDeleteFor(null);
      refreshAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const restore = async (m) => {
    try {
      await api.patch(`/medicines/${m.id}`, { isActive: true });
      toast.success(`${m.name} restored`);
      refreshAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const actions = { onEdit: setFormFor, onRestock: setRestockFor, onDelete: setDeleteFor, onRestore: restore };
  const filtersOn = Boolean(search || category || stockStatus || showDeleted);

  return (
    <>
      <PageHeader
        title="Medicine inventory"
        subtitle="Add medicines, keep stock up to date and watch expiry dates."
        actions={<Button icon={Plus} onClick={() => setFormFor(null)}>Add medicine</Button>}
      />

      {/* Filters */}
      <Card className="mb-4 p-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1fr]">
          <SearchInput value={search} onSearch={(v) => setFilter('search', v)} placeholder="Search name, category or use" />
          <Select aria-label="Category" value={category} onChange={(e) => setFilter('category', e.target.value)}>
            <option value="">All categories</option>
            {(categories.data ?? []).map((c) => <option key={c.name} value={c.name}>{c.name} ({c.medicineCount})</option>)}
          </Select>
          <Select aria-label="Stock level" value={stockStatus} onChange={(e) => setFilter('stockStatus', e.target.value)}>
            {STOCK_FILTERS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
          </Select>
          <Select aria-label="Sort by" value={sort} onChange={(e) => setFilter('sort', e.target.value === 'name' ? '' : e.target.value)}>
            {SORTS.map((s) => <option key={s.value} value={s.value}>Sort: {s.label}</option>)}
          </Select>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <label className="inline-flex min-h-8 cursor-pointer items-center gap-2 py-1 text-slate-600">
            <input type="checkbox" className="size-5 rounded border-slate-300 accent-brand-700"
              checked={showDeleted} onChange={(e) => setFilter('deleted', e.target.checked ? '1' : '')} />
            Show deleted medicines
          </label>
          {filtersOn && (
            <button type="button" onClick={() => setParams({})} className="font-medium text-brand-700 hover:underline">Clear filters</button>
          )}
        </div>
      </Card>

      {error ? <ErrorState message={error} onRetry={refetch} /> : loading && !data ? (
        <div className="space-y-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-14" />)}</div>
      ) : data.length === 0 ? (
        <EmptyState
          icon={Pill}
          title={filtersOn ? 'No medicines match these filters' : 'No medicines yet'}
          message={filtersOn ? 'Try clearing a filter.' : 'Add the first medicine to the pharmacy.'}
          action={filtersOn
            ? <Button variant="secondary" onClick={() => setParams({})}>Clear filters</Button>
            : <Button icon={Plus} onClick={() => setFormFor(null)}>Add medicine</Button>}
        />
      ) : (
        <>
          {/* Desktop: table */}
          <Card className={`hidden overflow-x-auto md:block ${loading ? 'opacity-60' : ''}`} tabIndex={0} role="region" aria-label="Medicines table">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Medicine</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Price</th>
                  <th className="px-4 py-3 text-right">Stock</th>
                  <th className="px-4 py-3">Expiry</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.map((m) => (
                  <tr key={m.id} className={m.isActive === false ? 'bg-slate-50/70 text-slate-500' : ''}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{m.name}</p>
                      {m.description && <p className="max-w-xs truncate text-xs text-slate-500">{m.description}</p>}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{m.category}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(m.price)}</td>
                    <td className={`px-4 py-3 text-right font-semibold tabular-nums ${m.isOutOfStock ? 'text-rose-600' : m.isLowStock ? 'text-amber-700' : 'text-slate-800'}`}>{m.stock}</td>
                    <td className={`px-4 py-3 whitespace-nowrap ${m.isExpired ? 'font-medium text-rose-600' : m.isExpiringSoon ? 'font-medium text-amber-700' : 'text-slate-600'}`}>{formatDate(m.expiryDate)}</td>
                    <td className="px-4 py-3"><StockBadge m={m} /></td>
                    <td className="px-4 py-3"><RowActions m={m} {...actions} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          {/* Phone: cards */}
          <div className={`space-y-3 md:hidden ${loading ? 'opacity-60' : ''}`}>
            {data.map((m) => (
              <Card key={m.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900">{m.name}</p>
                    <p className="text-xs text-slate-500">{m.category} · {formatCurrency(m.price)} / unit</p>
                  </div>
                  <StockBadge m={m} />
                </div>
                <div className="mt-3 flex items-center justify-between gap-3 text-sm">
                  <p className="text-slate-600">
                    Stock <span className="font-semibold text-slate-900">{m.stock}</span>
                    <span className="text-slate-500"> · </span>
                    <span className="whitespace-nowrap">Exp <span className={m.isExpired ? 'font-medium text-rose-600' : ''}>{formatDate(m.expiryDate)}</span></span>
                  </p>
                  <RowActions m={m} {...actions} />
                </div>
              </Card>
            ))}
          </div>

          <Pagination meta={meta} onPageChange={(p) => setFilter('page', p > 1 ? String(p) : '')} label="medicines" />
        </>
      )}

      <MedicineFormModal open={formFor !== undefined} medicine={formFor} onClose={() => setFormFor(undefined)} onSaved={refreshAll} />
      <RestockModal medicine={restockFor} onClose={() => setRestockFor(null)} onSaved={refetch} />
      <ConfirmDialog
        open={Boolean(deleteFor)}
        title={`Delete ${deleteFor?.name}?`}
        message="It will be hidden from the pharmacy and can't be ordered or prescribed. Past prescriptions and orders keep it, and you can restore it any time from 'Show deleted medicines'."
        confirmLabel="Delete medicine"
        danger
        loading={busy}
        onConfirm={remove}
        onClose={() => setDeleteFor(null)}
      />
    </>
  );
}
