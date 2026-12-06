// Admin "Lab": work through bookings (sample collected -> upload report)
// and manage the test catalogue (add, edit price, switch off).
//
// Status only moves forward: BOOKED -> SAMPLE_COLLECTED -> REPORT_READY.
// "Report ready" can only be reached by uploading the file (backend rule).
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import toast from 'react-hot-toast';
import { TestTubes, Upload, Plus, Pencil, FlaskConical } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { formatCurrency, formatFriendlyDate } from '../../utils/format';
import LabBookingList from '../../components/lab/LabBookingList';
import UploadReportModal from '../../components/lab/UploadReportModal';
import {
  Alert, Badge, Button, Card, EmptyState, ErrorState, Input, Modal, PageHeader, Skeleton, Tabs, Textarea,
} from '../../components/ui';

function CollectButton({ booking, onDone }) {
  const [busy, setBusy] = useState(false);
  const collect = async () => {
    setBusy(true);
    try {
      await api.patch(`/lab-bookings/${booking.id}/status`, { status: 'SAMPLE_COLLECTED' });
      toast.success(`Sample collected for ${booking.patient.name} (${booking.test.name})`);
      onDone();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return <Button size="sm" variant="secondary" icon={TestTubes} loading={busy} onClick={collect}>Sample collected</Button>;
}

// ---------------- catalogue ----------------
const EMPTY = { name: '', description: '', price: '', turnaroundHours: '' };

function TestFormModal({ test, onClose, onSaved }) {
  const isEdit = Boolean(test?.id);
  const [form, setForm] = useState(isEdit ? { ...test, description: test.description ?? '' } : EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setErrors({}); };

  const save = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.name.trim().length < 2) errs.name = 'Name must be at least 2 characters';
    if (form.price === '' || Number(form.price) < 0) errs.price = 'Enter a price (0 or more)';
    const h = Number(form.turnaroundHours);
    if (!Number.isInteger(h) || h < 1 || h > 720) errs.turnaroundHours = 'Whole hours between 1 and 720';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    const body = { name: form.name.trim(), description: form.description.trim() || null, price: Number(form.price), turnaroundHours: h };
    try {
      const res = isEdit ? await api.patch(`/lab-tests/${test.id}`, body) : await api.post('/lab-tests', body);
      toast.success(res.data.message);
      onSaved();
      onClose();
    } catch (err) {
      if (err.response?.status === 409) setErrors({ name: getErrorMessage(err) });
      else setErrors({ form: getErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={busy ? undefined : onClose}
      title={isEdit ? `Edit ${test.name}` : 'Add lab test'}
      description={isEdit ? 'Price changes apply to new bookings only - past bookings keep their price.' : undefined}
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" form="test-form" loading={busy}>{isEdit ? 'Save' : 'Add test'}</Button>
        </>
      )}
    >
      <form id="test-form" noValidate onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        {errors.form && <div className="sm:col-span-2"><Alert type="error">{errors.form}</Alert></div>}
        <div className="sm:col-span-2"><Input label="Name" required value={form.name} onChange={set('name')} error={errors.name} /></div>
        <Input label="Price (₹)" required type="number" min="0" step="1" value={form.price} onChange={set('price')} error={errors.price} />
        <Input label="Results in (hours)" required type="number" min="1" max="720" step="1" value={form.turnaroundHours} onChange={set('turnaroundHours')} error={errors.turnaroundHours} />
        <div className="sm:col-span-2"><Textarea label="Description" value={form.description} onChange={set('description')} /></div>
      </form>
    </Modal>
  );
}

function Catalogue() {
  const { data, loading, error, refetch } = useFetch(() => api.get('/lab-tests', { params: { includeInactive: 'true', limit: 50 } }), []);
  const [editing, setEditing] = useState(undefined); // undefined closed, null add, object edit

  const toggle = async (t) => {
    try {
      await api.patch(`/lab-tests/${t.id}`, { isActive: !t.isActive });
      toast.success(`${t.name} ${t.isActive ? 'switched off - patients can no longer book it' : 'is bookable again'}`);
      refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (error) return <ErrorState message={error} onRetry={refetch} />;
  return (
    <>
      <div className="mb-4 flex justify-end"><Button icon={Plus} onClick={() => setEditing(null)}>Add lab test</Button></div>
      {loading ? <Skeleton className="h-64" /> : data.length === 0 ? (
        <EmptyState icon={FlaskConical} title="No lab tests" message="Add the first test patients can book." />
      ) : (
        <Card className="divide-y divide-slate-100">
          {data.map((t) => (
            <div key={t.id} className={`flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center ${t.isActive ? '' : 'bg-slate-50/70'}`}>
              <div className="min-w-0 flex-1">
                <p className={`font-medium ${t.isActive ? 'text-slate-900' : 'text-slate-500'}`}>{t.name}</p>
                <p className="truncate text-sm text-slate-500">{t.description}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm text-slate-500">{t.turnaroundHours} h</span>
                <span className="w-16 text-right font-semibold text-slate-800">{formatCurrency(t.price)}</span>
                {t.isActive ? <Badge tone="green">Active</Badge> : <Badge>Off</Badge>}
                <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing(t)} aria-label={`Edit ${t.name}`} />
                <Button size="sm" variant="secondary" onClick={() => toggle(t)}>{t.isActive ? 'Switch off' : 'Switch on'}</Button>
              </div>
            </div>
          ))}
        </Card>
      )}
      {editing !== undefined && <TestFormModal test={editing} onClose={() => setEditing(undefined)} onSaved={refetch} />}
    </>
  );
}

// ---------------- page ----------------
export default function LabDeskPage() {
  const [params, setParams] = useSearchParams();
  const view = params.get('view') === 'catalogue' ? 'catalogue' : 'bookings';
  const [uploadFor, setUploadFor] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <>
      <PageHeader title="Lab" subtitle="Collect samples, upload reports and manage the tests on offer." />
      <div className="mb-5">
        <Tabs
          value={view}
          onChange={(v) => setParams(v === 'catalogue' ? { view: 'catalogue' } : {})}
          tabs={[{ value: 'bookings', label: 'Bookings' }, { value: 'catalogue', label: 'Test catalogue' }]}
        />
      </div>

      {view === 'catalogue' ? <Catalogue /> : (
        <>
          <LabBookingList
            showPatient
            refreshKey={refreshKey}
            emptyMessage="Bookings from patients and doctors will appear here."
            renderActions={(b, refetch) => (
              // A sample can only be taken on/after the booking date (backend rule too)
              b.status === 'BOOKED' && b.bookingDate > new Date().toLocaleDateString('en-CA')
                ? <span className="text-sm text-slate-500">Due {formatFriendlyDate(b.bookingDate)}</span>
                : b.status === 'BOOKED' ? <CollectButton booking={b} onDone={refetch} />
                : b.status === 'SAMPLE_COLLECTED' ? <Button size="sm" icon={Upload} onClick={() => setUploadFor(b)}>Upload report</Button>
                  : null
            )}
          />
          <UploadReportModal booking={uploadFor} onClose={() => setUploadFor(null)} onUploaded={() => setRefreshKey((k) => k + 1)} />
        </>
      )}
    </>
  );
}
