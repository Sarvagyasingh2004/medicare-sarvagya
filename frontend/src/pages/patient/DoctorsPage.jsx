// Find a doctor: search (name / specialization / symptom), specialization
// chips, filters, sort and pagination. Filters live in the URL
// (?search=fever&sort=fee_low&page=2) so refresh / back button / sharing work.
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { SlidersHorizontal, SearchX, X } from 'lucide-react';
import api from '../../api/client';
import useFetch from '../../hooks/useFetch';
import DoctorCard from '../../components/doctors/DoctorCard';
import {
  Button, Card, EmptyState, ErrorState, PageHeader, Pagination, SearchInput, Select, Skeleton,
} from '../../components/ui';

const FEE_RANGES = {
  '': { label: 'Any fee' },
  low: { label: 'Under ₹500', maxFee: 499 },
  mid: { label: '₹500 - ₹800', minFee: 500, maxFee: 800 },
  high: { label: 'Above ₹800', minFee: 801 },
};

const FILTER_KEYS = ['search', 'specialization', 'minRating', 'minExperience', 'fee', 'availability', 'sort'];

export default function DoctorsPage({ basePath = '/patient' }) {
  const [params, setParams] = useSearchParams();
  const [showFilters, setShowFilters] = useState(false);
  const get = (k) => params.get(k) ?? '';

  // Change one filter -> back to page 1
  const update = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next);
  };

  const fee = FEE_RANGES[get('fee')] ?? FEE_RANGES[''];
  const query = {
    search: get('search') || undefined,
    specialization: get('specialization') || undefined,
    minRating: get('minRating') || undefined,
    minExperience: get('minExperience') || undefined,
    minFee: fee.minFee,
    maxFee: fee.maxFee,
    availability: get('availability') || undefined,
    sort: get('sort') || 'rating',
    page: get('page') || 1,
    limit: 10,
  };

  const { data: doctors, meta, loading, error, refetch } = useFetch(
    () => api.get('/doctors', { params: query }),
    [params.toString()]
  );
  const { data: specs } = useFetch(() => api.get('/doctors/specializations'), []);

  const activeFilters = FILTER_KEYS.filter((k) => k !== 'sort' && k !== 'search' && get(k)).length;
  const clearAll = () => setParams(new URLSearchParams());

  return (
    <>
      <PageHeader title="Find a doctor" subtitle="Search by name, specialization or symptom (try “fever” or “chest pain”)." />

      <div className="flex flex-col gap-3 sm:flex-row">
        <SearchInput
          className="flex-1"
          value={get('search')}
          onSearch={(v) => update('search', v)}
          placeholder="Search doctors, specializations or symptoms"
        />
        <div className="flex gap-2">
          <Select aria-label="Sort by" value={get('sort') || 'rating'} onChange={(e) => update('sort', e.target.value)} className="sm:w-48">
            <option value="rating">Top rated</option>
            <option value="fee_low">Fee: low to high</option>
            <option value="fee_high">Fee: high to low</option>
            <option value="experience">Most experienced</option>
            <option value="name">Name (A-Z)</option>
          </Select>
          <Button variant="secondary" icon={SlidersHorizontal} onClick={() => setShowFilters((s) => !s)} className="lg:hidden">
            Filters{activeFilters ? ` (${activeFilters})` : ''}
          </Button>
        </div>
      </div>

      {/* Specialization chips (from the DB, not hard-coded) */}
      <div className="mt-4 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Specializations">
        {[{ name: '', doctorCount: null }, ...(specs ?? [])].map((s) => {
          const active = get('specialization') === s.name;
          return (
            <button
              key={s.name || 'all'}
              onClick={() => update('specialization', s.name)}
              aria-pressed={active}
              className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                active ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-300 bg-white text-slate-600 hover:border-brand-400'
              }`}
            >
              {s.name || 'All'}
              {s.doctorCount !== null && <span className={`ml-1.5 text-xs ${active ? 'text-brand-100' : 'text-slate-400'}`}>{s.doctorCount}</span>}
            </button>
          );
        })}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[240px_1fr]">
        {/* Filters */}
        <aside className={`${showFilters ? 'block' : 'hidden'} lg:block`}>
          <Card className="space-y-4 p-4 lg:sticky lg:top-6">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-slate-800">Filters</p>
              {activeFilters > 0 && (
                <button onClick={clearAll} className="flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline">
                  <X className="size-3" /> Clear all
                </button>
              )}
            </div>
            <Select label="Availability" value={get('availability')} onChange={(e) => update('availability', e.target.value)}>
              <option value="">Any day</option>
              <option value="today">Available today</option>
              <option value="tomorrow">Available tomorrow</option>
            </Select>
            <Select label="Consultation fee" value={get('fee')} onChange={(e) => update('fee', e.target.value)}>
              {Object.entries(FEE_RANGES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </Select>
            <Select label="Rating" value={get('minRating')} onChange={(e) => update('minRating', e.target.value)}>
              <option value="">Any rating</option>
              <option value="4">4.0 and above</option>
              <option value="4.5">4.5 and above</option>
            </Select>
            <Select label="Experience" value={get('minExperience')} onChange={(e) => update('minExperience', e.target.value)}>
              <option value="">Any experience</option>
              <option value="5">5+ years</option>
              <option value="10">10+ years</option>
              <option value="15">15+ years</option>
            </Select>
          </Card>
        </aside>

        {/* Results */}
        <section aria-live="polite">
          {error ? (
            <ErrorState message={error} onRetry={refetch} />
          ) : loading && !doctors ? (
            <div className="grid gap-4 xl:grid-cols-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-64" />)}</div>
          ) : doctors.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title="No doctors found"
              message="Try a different search, or clear some filters."
              action={<Button variant="secondary" onClick={clearAll}>Clear search & filters</Button>}
            />
          ) : (
            <>
              <div className={`grid gap-4 xl:grid-cols-2 ${loading ? 'opacity-60' : ''}`}>
                {doctors.map((d) => <DoctorCard key={d.id} doctor={d} basePath={basePath} />)}
              </div>
              <Pagination meta={meta} onPageChange={(p) => update('page', String(p))} label="doctors" />
            </>
          )}
        </section>
      </div>
    </>
  );
}
