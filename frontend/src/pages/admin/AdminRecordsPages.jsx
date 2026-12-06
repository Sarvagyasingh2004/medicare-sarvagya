// Admin record pages built from the shared lists:
//   /admin/appointments   every appointment, filter by doctor, cancel / reschedule
//   /admin/orders         every pharmacy order (deliver / cancel on the order page)
//   /admin/prescriptions  every prescription
// The backend shows the admin everything; the same endpoints scope the other roles.
import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { CalendarClock, XCircle } from 'lucide-react';
import api from '../../api/client';
import useFetch from '../../hooks/useFetch';
import AppointmentsTable from '../../components/appointments/AppointmentsTable';
import { useAppointmentActions } from '../../components/appointments/AppointmentActions';
import OrderList from '../../components/orders/OrderList';
import PrescriptionList from '../../components/prescriptions/PrescriptionList';
import { Button, PageHeader, Select } from '../../components/ui';

export function AdminAppointmentsPage() {
  const [doctorId, setDoctorId] = useState('');
  const doctors = useFetch(() => api.get('/admin/doctors', { params: { limit: 50 } }), []);
  // After cancel/reschedule, reload the table but keep its tab, filters and page
  const reloadTable = useRef(null);
  const actions = useAppointmentActions(() => reloadTable.current?.());

  return (
    <>
      <PageHeader
        title="Appointments"
        subtitle="Every booking in the hospital. Cancel or move a visit on a patient's behalf."
        actions={(
          <Select aria-label="Doctor" className="sm:w-64" value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
            <option value="">All doctors</option>
            {(doctors.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.name} · {d.specialization}</option>)}
          </Select>
        )}
      />
      <AppointmentsTable
        extraParams={doctorId ? { doctorId } : {}}
        renderActions={(a, refetch) => (a.canCancel ? (
          <div className="flex justify-end gap-1">
            <Button size="sm" variant="ghost" icon={CalendarClock} onClick={() => { reloadTable.current = refetch; actions.reschedule(a); }}>Move</Button>
            <Button size="sm" variant="ghost" icon={XCircle} className="text-rose-600 hover:bg-rose-50" onClick={() => { reloadTable.current = refetch; actions.cancel(a); }}>Cancel</Button>
          </div>
        ) : null)}
      />
      {actions.modals}
    </>
  );
}

export function AdminOrdersPage() {
  const [params] = useSearchParams();
  return (
    <>
      <PageHeader title="Pharmacy orders" subtitle="All patient orders. Open one to mark it delivered or cancel it (stock goes back)." />
      <OrderList basePath="/admin/orders" showPatient initialStatus={params.get('status') ?? ''} />
    </>
  );
}

export function AdminPrescriptionsPage() {
  return (
    <>
      <PageHeader title="Prescriptions" subtitle="Every prescription written in the hospital." />
      <PrescriptionList basePath="/admin/prescriptions" emptyMessage="Prescriptions appear here once doctors write them." />
    </>
  );
}
