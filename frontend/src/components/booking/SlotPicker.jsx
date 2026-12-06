// Calendar + live time slots. Used for booking AND rescheduling.
//
// - past dates, the doctor's weekly off and dates > 60 days ahead are disabled
// - slots come LIVE from GET /api/doctors/:id/slots?date=... every time the
//   date changes (booked / past slots are disabled)
// - `refreshKey` lets the parent force a reload (e.g. after a 409 "slot taken")
import { useMemo, useState } from 'react';
import {
  addDays, addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isAfter, isBefore,
  isSameDay, isSameMonth, parseISO, startOfDay, startOfMonth, startOfWeek, subMonths,
} from 'date-fns';
import { ChevronLeft, ChevronRight, CalendarX2, Sun, Sunset, Moon } from 'lucide-react';
import api from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { formatTime } from '../../utils/format';
import { EmptyState, ErrorState, Skeleton } from '../ui';

const MAX_DAYS_AHEAD = 60;
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function Calendar({ value, onChange, weeklyOff }) {
  const today = startOfDay(new Date());
  const maxDate = addDays(today, MAX_DAYS_AHEAD);
  const selected = value ? parseISO(value) : null;
  const [month, setMonth] = useState(startOfMonth(selected ?? today));

  const days = useMemo(
    () => eachDayOfInterval({ start: startOfWeek(startOfMonth(month)), end: endOfWeek(endOfMonth(month)) }),
    [month]
  );

  const isDisabled = (d) =>
    isBefore(d, today) || isAfter(d, maxDate) || (weeklyOff !== null && weeklyOff !== undefined && d.getDay() === weeklyOff);

  return (
    <div className="select-none">
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setMonth(subMonths(month, 1))}
          disabled={!isAfter(month, startOfMonth(today))}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
          aria-label="Previous month"
        >
          <ChevronLeft className="size-5" />
        </button>
        <p className="font-semibold text-slate-800">{format(month, 'MMMM yyyy')}</p>
        <button
          type="button"
          onClick={() => setMonth(addMonths(month, 1))}
          disabled={isAfter(addMonths(month, 1), maxDate)}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
          aria-label="Next month"
        >
          <ChevronRight className="size-5" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-slate-500">
        {WEEK.map((d) => <div key={d} className="py-1">{d}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {days.map((d) => {
          const disabled = isDisabled(d) || !isSameMonth(d, month);
          const active = selected && isSameDay(d, selected);
          const isToday = isSameDay(d, today);
          return (
            <button
              key={d.toISOString()}
              type="button"
              disabled={disabled}
              onClick={() => onChange(format(d, 'yyyy-MM-dd'))}
              aria-pressed={active}
              aria-label={format(d, 'EEEE d MMMM')}
              className={`relative h-10 rounded-lg text-sm transition ${
                !isSameMonth(d, month) ? 'invisible' : ''
              } ${
                active
                  ? 'bg-brand-700 font-semibold text-white shadow-sm'
                  : disabled
                    ? 'cursor-not-allowed text-slate-300 line-through decoration-slate-200'
                    : 'text-slate-700 hover:bg-brand-50 hover:text-brand-800'
              }`}
            >
              {format(d, 'd')}
              {isToday && !active && <span className="absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full bg-brand-600" />}
            </button>
          );
        })}
      </div>
      {weeklyOff !== null && weeklyOff !== undefined && (
        <p className="mt-3 text-xs text-slate-500">Closed on {WEEK[weeklyOff]}days · bookings open {MAX_DAYS_AHEAD} days ahead</p>
      )}
    </div>
  );
}

const PERIODS = [
  { key: 'morning', label: 'Morning', icon: Sun, test: (h) => h < 12 },
  { key: 'afternoon', label: 'Afternoon', icon: Sunset, test: (h) => h >= 12 && h < 17 },
  { key: 'evening', label: 'Evening', icon: Moon, test: (h) => h >= 17 },
];

export function SlotGrid({ doctorId, date, value, onChange, refreshKey = 0, currentSlot }) {
  const { data, loading, error, refetch } = useFetch(
    () => api.get(`/doctors/${doctorId}/slots`, { params: { date } }),
    [doctorId, date, refreshKey],
    { enabled: Boolean(date) }
  );

  if (!date) return <p className="text-sm text-slate-500">Pick a date to see available times.</p>;
  if (loading || !data) {
    return (
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-10" />)}
      </div>
    );
  }
  if (error) return <ErrorState message={error} onRetry={refetch} />;
  if (!data.isWorkingDay) return <EmptyState icon={CalendarX2} title="Doctor not available" message={data.message} />;
  if (data.availableCount === 0) {
    return <EmptyState icon={CalendarX2} title="Fully booked" message="All slots for this day are taken or have passed. Please pick another date." />;
  }

  return (
    <div className="space-y-4">
      {PERIODS.map((p) => {
        const slots = data.slots.filter((s) => p.test(Number(s.time.slice(0, 2))));
        if (!slots.length) return null;
        return (
          <div key={p.key}>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <p.icon className="size-3.5" aria-hidden /> {p.label}
            </p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {slots.map((s) => {
                const isCurrent = currentSlot && currentSlot.date === date && currentSlot.time === s.time;
                const disabled = s.status !== 'AVAILABLE';
                const active = value === s.time;
                return (
                  <button
                    key={s.time}
                    type="button"
                    disabled={disabled}
                    onClick={() => onChange(s.time)}
                    aria-pressed={active}
                    title={isCurrent ? 'Your current slot' : s.status === 'BOOKED' ? 'Already booked' : s.status === 'PAST' ? 'Time has passed' : 'Available'}
                    className={`h-10 rounded-lg border text-sm font-medium transition ${
                      active
                        ? 'border-brand-700 bg-brand-700 text-white shadow-sm'
                        : isCurrent
                          ? 'border-sky-300 bg-sky-50 text-sky-700'
                          : disabled
                            ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-300 line-through'
                            : 'border-slate-300 bg-white text-slate-700 hover:border-brand-600 hover:text-brand-700'
                    }`}
                  >
                    {formatTime(s.time)}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
      <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-500">
        <span className="flex items-center gap-1.5"><span className="size-3 rounded border border-slate-300 bg-white" /> Available</span>
        <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-brand-700" /> Selected</span>
        <span className="flex items-center gap-1.5"><span className="size-3 rounded border border-slate-200 bg-slate-50" /> Booked / passed</span>
      </div>
    </div>
  );
}
