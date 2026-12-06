// Orders list with status tabs, search and pagination. Shared by the
// patient ("My orders") and the pharmacist ("Orders to fulfil").
import { useState } from 'react';
import { Link } from 'react-router';
import { ShoppingBag, ChevronRight } from 'lucide-react';
import api from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { formatCurrency, timeAgo } from '../../utils/format';
import { Card, EmptyState, ErrorState, Pagination, SearchInput, Skeleton, StatusBadge, Tabs } from '../ui';

export default function OrderList({ basePath, showPatient = false, initialStatus = '', renderActions }) {
  const [status, setStatus] = useState(initialStatus);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, refetch } = useFetch(
    () => api.get('/orders', { params: { status: status || undefined, search: search || undefined, page, limit: 10 } }),
    [status, search, page]
  );

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Tabs
          value={status}
          onChange={(s) => { setStatus(s); setPage(1); }}
          tabs={[
            { value: '', label: 'All' },
            { value: 'PENDING', label: 'Pending' },
            { value: 'DELIVERED', label: 'Delivered' },
            { value: 'CANCELLED', label: 'Cancelled' },
          ]}
        />
        <SearchInput className="md:w-72" value={search} onSearch={(v) => { setSearch(v); setPage(1); }}
          placeholder={showPatient ? 'Search patient, medicine or order #' : 'Search medicine or order #'} />
      </div>

      {error ? <ErrorState message={error} onRetry={refetch} /> : loading && !data ? (
        <div className="space-y-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-20" />)}</div>
      ) : data.length === 0 ? (
        <EmptyState icon={ShoppingBag} title="No orders found" message={status ? 'Try another tab.' : 'Orders will appear here.'} />
      ) : (
        <>
          <Card className={`divide-y divide-slate-100 ${loading ? 'opacity-60' : ''}`}>
            {data.map((o) => (
              <div key={o.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                <Link to={`${basePath}/${o.id}`} className="flex min-w-0 flex-1 items-center gap-4">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
                    <ShoppingBag className="size-5" aria-hidden />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-900">
                      Order #{o.id}
                      {showPatient && <span className="font-normal text-slate-500"> · {o.patient.name}</span>}
                      {o.prescriptionId && <span className="font-normal text-slate-500"> · Rx #{o.prescriptionId}</span>}
                    </p>
                    <p className="truncate text-sm text-slate-500">{o.summary}</p>
                    <p className="text-xs text-slate-500">{timeAgo(o.createdAt)}</p>
                  </div>
                </Link>
                <div className="flex items-center gap-3 sm:justify-end">
                  <p className="font-semibold text-slate-800">{formatCurrency(o.totalAmount)}</p>
                  <StatusBadge status={o.status} />
                  {renderActions?.(o, refetch)}
                  <ChevronRight className="hidden size-4 text-slate-500 sm:block" aria-hidden />
                </div>
              </div>
            ))}
          </Card>
          <Pagination meta={meta} onPageChange={setPage} label="orders" />
        </>
      )}
    </>
  );
}
