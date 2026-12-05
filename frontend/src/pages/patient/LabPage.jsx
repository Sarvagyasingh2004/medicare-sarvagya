// Patient "Lab tests": my bookings (with report download) + the test
// catalogue to book from. /patient/lab?status=REPORT_READY opens the
// "Report ready" tab (used by the dashboard's "Download report" tile).
import { useState } from 'react';
import { FlaskConical, Clock } from 'lucide-react';
import api from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { formatCurrency } from '../../utils/format';
import LabBookingList from '../../components/lab/LabBookingList';
import BookLabModal from '../../components/lab/BookLabModal';
import { Button, Card, CardHeader, ErrorState, PageHeader, Skeleton } from '../../components/ui';

export default function PatientLabPage() {
  const [bookTest, setBookTest] = useState(undefined); // undefined = closed, null = no preset, id = preset
  const [refreshKey, setRefreshKey] = useState(0);
  const catalogue = useFetch(() => api.get('/lab-tests', { params: { limit: 50 } }), []);

  return (
    <>
      <PageHeader
        title="Lab tests"
        subtitle="Book tests at the hospital lab and download your reports."
        actions={<Button icon={FlaskConical} onClick={() => setBookTest(null)}>Book a test</Button>}
      />

      <LabBookingList
        showOrderedBy
        refreshKey={refreshKey}
        emptyMessage="Tests you book, or that your doctor orders, will appear here."
        emptyAction={<Button icon={FlaskConical} onClick={() => setBookTest(null)}>Book a test</Button>}
      />

      <Card className="mt-8">
        <CardHeader title="Tests offered" subtitle="Prices include sample collection" />
        {catalogue.error ? (
          <div className="p-5"><ErrorState message={catalogue.error} onRetry={catalogue.refetch} /></div>
        ) : catalogue.loading ? (
          <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28" />)}</div>
        ) : (
          <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4">
            {catalogue.data.map((t) => (
              <div key={t.id} className="flex flex-col rounded-lg border border-slate-200 p-4">
                <p className="font-medium text-slate-900">{t.name}</p>
                <p className="mt-1 line-clamp-2 flex-1 text-xs text-slate-500">{t.description}</p>
                <div className="mt-3 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-slate-800">{formatCurrency(t.price)}</p>
                    <p className="flex items-center gap-1 text-xs text-slate-400"><Clock className="size-3" aria-hidden />{t.turnaroundHours} h</p>
                  </div>
                  <Button size="sm" variant="soft" onClick={() => setBookTest(t.id)} aria-label={`Book ${t.name}`}>Book</Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <BookLabModal
        open={bookTest !== undefined}
        initialTestId={bookTest}
        onClose={() => setBookTest(undefined)}
        onBooked={() => setRefreshKey((k) => k + 1)}
      />
    </>
  );
}
