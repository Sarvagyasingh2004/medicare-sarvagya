// The prescription as a document - looks like a real Rx pad and prints
// cleanly (sidebar/buttons are hidden by the `no-print` class + print CSS).
// Shared by doctor, patient and pharmacist screens.
import { FlaskConical, ShieldAlert } from 'lucide-react';
import { formatDate, formatTime, humanize } from '../../utils/format';
import { StatusBadge } from '../ui';
import Logo from '../layout/Logo';

export default function PrescriptionView({ rx, showAvailability = false }) {
  const p = rx.patient;
  return (
    <article className="rounded-xl border border-slate-200 bg-white shadow-sm print:rounded-none print:border-0 print:shadow-none">
      {/* Letterhead */}
      <header className="flex flex-col gap-4 border-b-2 border-brand-700 px-6 py-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Logo />
          <p className="mt-2 text-xs text-slate-500">MediCare Hospital, Sector 62, Noida, UP · +91 120 400 0000</p>
        </div>
        <div className="text-left sm:text-right">
          <p className="text-lg font-semibold text-slate-900">{rx.doctor.name}</p>
          <p className="text-sm text-brand-700">{rx.doctor.specialization}</p>
          <p className="text-xs text-slate-500">{rx.doctor.qualifications}</p>
        </div>
      </header>

      {/* Patient + visit */}
      <section className="grid gap-4 border-b border-slate-100 px-6 py-4 text-sm sm:grid-cols-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-500">Patient</p>
          <p className="font-semibold text-slate-900">{p.name}</p>
          <p className="text-slate-600">
            {[p.age && `${p.age} yrs`, p.gender && humanize(p.gender), p.bloodGroup].filter(Boolean).join(' · ') || '-'}
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-500">Visit</p>
          <p className="text-slate-800">{formatDate(rx.appointment.date)}, {formatTime(rx.appointment.slotTime)}</p>
          <p className="line-clamp-2 text-slate-600">{rx.appointment.reason}</p>
        </div>
        <div className="sm:text-right">
          <p className="text-xs uppercase tracking-wide text-slate-500">Prescription</p>
          <h1 className="font-semibold text-slate-900">Rx #{rx.id}</h1>
          <p className="text-slate-600">{formatDate(rx.createdAt.slice(0, 10))}</p>
        </div>
        {p.allergies && (
          <p className="flex items-center gap-2 rounded-lg bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 sm:col-span-3">
            <ShieldAlert className="size-4" aria-hidden /> Allergies: {p.allergies}
          </p>
        )}
      </section>

      {/* Medicines */}
      <section className="px-6 py-5">
        <p className="mb-3 font-serif text-3xl font-bold italic leading-none text-brand-700" aria-hidden>℞</p>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Prescribed medicines">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
              <tr className="border-b border-slate-200">
                <th className="py-2 pr-3 font-medium">#</th>
                <th className="py-2 pr-3 font-medium">Medicine</th>
                <th className="py-2 pr-3 font-medium">Dose</th>
                <th className="py-2 pr-3 font-medium">Frequency</th>
                <th className="py-2 pr-3 font-medium">Duration</th>
                <th className="py-2 pr-3 font-medium">Qty</th>
                {showAvailability && <th className="no-print py-2 font-medium">Pharmacy</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rx.medicines.map((m, i) => (
                <tr key={m.id} className="align-top">
                  <td className="py-3 pr-3 text-slate-500">{i + 1}</td>
                  <td className="py-3 pr-3">
                    <p className="font-medium text-slate-900">{m.name}</p>
                    <p className="text-xs text-slate-500">{m.category}{m.instructions ? ` · ${m.instructions}` : ''}</p>
                  </td>
                  <td className="whitespace-nowrap py-3 pr-3 text-slate-700">{m.dose}</td>
                  <td className="whitespace-nowrap py-3 pr-3 text-slate-700">{m.frequency}</td>
                  <td className="whitespace-nowrap py-3 pr-3 text-slate-700">{m.duration}</td>
                  <td className="py-3 pr-3 text-slate-700">{m.quantity}</td>
                  {showAvailability && (
                    <td className="no-print py-3">
                      <StatusBadge status={m.availability} />
                      {m.availability === 'PARTIAL' && <p className="mt-1 text-xs text-amber-700">Only {m.stock} left</p>}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Advice */}
      {rx.notes && (
        <section className="border-t border-slate-100 px-6 py-4">
          <p className="text-xs uppercase tracking-wide text-slate-500">Diagnosis & advice</p>
          <p className="mt-1 whitespace-pre-line text-sm text-slate-700">{rx.notes}</p>
        </section>
      )}

      {/* Lab tests */}
      {rx.labTests.length > 0 && (
        <section className="border-t border-slate-100 px-6 py-4">
          <p className="mb-2 text-xs uppercase tracking-wide text-slate-500">Lab tests advised</p>
          <ul className="space-y-1.5">
            {rx.labTests.map((t) => (
              <li key={t.bookingId} className="flex items-center gap-2 text-sm">
                <FlaskConical className="size-4 text-violet-500" aria-hidden />
                <span className="text-slate-800">{t.name}</span>
                <span className="no-print"><StatusBadge status={t.status} /></span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="flex items-end justify-between border-t border-slate-100 px-6 py-5 text-xs text-slate-500">
        <p>Digitally generated by MediCare · valid without signature</p>
        <div className="text-right">
          <p className="font-serif text-base italic text-slate-700">{rx.doctor.name}</p>
          <p>{rx.doctor.specialization}</p>
        </div>
      </footer>
    </article>
  );
}
