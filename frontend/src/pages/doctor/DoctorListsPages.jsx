// Doctor's "Appointments" and "Prescriptions" list pages.
import { useNavigate } from 'react-router';
import { FilePlus2, FileText } from 'lucide-react';
import AppointmentsTable from '../../components/appointments/AppointmentsTable';
import PrescriptionList from '../../components/prescriptions/PrescriptionList';
import { Button, PageHeader } from '../../components/ui';

export function DoctorAppointmentsPage() {
  const navigate = useNavigate();
  return (
    <>
      <PageHeader title="My appointments" subtitle="Every patient booked with you - only your own patients are shown." />
      <AppointmentsTable
        showDoctor={false}
        renderActions={(a) =>
          a.prescriptionId ? (
            <Button size="sm" variant="soft" icon={FileText} onClick={() => navigate(`/doctor/prescriptions/${a.prescriptionId}`)}>Rx #{a.prescriptionId}</Button>
          ) : a.status === 'COMPLETED' ? (
            <Button size="sm" icon={FilePlus2} onClick={() => navigate(`/doctor/prescriptions/new?appointmentId=${a.id}`)}>Write Rx</Button>
          ) : null
        }
      />
    </>
  );
}

export function DoctorPrescriptionsPage() {
  return (
    <>
      <PageHeader title="Prescriptions" subtitle="Prescriptions you have written." />
      <PrescriptionList basePath="/doctor/prescriptions" showDoctor={false} emptyMessage="Complete a visit in your queue, then write its prescription." />
    </>
  );
}
