// Write (or edit) a prescription for a completed visit.
//   new : /doctor/prescriptions/new?appointmentId=12
//   edit: /doctor/prescriptions/7/edit
// Medicines come from the medicine master (search box). Quantity is
// suggested from frequency x days (e.g. 1-0-1 for 5 days = 10), but stays editable.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import toast from 'react-hot-toast';
import { ArrowLeft, FlaskConical, Pill, ShieldAlert, Trash2 } from 'lucide-react';
import api, { getErrorMessage, unwrap } from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { formatDate, formatTime, humanize } from '../../utils/format';
import MedicineSearch from '../../components/prescriptions/MedicineSearch';
import {
  Alert, Avatar, Button, Card, CardHeader, EmptyState, ErrorState, Input, PageLoader, Textarea,
} from '../../components/ui';

const FREQUENCIES = ['1-0-1', '1-0-0', '0-0-1', '1-1-1', '0-1-0', '1-1-1-1', 'When needed', 'Twice a day', 'Once a day'];
const DURATIONS = ['3 days', '5 days', '7 days', '10 days', '14 days', '30 days', '60 days'];
const INSTRUCTIONS = ['After food', 'Before food', 'At bedtime', 'Empty stomach', 'Apply on affected area'];
const COUNTABLE = ['Tablet', 'Capsule', 'Sachet'];

// "1-0-1" + "5 days" -> 10 ; returns null when we can't tell
function suggestQuantity(frequency, duration, category) {
  if (!COUNTABLE.includes(category)) return 1;
  const days = parseInt(duration, 10);
  const perDay = /^\d(-\d){2,3}$/.test(frequency)
    ? frequency.split('-').reduce((a, b) => a + Number(b), 0)
    : { 'Twice a day': 2, 'Once a day': 1 }[frequency];
  return days && perDay ? days * perDay : null;
}

// "Paracetamol 500mg" -> "500 mg"
const doseFromName = (name) => {
  const m = name.match(/(\d+(?:\.\d+)?)\s?(mg|mcg|g|ml)\b/i);
  return m ? `${m[1]} ${m[2].toLowerCase()}` : '';
};

const newItem = (m) => ({
  medicineId: m.id, name: m.name, category: m.category, stockNote: m.isOutOfStock ? 'Out of stock at pharmacy' : m.isLowStock ? `Only ${m.stock} in pharmacy` : '',
  dose: doseFromName(m.name), frequency: '1-0-1', duration: '5 days',
  quantity: suggestQuantity('1-0-1', '5 days', m.category) ?? 1, autoQty: true, instructions: 'After food',
});

export default function PrescriptionFormPage() {
  const { id } = useParams(); // edit mode
  const [params] = useSearchParams();
  const appointmentId = params.get('appointmentId');
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const source = useFetch(
    () => (isEdit ? api.get(`/prescriptions/${id}`) : api.get(`/appointments/${appointmentId}`)),
    [id, appointmentId]
  );
  const labCatalogue = useFetch(() => api.get('/lab-tests', { params: { limit: 50 } }), [], { enabled: !isEdit });

  const [items, setItems] = useState([]);
  const [notes, setNotes] = useState('');
  const [labTestIds, setLabTestIds] = useState([]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  // Edit mode: fill the form from the existing prescription
  useEffect(() => {
    if (!isEdit || !source.data) return;
    setNotes(source.data.notes ?? '');
    setItems(source.data.medicines.map((m) => ({
      medicineId: m.medicineId, name: m.name, category: m.category, stockNote: '',
      dose: m.dose, frequency: m.frequency, duration: m.duration, quantity: m.quantity, autoQty: false, instructions: m.instructions ?? '',
    })));
  }, [isEdit, source.data]);

  if (source.loading) return <PageLoader />;
  if (source.error) return <ErrorState message={source.error} onRetry={source.refetch} />;

  // Same shape for both modes
  const visit = isEdit ? source.data.appointment : source.data;
  const patient = source.data.patient;
  const canEditMedicines = isEdit ? source.data.canEditMedicines : true;

  const update = (idx, field, value) => {
    setItems((list) => list.map((it, i) => {
      if (i !== idx) return it;
      const next = { ...it, [field]: value };
      if (field === 'quantity') next.autoQty = false;
      if ((field === 'frequency' || field === 'duration') && it.autoQty) {
        next.quantity = suggestQuantity(next.frequency, next.duration, it.category) ?? it.quantity;
      }
      return next;
    }));
    setErrors((e) => ({ ...e, [`${idx}.${field}`]: undefined }));
  };

  const validate = () => {
    const e = {};
    if (canEditMedicines && items.length === 0) e.items = 'Add at least one medicine';
    items.forEach((it, i) => {
      if (!it.dose.trim()) e[`${i}.dose`] = 'Required';
      if (!it.frequency.trim()) e[`${i}.frequency`] = 'Required';
      if (!it.duration.trim()) e[`${i}.duration`] = 'Required';
      if (!(Number(it.quantity) >= 1)) e[`${i}.quantity`] = 'Min 1';
    });
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = async () => {
    if (!validate()) {
      toast.error('Please fix the highlighted fields');
      return;
    }
    const payloadItems = items.map(({ medicineId, dose, frequency, duration, quantity, instructions }) => ({
      medicineId, dose: dose.trim(), frequency: frequency.trim(), duration: duration.trim(),
      quantity: Number(quantity), instructions: instructions?.trim() || null,
    }));
    setSaving(true);
    try {
      const res = isEdit
        ? await api.put(`/prescriptions/${id}`, { notes: notes.trim() || null, ...(canEditMedicines && { items: payloadItems }) })
        : await api.post('/prescriptions', { appointmentId: Number(appointmentId), notes: notes.trim() || null, items: payloadItems, labTestIds });
      toast.success(res.data.message);
      navigate(`/doctor/prescriptions/${unwrap(res).id}`, { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (!isEdit && visit.status !== 'COMPLETED') {
    return (
      <Alert type="warning" title="Complete the visit first">
        A prescription can only be written after the appointment is marked as completed.{' '}
        <Link to="/doctor/queue" className="font-medium underline">Go to queue</Link>
      </Alert>
    );
  }

  return (
    <>
      <Link to={isEdit ? `/doctor/prescriptions/${id}` : '/doctor/queue'} className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" /> {isEdit ? 'Back to prescription' : 'Back to queue'}
      </Link>
      <h1 className="mb-5 text-2xl font-semibold tracking-tight text-slate-900">
        {isEdit ? `Edit prescription #${id}` : 'Write prescription'}
      </h1>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          {/* Medicines */}
          <Card>
            <CardHeader title="Medicines" subtitle="Search the pharmacy catalogue and set dose, frequency and duration." />
            <div className="space-y-4 p-5">
              {!canEditMedicines && (
                <Alert type="info">The patient has already ordered these medicines, so the list is locked. You can still edit the advice.</Alert>
              )}
              {canEditMedicines && (
                <MedicineSearch excludeIds={items.map((i) => i.medicineId)} onPick={(m) => { setItems((l) => [...l, newItem(m)]); setErrors((e) => ({ ...e, items: undefined })); }} />
              )}
              {errors.items && <p className="text-sm font-medium text-rose-600">{errors.items}</p>}

              {items.length === 0 ? (
                <EmptyState icon={Pill} title="No medicines added" message="Use the search box above to add medicines." />
              ) : (
                <ul className="space-y-3">
                  {items.map((it, i) => (
                    <li key={it.medicineId} className="rounded-xl border border-slate-200 p-4">
                      <div className="mb-3 flex items-start justify-between gap-3">
                        <div>
                          <p className="font-medium text-slate-900">{i + 1}. {it.name}</p>
                          <p className="text-xs text-slate-500">{it.category}{it.stockNote && <span className="text-amber-700"> · {it.stockNote}</span>}</p>
                        </div>
                        {canEditMedicines && (
                          <button onClick={() => setItems((l) => l.filter((_, j) => j !== i))} className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label={`Remove ${it.name}`}>
                            <Trash2 className="size-4" />
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                        <Input label="Dose" value={it.dose} disabled={!canEditMedicines} error={errors[`${i}.dose`]} onChange={(e) => update(i, 'dose', e.target.value)} placeholder="500 mg" />
                        <Input label="Frequency" list="freq-options" value={it.frequency} disabled={!canEditMedicines} error={errors[`${i}.frequency`]} onChange={(e) => update(i, 'frequency', e.target.value)} />
                        <Input label="Duration" list="duration-options" value={it.duration} disabled={!canEditMedicines} error={errors[`${i}.duration`]} onChange={(e) => update(i, 'duration', e.target.value)} />
                        <Input label="Quantity" type="number" min={1} value={it.quantity} disabled={!canEditMedicines} error={errors[`${i}.quantity`]} onChange={(e) => update(i, 'quantity', e.target.value)} hint={it.autoQty ? 'Auto-calculated' : undefined} />
                        <Input label="Instructions" list="instruction-options" value={it.instructions} disabled={!canEditMedicines} onChange={(e) => update(i, 'instructions', e.target.value)} className="col-span-2 md:col-span-1" />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {/* Suggestions for the inputs above (the doctor can still type anything) */}
              <datalist id="freq-options">{FREQUENCIES.map((f) => <option key={f} value={f} />)}</datalist>
              <datalist id="duration-options">{DURATIONS.map((d) => <option key={d} value={d} />)}</datalist>
              <datalist id="instruction-options">{INSTRUCTIONS.map((d) => <option key={d} value={d} />)}</datalist>
            </div>
          </Card>

          <Card>
            <CardHeader title="Diagnosis & advice" />
            <div className="p-5">
              <Textarea rows={4} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Viral fever. Plenty of fluids and rest. Review if fever persists beyond 3 days." />
            </div>
          </Card>

          {!isEdit && (
            <Card>
              <CardHeader title="Order lab tests (optional)" subtitle="Booked for the patient right away, linked to this prescription." />
              <div className="grid gap-2 p-5 sm:grid-cols-2">
                {labCatalogue.loading ? <p className="text-sm text-slate-500">Loading tests...</p> : (labCatalogue.data ?? []).map((t) => (
                  <label key={t.id} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm transition ${labTestIds.includes(t.id) ? 'border-violet-400 bg-violet-50' : 'border-slate-200 hover:bg-slate-50'}`}>
                    <input
                      type="checkbox"
                      className="size-4 accent-violet-600"
                      checked={labTestIds.includes(t.id)}
                      onChange={(e) => setLabTestIds((ids) => (e.target.checked ? [...ids, t.id] : ids.filter((x) => x !== t.id)))}
                    />
                    <FlaskConical className="size-4 text-violet-500" aria-hidden />
                    <span className="text-slate-700">{t.name}</span>
                  </label>
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* Patient summary */}
        <div>
          <Card className="lg:sticky lg:top-6">
            <CardHeader title="Patient" />
            <div className="space-y-3 p-5 text-sm">
              <div className="flex items-center gap-3">
                <Avatar name={patient.name} />
                <div>
                  <p className="font-semibold text-slate-900">{patient.name}</p>
                  <p className="text-slate-500">{[patient.age && `${patient.age} yrs`, patient.gender && humanize(patient.gender), patient.bloodGroup].filter(Boolean).join(' · ')}</p>
                </div>
              </div>
              {patient.allergies ? (
                <p className="flex items-center gap-2 rounded-lg bg-rose-50 px-3 py-2 font-medium text-rose-700">
                  <ShieldAlert className="size-4" /> Allergic to {patient.allergies}
                </p>
              ) : (
                <p className="text-slate-500">No known allergies</p>
              )}
              <div className="border-t border-slate-100 pt-3">
                <p className="text-slate-500">Visit #{visit.id}</p>
                <p className="text-slate-800">{formatDate(visit.date)}, {formatTime(visit.slotTime)}</p>
                <p className="mt-1 text-slate-600">“{visit.reason}”</p>
              </div>
              <Button size="lg" className="w-full" loading={saving} onClick={save}>
                {isEdit ? 'Save changes' : 'Save prescription'}
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
