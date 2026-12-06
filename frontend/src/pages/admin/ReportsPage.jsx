// Admin "Reports": download data as CSV (opens in Excel / Google Sheets).
// The backend builds the file: UTF-8 with BOM so ₹ and names show correctly
// in Excel, and cells starting with = + - @ are neutralised (CSV injection).
import { useState } from 'react';
import toast from 'react-hot-toast';
import { CalendarDays, ShoppingBag, Users, Stethoscope, Download } from 'lucide-react';
import { downloadFile } from '../../utils/download';
import { Alert, Button, Card, Input, PageHeader } from '../../components/ui';

const REPORTS = [
  { key: 'appointments', title: 'Appointments', icon: CalendarDays, desc: 'Date, time, status, patient, doctor, department, fee and reason.', dated: true, dateHint: 'by appointment date' },
  { key: 'orders', title: 'Pharmacy orders', icon: ShoppingBag, desc: 'Order, patient, items, total, status and linked prescription.', dated: true, dateHint: 'by order date' },
  { key: 'patients', title: 'Patients', icon: Users, desc: 'Contact details, age, gender, blood group and visit count.', dated: false },
  { key: 'doctors', title: 'Doctors', icon: Stethoscope, desc: 'Specialization, fee, hours, rating and visit numbers.', dated: false },
];

function ReportCard({ report }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const download = async () => {
    if (from && to && from > to) return setError('"From" must be on or before "To"');
    setError('');
    setBusy(true);
    try {
      const qs = new URLSearchParams({ ...(from && { dateFrom: from }), ...(to && { dateTo: to }) }).toString();
      const name = await downloadFile(`/admin/export/${report.key}${qs ? `?${qs}` : ''}`, `medicare-${report.key}`);
      toast.success(`Downloaded ${name}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  return (
    <Card className="flex flex-col p-5">
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-brand-50 p-2.5 text-brand-700"><report.icon className="size-5" aria-hidden /></div>
        <div>
          <h2 className="font-semibold text-slate-900">{report.title}</h2>
          <p className="text-sm text-slate-500">{report.desc}</p>
        </div>
      </div>
      {report.dated && (
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Input label="From" type="date" value={from} onChange={(e) => { setFrom(e.target.value); setError(''); }} />
          <Input label="To" type="date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setError(''); }} />
          <p className="col-span-2 -mt-1 text-xs text-slate-400">Optional, {report.dateHint}. Leave empty for everything.</p>
        </div>
      )}
      {error && <Alert type="error" className="mt-3">{error}</Alert>}
      <div className="mt-auto pt-4">
        <Button className="w-full" variant="secondary" icon={Download} loading={busy} onClick={download}>Download CSV</Button>
      </div>
    </Card>
  );
}

export default function ReportsPage() {
  return (
    <>
      <PageHeader title="Reports" subtitle="Export hospital data as CSV files for Excel or Google Sheets." />
      <div className="grid gap-4 md:grid-cols-2">
        {REPORTS.map((r) => <ReportCard key={r.key} report={r} />)}
      </div>
    </>
  );
}
