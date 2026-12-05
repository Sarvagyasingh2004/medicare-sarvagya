// Add / edit a medicine (pharmacist and admin).
//
//   <MedicineFormModal open medicine={null} onClose={...} onSaved={refetch} />   -> Add
//   <MedicineFormModal open medicine={m}    onClose={...} onSaved={refetch} />   -> Edit
//
// Same rules as the backend (medicines.schemas.js). The backend still checks
// everything, e.g. a duplicate name comes back as 409 and is shown on the field.
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import api, { getErrorMessage, getFieldErrors } from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { Button, Input, Modal, Textarea } from '../ui';

const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time

// Number inputs give '' when empty, and Number('') is 0 - so treat '' as
// "missing", otherwise an empty Price would quietly become ₹0.
const emptyToUndefined = (v) => (v === '' || v === null ? undefined : v);

const schema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120, 'Name is too long'),
  category: z.string().trim().min(2, 'Category is required').max(60, 'Category is too long'),
  description: z.string().trim().max(500, 'Keep it under 500 characters').optional(),
  price: z.preprocess(emptyToUndefined, z.coerce.number({ error: 'Enter a price' }).min(0, 'Price cannot be negative').max(1_000_000, 'Price is too high')),
  stock: z.preprocess(emptyToUndefined, z.coerce.number({ error: 'Enter the stock' }).int('Stock must be a whole number').min(0, 'Stock cannot be negative')),
  expiryDate: z.string().min(1, 'Expiry date is required'),
});

const EMPTY = { name: '', category: '', description: '', price: '', stock: '', expiryDate: '' };

export default function MedicineFormModal({ open, medicine, onClose, onSaved }) {
  const isEdit = Boolean(medicine);
  const categories = useFetch(() => api.get('/medicines/categories'), [], { enabled: open });
  const {
    register, handleSubmit, reset, setError, formState: { errors, isSubmitting, dirtyFields },
  } = useForm({ resolver: zodResolver(schema), defaultValues: EMPTY });

  // Fill the form each time it opens
  useEffect(() => {
    if (!open) return;
    reset(medicine ? {
      name: medicine.name,
      category: medicine.category,
      description: medicine.description ?? '',
      price: medicine.price,
      stock: medicine.stock,
      expiryDate: medicine.expiryDate,
    } : EMPTY);
  }, [open, medicine, reset]);

  const onSubmit = async (values) => {
    // New medicines can't already be expired. When editing, an old (expired)
    // date may stay as it is, but a changed date must be today or later.
    if ((!isEdit || dirtyFields.expiryDate) && values.expiryDate < today()) {
      setError('expiryDate', { message: 'Expiry date cannot be in the past' });
      return;
    }
    const body = { ...values, description: values.description || null };
    if (isEdit) {
      // Only send what changed. Stock changes go through "Restock" normally,
      // but a pharmacist may also correct a miscount here.
      Object.keys(body).forEach((k) => { if (!dirtyFields[k]) delete body[k]; });
      if (Object.keys(body).length === 0) { onClose(); return; }
    }
    try {
      const res = isEdit
        ? await api.patch(`/medicines/${medicine.id}`, body)
        : await api.post('/medicines', body);
      toast.success(res.data.message);
      onSaved?.(res.data.data);
      onClose();
    } catch (err) {
      const fields = getFieldErrors(err);
      Object.entries(fields).forEach(([field, message]) => setError(field, { message }));
      // 409 duplicate name has no field in the response -> show it on "name"
      if (err.response?.status === 409) setError('name', { message: getErrorMessage(err) });
      else if (!Object.keys(fields).length) toast.error(getErrorMessage(err));
    }
  };

  return (
    <Modal
      open={open}
      onClose={isSubmitting ? undefined : onClose}
      title={isEdit ? `Edit ${medicine.name}` : 'Add medicine'}
      description={isEdit ? 'Only the fields you change are saved.' : 'It appears in the patient pharmacy straight away.'}
      size="lg"
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
          <Button type="submit" form="medicine-form" loading={isSubmitting}>{isEdit ? 'Save changes' : 'Add medicine'}</Button>
        </>
      )}
    >
      <form id="medicine-form" noValidate onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Input label="Name" required placeholder="e.g. Paracetamol 500mg" error={errors.name?.message} {...register('name')} />
        </div>
        <div>
          <Input label="Category" required placeholder="Tablet, Syrup..." list="medicine-categories" error={errors.category?.message} {...register('category')} />
          {/* Suggest existing categories, but allow a new one */}
          <datalist id="medicine-categories">
            {(categories.data ?? []).map((c) => <option key={c.name} value={c.name} />)}
          </datalist>
        </div>
        <Input label="Expiry date" required type="date" min={isEdit ? undefined : today()} error={errors.expiryDate?.message} {...register('expiryDate')} />
        <Input label="Price per unit (₹)" required type="number" step="0.01" min="0" inputMode="decimal" error={errors.price?.message} {...register('price')} />
        <Input
          label={isEdit ? 'Stock (correction)' : 'Opening stock'}
          required type="number" min="0" step="1" inputMode="numeric"
          hint={isEdit ? 'To add new stock, use Restock instead.' : undefined}
          error={errors.stock?.message} {...register('stock')}
        />
        <div className="sm:col-span-2">
          <Textarea label="Description" placeholder="What it's used for" error={errors.description?.message} {...register('description')} />
        </div>
      </form>
    </Modal>
  );
}
