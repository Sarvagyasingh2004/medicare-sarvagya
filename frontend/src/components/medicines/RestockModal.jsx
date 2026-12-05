// "Restock" dialog. The backend adds the quantity atomically
// (stock = stock + quantity), so two pharmacists restocking at the same time
// never overwrite each other.
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { PackagePlus } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import { Alert, Button, Input, Modal } from '../ui';

const QUICK = [10, 50, 100];

export default function RestockModal({ medicine, onClose, onSaved }) {
  const [qty, setQty] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { setQty(''); setError(''); }, [medicine]);
  if (!medicine) return null;

  const n = Number(qty);
  const submit = async (e) => {
    e.preventDefault();
    if (!Number.isInteger(n) || n < 1) return setError('Enter a whole number of at least 1');
    if (n > 100000) return setError('That is more than 100,000 units - please check the number');
    setBusy(true);
    try {
      const res = await api.post(`/medicines/${medicine.id}/restock`, { quantity: n });
      toast.success(res.data.message);
      onSaved?.(res.data.data);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  return (
    <Modal
      open
      onClose={busy ? undefined : onClose}
      title={`Restock ${medicine.name}`}
      description={`Current stock: ${medicine.stock}`}
      size="sm"
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" form="restock-form" icon={PackagePlus} loading={busy}>Add stock</Button>
        </>
      )}
    >
      <form id="restock-form" onSubmit={submit} noValidate className="space-y-3">
        {medicine.isExpired && (
          <Alert type="warning">This batch has expired. Update the expiry date (Edit) when the new batch arrives, or it still can't be sold.</Alert>
        )}
        <Input
          label="Units received" required autoFocus type="number" min="1" step="1" inputMode="numeric"
          value={qty} onChange={(e) => { setQty(e.target.value); setError(''); }} error={error}
          hint={Number.isInteger(n) && n > 0 ? `New stock will be ${medicine.stock + n}` : undefined}
        />
        <div className="flex gap-2">
          {QUICK.map((q) => (
            <button key={q} type="button" onClick={() => { setQty(String(q)); setError(''); }}
              className="rounded-full border border-slate-300 px-3 py-1 text-sm text-slate-700 hover:bg-slate-50">
              +{q}
            </button>
          ))}
        </div>
      </form>
    </Modal>
  );
}
