// Booking flow:
//   1 doctor (already picked) -> 2 date -> 3 live slot -> 4 reason -> 5 confirm
//   -> confirmation screen with the appointment ID.
// If someone else takes the slot first, the backend answers 409 and we
// reload the slots so the patient can pick another one.
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { ArrowLeft, Check, CheckCircle2, CalendarClock, Stethoscope, IndianRupee } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage, unwrap } from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { formatCurrency, formatDate, formatTime } from '../../utils/format';
import { Calendar, SlotGrid } from '../../components/booking/SlotPicker';
import { Alert, Avatar, Badge, Button, Card, CardHeader, ErrorState, PageLoader, Textarea } from '../../components/ui';

function Steps({ current }) {
  const steps = ['Doctor', 'Date', 'Time', 'Reason', 'Confirm'];
  return (
    <ol className="mb-6 flex items-center gap-2 overflow-x-auto text-xs font-medium sm:text-sm" tabIndex={0} aria-label="Booking steps">
      {steps.map((s, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={s} className="flex items-center gap-2">
            <span className={`flex size-6 items-center justify-center rounded-full text-xs ${
              done ? 'bg-brand-700 text-white' : active ? 'bg-brand-100 text-brand-800 ring-2 ring-brand-600' : 'bg-slate-200 text-slate-500'
            }`}>
              {done ? <Check className="size-3.5" /> : i + 1}
            </span>
            <span className={active || done ? 'text-slate-800' : 'text-slate-500'}>{s}</span>
            {i < steps.length - 1 && <span className="h-px w-6 bg-slate-300 sm:w-10" />}
          </li>
        );
      })}
    </ol>
  );
}

export default function BookAppointmentPage() {
  const { doctorId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { data: doctor, loading, error, refetch } = useFetch(() => api.get(`/doctors/${doctorId}`), [doctorId]);

  const [date, setDate] = useState(params.get('date') || '');
  const [time, setTime] = useState('');
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [slotsVersion, setSlotsVersion] = useState(0);
  const [booked, setBooked] = useState(null);

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const step = !date ? 1 : !time ? 2 : reason.trim().length < 3 ? 3 : 4;

  const confirm = async () => {
    if (reason.trim().length < 3) {
      setReasonError('Please describe your reason or symptoms (at least 3 characters)');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/appointments', { doctorId: doctor.id, date, slotTime: time, reason: reason.trim() });
      setBooked(unwrap(res));
      toast.success(res.data.message);
    } catch (err) {
      toast.error(getErrorMessage(err));
      if (err.response?.status === 409) {
        // "Slot already booked" or "you already have an appointment at this time"
        setTime('');
        setSlotsVersion((v) => v + 1);
      }
    } finally {
      setSubmitting(false);
    }
  };

  // ---------- Confirmation screen ----------
  if (booked) {
    return (
      <div className="mx-auto max-w-lg py-6">
        <Card className="p-8 text-center">
          <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-emerald-50">
            <CheckCircle2 className="size-9 text-emerald-600" aria-hidden />
          </div>
          <h1 className="mt-4 text-2xl font-semibold text-slate-900">Appointment confirmed</h1>
          <p className="mt-1 text-slate-500">Your appointment ID is</p>
          <p className="mt-1 text-3xl font-bold tracking-tight text-brand-700">#{booked.id}</p>
          <div className="mt-6 space-y-2 rounded-xl bg-slate-50 p-4 text-left text-sm">
            <p className="flex items-center gap-2"><Stethoscope className="size-4 text-slate-500" /> {booked.doctor.name} · {booked.doctor.specialization}</p>
            <p className="flex items-center gap-2"><CalendarClock className="size-4 text-slate-500" /> {formatDate(booked.date, 'EEEE, d MMMM yyyy')} at {formatTime(booked.slotTime)}</p>
            <p className="flex items-center gap-2"><IndianRupee className="size-4 text-slate-500" /> Consultation fee {formatCurrency(booked.consultationFee)} (pay at the clinic)</p>
          </div>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <Button variant="secondary" className="flex-1" onClick={() => navigate('/patient')}>Back to dashboard</Button>
            <Button className="flex-1" onClick={() => navigate(`/patient/appointments/${booked.id}`)}>View appointment</Button>
          </div>
        </Card>
      </div>
    );
  }

  // ---------- Booking form ----------
  return (
    <>
      <Link to={`/patient/doctors/${doctor.id}`} className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" /> Back to profile
      </Link>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight text-slate-900">Book an appointment</h1>
      <Steps current={step} />

      {!doctor.isAvailable ? (
        <Alert type="error" title="This doctor is not taking appointments right now">Please choose another doctor.</Alert>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-6">
            <Card>
              <CardHeader title="1. Pick a date" />
              <div className="p-5">
                <Calendar value={date} onChange={(d) => { setDate(d); setTime(''); }} weeklyOff={doctor.timings.weeklyOff} />
              </div>
            </Card>

            <Card>
              <CardHeader title="2. Pick a time" subtitle={date ? formatDate(date, 'EEEE, d MMMM') : 'Choose a date first'} />
              <div className="p-5">
                <SlotGrid doctorId={doctor.id} date={date} value={time} onChange={setTime} refreshKey={slotsVersion} />
              </div>
            </Card>

            <Card>
              <CardHeader title="3. Reason for visit" />
              <div className="p-5">
                <Textarea
                  label="Symptoms or reason"
                  required
                  rows={3}
                  maxLength={500}
                  value={reason}
                  error={reasonError}
                  hint={`${reason.length}/500`}
                  onChange={(e) => { setReason(e.target.value); setReasonError(''); }}
                  placeholder="e.g. Chest pain while climbing stairs for 2 weeks"
                />
              </div>
            </Card>
          </div>

          {/* Summary (sticky on desktop) */}
          <div>
            <Card className="lg:sticky lg:top-6">
              <CardHeader title="Booking summary" />
              <div className="space-y-4 p-5">
                <div className="flex items-center gap-3">
                  <Avatar name={doctor.name} />
                  <div>
                    <p className="font-semibold text-slate-900">{doctor.name}</p>
                    <Badge tone="teal">{doctor.specialization}</Badge>
                  </div>
                </div>
                <dl className="space-y-2 border-t border-slate-100 pt-4 text-sm">
                  <div className="flex justify-between"><dt className="text-slate-500">Date</dt><dd className="font-medium">{date ? formatDate(date, 'EEE, d MMM yyyy') : '-'}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Time</dt><dd className="font-medium">{time ? formatTime(time) : '-'}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Fee</dt><dd className="font-medium">{formatCurrency(doctor.consultationFee)}</dd></div>
                </dl>
                <Button size="lg" className="w-full" disabled={!date || !time} loading={submitting} onClick={confirm}>
                  Confirm booking
                </Button>
                <p className="text-center text-xs text-slate-500">Payment at the clinic. You can cancel or reschedule anytime before the visit.</p>
              </div>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
