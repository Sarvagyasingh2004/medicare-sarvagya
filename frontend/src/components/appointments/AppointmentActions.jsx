// Cancel / Reschedule / Review for an appointment, shared by the patient
// dashboard, My Appointments and the appointment detail page.
//
//   const actions = useAppointmentActions(refetch);
//   <Button onClick={() => actions.cancel(appt)}>Cancel</Button>
//   ...
//   {actions.modals}
import { useState } from 'react';
import toast from 'react-hot-toast';
import api, { getErrorMessage, unwrap } from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { formatDate, formatTime } from '../../utils/format';
import { Calendar, SlotGrid } from '../booking/SlotPicker';
import { Alert, Button, ConfirmDialog, Modal, PageLoader, StarRating, Textarea } from '../ui';

function RescheduleModal({ appointment, onClose, onDone }) {
  const { data: doctor, loading, error } = useFetch(() => api.get(`/doctors/${appointment.doctor.id}`), [appointment.doctor.id]);
  const [date, setDate] = useState(appointment.date);
  const [time, setTime] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const res = await api.patch(`/appointments/${appointment.id}/reschedule`, { date, slotTime: time });
      toast.success(`Moved to ${formatDate(date, 'EEE, d MMM')} at ${formatTime(time)}`);
      onDone(unwrap(res));
    } catch (err) {
      toast.error(getErrorMessage(err));
      if (err.response?.status === 409) {
        setTime('');
        setRefreshKey((k) => k + 1); // slot was just taken by someone else -> reload slots
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      size="lg"
      onClose={saving ? undefined : onClose}
      title="Reschedule appointment"
      description={`${appointment.doctor.name} · currently ${formatDate(appointment.date)} at ${formatTime(appointment.slotTime)}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Keep current time</Button>
          <Button onClick={save} loading={saving} disabled={!date || !time}>
            {time ? `Move to ${formatDate(date, 'd MMM')}, ${formatTime(time)}` : 'Pick a new slot'}
          </Button>
        </>
      }
    >
      {loading ? (
        <PageLoader />
      ) : error ? (
        <Alert type="error" title="Can't reschedule with this doctor right now">{error}. You can cancel and book another doctor.</Alert>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          <Calendar value={date} onChange={(d) => { setDate(d); setTime(''); }} weeklyOff={doctor.timings.weeklyOff} />
          <SlotGrid
            doctorId={doctor.id}
            date={date}
            value={time}
            onChange={setTime}
            refreshKey={refreshKey}
            currentSlot={{ date: appointment.date, time: appointment.slotTime }}
          />
        </div>
      )}
    </Modal>
  );
}

function ReviewModal({ appointment, onClose, onDone }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const res = await api.post('/reviews', { appointmentId: appointment.id, rating, comment: comment.trim() || null });
      toast.success(res.data.message);
      onDone();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={saving ? undefined : onClose}
      title={`Rate your visit with ${appointment.doctor.name}`}
      description={`${formatDate(appointment.date)} · ${appointment.reason ?? ''}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Not now</Button>
          <Button onClick={save} loading={saving} disabled={!rating}>Submit review</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-col items-center gap-2 py-2">
          <StarRating value={rating} onChange={setRating} size="lg" />
          <p className="text-sm text-slate-500">
            {['Tap a star to rate', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'][rating]}
          </p>
        </div>
        <Textarea
          label="Comment (optional)"
          rows={3}
          maxLength={500}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="How was the consultation?"
        />
      </div>
    </Modal>
  );
}

export function useAppointmentActions(onChanged) {
  const [toCancel, setToCancel] = useState(null);
  const [toReschedule, setToReschedule] = useState(null);
  const [toReview, setToReview] = useState(null);
  const [busy, setBusy] = useState(false);

  const confirmCancel = async () => {
    setBusy(true);
    try {
      await api.patch(`/appointments/${toCancel.id}/cancel`);
      toast.success('Appointment cancelled. The slot is free for others now.');
      setToCancel(null);
      onChanged?.();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const modals = (
    <>
      <ConfirmDialog
        open={Boolean(toCancel)}
        danger
        loading={busy}
        title="Cancel this appointment?"
        message={toCancel && `${toCancel.doctor.name} on ${formatDate(toCancel.date)} at ${formatTime(toCancel.slotTime)}. This can't be undone, but you can book again anytime.`}
        confirmLabel="Yes, cancel it"
        onConfirm={confirmCancel}
        onClose={() => setToCancel(null)}
      />
      {toReschedule && (
        <RescheduleModal
          appointment={toReschedule}
          onClose={() => setToReschedule(null)}
          onDone={() => { setToReschedule(null); onChanged?.(); }}
        />
      )}
      {toReview && (
        <ReviewModal
          appointment={toReview}
          onClose={() => setToReview(null)}
          onDone={() => { setToReview(null); onChanged?.(); }}
        />
      )}
    </>
  );

  return { cancel: setToCancel, reschedule: setToReschedule, review: setToReview, modals };
}
