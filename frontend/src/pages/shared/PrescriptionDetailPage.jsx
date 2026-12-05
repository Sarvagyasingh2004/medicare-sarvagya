// One prescription (any role that may see it). Print button for everyone,
// Edit for the doctor, Order medicines for the patient.
import { Link, useNavigate, useParams } from 'react-router';
import { ArrowLeft, Pencil, Printer, ShoppingCart } from 'lucide-react';
import api from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '../../utils/format';
import PrescriptionView from '../../components/prescriptions/PrescriptionView';
import { Button, ErrorState, PageLoader } from '../../components/ui';

const BACK = {
  PATIENT: '/patient/prescriptions',
  DOCTOR: '/doctor/prescriptions',
  PHARMACIST: '/pharmacy/prescriptions',
  ADMIN: '/admin/prescriptions',
};

export default function PrescriptionDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: rx, loading, error, refetch } = useFetch(() => api.get(`/prescriptions/${id}`), [id]);

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const orderable = rx.medicines.some((m) => m.canOrder);

  return (
    <div className="mx-auto max-w-4xl">
      <div className="no-print mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link to={BACK[user.role]} className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-800">
          <ArrowLeft className="size-4" /> All prescriptions
        </Link>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={Printer} onClick={() => window.print()}>Print / Save PDF</Button>
          {user.role === 'DOCTOR' && (
            <Button variant="secondary" icon={Pencil} onClick={() => navigate(`/doctor/prescriptions/${rx.id}/edit`)}>Edit</Button>
          )}
          {user.role === 'PATIENT' && orderable && (
            <Button icon={ShoppingCart} onClick={() => navigate(`/patient/pharmacy/checkout?prescriptionId=${rx.id}`)}>
              Order medicines (~{formatCurrency(rx.estimatedTotal)})
            </Button>
          )}
        </div>
      </div>
      <PrescriptionView rx={rx} showAvailability={user.role !== 'DOCTOR'} />
    </div>
  );
}
