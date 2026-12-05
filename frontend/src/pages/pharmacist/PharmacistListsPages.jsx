// Pharmacist "Orders" and "Prescriptions" pages (reuse the shared lists).
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import toast from 'react-hot-toast';
import { CheckCircle2 } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import OrderList from '../../components/orders/OrderList';
import PrescriptionList from '../../components/prescriptions/PrescriptionList';
import { Button, PageHeader } from '../../components/ui';

// Quick "Delivered" button on each pending row, so the counter doesn't
// have to open every order. Cancelling (which returns stock) is on the
// order page, behind a confirm dialog.
function DeliverButton({ order, onDone }) {
  const [busy, setBusy] = useState(false);
  if (order.status !== 'PENDING') return null;
  const deliver = async () => {
    setBusy(true);
    try {
      const res = await api.patch(`/orders/${order.id}/status`, { status: 'DELIVERED' });
      toast.success(res.data.message);
      onDone();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return <Button size="sm" icon={CheckCircle2} loading={busy} onClick={deliver}>Delivered</Button>;
}

export function PharmacistOrdersPage() {
  const [params] = useSearchParams();
  return (
    <>
      <PageHeader title="Orders" subtitle="Patient orders for pickup at the pharmacy counter. Stock was already reserved when the order was placed." />
      <OrderList
        basePath="/pharmacy/orders"
        showPatient
        initialStatus={params.get('status') ?? 'PENDING'}
        renderActions={(o, refetch) => <DeliverButton order={o} onDone={refetch} />}
      />
    </>
  );
}

export function PharmacistPrescriptionsPage() {
  return (
    <>
      <PageHeader title="Prescriptions" subtitle="All prescriptions, with live stock for each medicine - useful when a patient asks at the counter." />
      <PrescriptionList basePath="/pharmacy/prescriptions" emptyMessage="Prescriptions written by doctors will appear here." />
    </>
  );
}
