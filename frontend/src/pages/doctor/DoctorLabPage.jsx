// Doctor "Lab tests": tests this doctor ordered (from prescriptions or
// directly), their status and reports. "Order a test" for a seen patient.
import { useState } from 'react';
import { FlaskConical } from 'lucide-react';
import LabBookingList from '../../components/lab/LabBookingList';
import BookLabModal from '../../components/lab/BookLabModal';
import { Button, PageHeader } from '../../components/ui';

export default function DoctorLabPage() {
  const [open, setOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  return (
    <>
      <PageHeader
        title="Lab tests"
        subtitle="Tests you ordered for your patients. Open a report as soon as the lab uploads it."
        actions={<Button icon={FlaskConical} onClick={() => setOpen(true)}>Order a test</Button>}
      />
      <LabBookingList
        showPatient
        showOrderedBy={false}
        refreshKey={refreshKey}
        emptyMessage="Tests you add while writing a prescription, or order here, will appear in this list."
      />
      <BookLabModal open={open} onClose={() => setOpen(false)} onBooked={() => setRefreshKey((k) => k + 1)} />
    </>
  );
}
