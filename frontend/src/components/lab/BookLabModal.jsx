// Book a lab test.
//   Patient: pick a test + a date (today ... 30 days ahead).
//   Doctor:  pick one of their own patients + a test (done today, at the lab).
//
// The backend re-checks everything: the date window, "doctor has seen this
// patient", and no second booking of the same test on the same day (409).
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { FlaskConical } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '../../utils/format';
import { Alert, Button, Input, Modal, Select } from '../ui';

const MAX_DAYS_AHEAD = 30;
const localDate = (offsetDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toLocaleDateString('en-CA'); // YYYY-MM-DD in the user's time zone
};

export default function BookLabModal({ open, onClose, onBooked, initialTestId }) {
  const { user } = useAuth();
  const isDoctor = user.role === 'DOCTOR';
  const tests = useFetch(() => api.get('/lab-tests', { params: { limit: 50 } }), [], { enabled: open });
  // A doctor's patients = people with a completed visit with them
  const visits = useFetch(
    () => api.get('/appointments', { params: { status: 'COMPLETED', limit: 50 } }),
    [],
    { enabled: open && isDoctor }
  );
  const patients = useMemo(() => {
    const map = new Map();
    (visits.data ?? []).forEach((a) => map.set(a.patient.id, a.patient.name));
    return [...map].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [visits.data]);

  const [testId, setTestId] = useState('');
  const [date, setDate] = useState(localDate());
  const [patientId, setPatientId] = useState('');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTestId(initialTestId ? String(initialTestId) : '');
    setDate(localDate());
    setPatientId('');
    setErrors({});
  }, [open, initialTestId]);

  const selected = (tests.data ?? []).find((t) => String(t.id) === testId);

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!testId) errs.testId = 'Choose a test';
    if (isDoctor && !patientId) errs.patientId = 'Choose a patient';
    if (!isDoctor) {
      if (!date) errs.date = 'Choose a date';
      else if (date < localDate()) errs.date = 'Date cannot be in the past';
      else if (date > localDate(MAX_DAYS_AHEAD)) errs.date = `You can book at most ${MAX_DAYS_AHEAD} days ahead`;
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      const body = isDoctor
        ? { labTestId: Number(testId), patientId: Number(patientId) }
        : { labTestId: Number(testId), bookingDate: date };
      const res = await api.post('/lab-bookings', body);
      toast.success(res.data.message);
      onBooked?.(res.data.data);
      onClose();
    } catch (err) {
      setErrors({ form: getErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      title={isDoctor ? 'Order a lab test' : 'Book a lab test'}
      description={isDoctor ? 'For a patient you have already seen. The sample is collected at the hospital lab.' : 'Visit the hospital lab on the chosen day - no appointment time needed.'}
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" form="lab-form" icon={FlaskConical} loading={busy}>
            {isDoctor ? 'Order test' : `Book${selected ? ` · ${formatCurrency(selected.price)}` : ''}`}
          </Button>
        </>
      )}
    >
      <form id="lab-form" noValidate onSubmit={submit} className="space-y-4">
        {errors.form && <Alert type="error">{errors.form}</Alert>}
        {isDoctor && (
          <Select
            label="Patient" required value={patientId} error={errors.patientId}
            onChange={(e) => { setPatientId(e.target.value); setErrors({}); }}
            disabled={visits.loading}
            hint={!visits.loading && patients.length === 0 ? 'You have no completed visits yet.' : undefined}
          >
            <option value="">{visits.loading ? 'Loading your patients...' : 'Select patient'}</option>
            {patients.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        )}
        <Select
          label="Test" required value={testId} error={errors.testId}
          onChange={(e) => { setTestId(e.target.value); setErrors({}); }}
          disabled={tests.loading}
        >
          <option value="">{tests.loading ? 'Loading tests...' : 'Select a test'}</option>
          {(tests.data ?? []).map((t) => (
            <option key={t.id} value={t.id}>{t.name} - {formatCurrency(t.price)}</option>
          ))}
        </Select>
        {selected && (
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
            {selected.description} · Results in about {selected.turnaroundHours} hours after the sample is taken.
          </p>
        )}
        {!isDoctor && (
          <Input
            label="Date" required type="date" value={date} min={localDate()} max={localDate(MAX_DAYS_AHEAD)}
            onChange={(e) => { setDate(e.target.value); setErrors({}); }} error={errors.date}
          />
        )}
      </form>
    </Modal>
  );
}
