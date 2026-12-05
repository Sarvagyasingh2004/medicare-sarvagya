// Patient "My prescriptions" and "My orders" pages.
import { useNavigate } from 'react-router';
import { Pill } from 'lucide-react';
import PrescriptionList from '../../components/prescriptions/PrescriptionList';
import OrderList from '../../components/orders/OrderList';
import { Button, PageHeader } from '../../components/ui';

export function PatientPrescriptionsPage() {
  return (
    <>
      <PageHeader title="My prescriptions" subtitle="View, print or order the medicines from any prescription." />
      <PrescriptionList basePath="/patient/prescriptions" showPatient={false} emptyMessage="Prescriptions from your doctors will appear here after a visit." />
    </>
  );
}

export function PatientOrdersPage() {
  const navigate = useNavigate();
  return (
    <>
      <PageHeader
        title="My orders"
        subtitle="Medicine orders from the hospital pharmacy."
        actions={<Button icon={Pill} onClick={() => navigate('/patient/pharmacy')}>Order medicines</Button>}
      />
      <OrderList basePath="/patient/orders" />
    </>
  );
}
