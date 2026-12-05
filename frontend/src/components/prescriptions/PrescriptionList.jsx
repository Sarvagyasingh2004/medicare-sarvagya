// Searchable, paginated list of prescriptions. The backend already scopes it
// (patient: own, doctor: written by them, pharmacist/admin: all).
import { useState } from 'react';
import { Link } from 'react-router';
import { ClipboardList, ChevronRight } from 'lucide-react';
import api from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { formatDate } from '../../utils/format';
import { Badge, Card, EmptyState, ErrorState, Pagination, SearchInput, Skeleton } from '../ui';

export default function PrescriptionList({ basePath, showPatient = true, showDoctor = true, emptyMessage }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, refetch } = useFetch(
    () => api.get('/prescriptions', { params: { search: search || undefined, page, limit: 10 } }),
    [search, page]
  );

  return (
    <>
      <SearchInput
        className="mb-4 sm:max-w-md"
        value={search}
        onSearch={(v) => { setSearch(v); setPage(1); }}
        placeholder={showPatient ? 'Search patient, doctor or medicine' : 'Search doctor or medicine'}
      />
      {error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : loading && !data ? (
        <div className="space-y-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-16" />)}</div>
      ) : data.length === 0 ? (
        <EmptyState icon={ClipboardList} title={search ? 'No matching prescriptions' : 'No prescriptions yet'} message={emptyMessage} />
      ) : (
        <>
          <Card className={`divide-y divide-slate-100 ${loading ? 'opacity-60' : ''}`}>
            {data.map((rx) => (
              <Link key={rx.id} to={`${basePath}/${rx.id}`} className="flex items-center gap-4 px-5 py-4 hover:bg-slate-50">
                <div className="hidden size-11 shrink-0 items-center justify-center rounded-lg bg-brand-50 font-serif text-xl font-bold italic text-brand-700 sm:flex" aria-hidden>
                  ℞
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-900">
                    Rx #{rx.id}
                    {showPatient && <span className="font-normal text-slate-500"> · {rx.patient.name}</span>}
                    {showDoctor && <span className="font-normal text-slate-500"> · {rx.doctor.name}</span>}
                  </p>
                  <p className="truncate text-sm text-slate-500">{rx.medicineNames}</p>
                </div>
                <div className="hidden text-right text-sm sm:block">
                  <p className="text-slate-700">{formatDate(rx.visitDate)}</p>
                  <p className="text-xs text-slate-400">{rx.itemCount} medicine{rx.itemCount > 1 ? 's' : ''}</p>
                </div>
                {rx.hasOrder && <Badge tone="green">Ordered</Badge>}
                <ChevronRight className="size-4 shrink-0 text-slate-400" aria-hidden />
              </Link>
            ))}
          </Card>
          <Pagination meta={meta} onPageChange={setPage} label="prescriptions" />
        </>
      )}
    </>
  );
}
