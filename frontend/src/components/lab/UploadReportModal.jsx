// Upload a lab report (admin / lab staff). PDF, PNG or JPG, max 5 MB -
// the same limits as the backend (config/uploads.js), checked here first
// so a wrong file is rejected instantly instead of after the upload.
import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Upload, FileCheck2 } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import { Alert, Button, Modal } from '../ui';

const ALLOWED = ['application/pdf', 'image/png', 'image/jpeg'];
const MAX_MB = 5;

export default function UploadReportModal({ booking, onClose, onUploaded }) {
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(null); // 0-100 while uploading
  const input = useRef(null);

  useEffect(() => { setFile(null); setError(''); setProgress(null); }, [booking]);
  if (!booking) return null;
  const busy = progress !== null;

  const pick = (f) => {
    setError('');
    if (!f) return setFile(null);
    if (!ALLOWED.includes(f.type)) { setFile(null); return setError('Report must be a PDF, PNG or JPG file'); }
    if (f.size > MAX_MB * 1024 * 1024) { setFile(null); return setError(`File is too large (max ${MAX_MB} MB)`); }
    return setFile(f);
  };

  const upload = async () => {
    if (!file) return setError('Choose the report file first');
    const form = new FormData();
    form.append('report', file); // field name the backend expects
    setProgress(0);
    try {
      await api.post(`/lab-bookings/${booking.id}/report`, form, {
        timeout: 60000,
        onUploadProgress: (e) => e.total && setProgress(Math.round((e.loaded / e.total) * 100)),
      });
      toast.success(`Report uploaded - ${booking.patient.name} can download it now`);
      onUploaded?.();
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setProgress(null);
    }
    return undefined;
  };

  return (
    <Modal
      open
      onClose={busy ? undefined : onClose}
      title="Upload report"
      description={`${booking.test.name} · ${booking.patient.name} · booking #${booking.id}`}
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button icon={Upload} loading={busy} onClick={upload}>{busy ? `Uploading ${progress}%` : 'Upload & mark ready'}</Button>
        </>
      )}
    >
      <div className="space-y-3">
        {error && <Alert type="error">{error}</Alert>}
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}
          className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 px-4 py-8 text-center hover:border-brand-500 hover:bg-brand-50/40"
        >
          {file ? <FileCheck2 className="size-8 text-emerald-600" aria-hidden /> : <Upload className="size-8 text-slate-400" aria-hidden />}
          <span className="text-sm font-medium text-slate-700">{file ? file.name : 'Click to choose a file, or drop it here'}</span>
          <span className="text-xs text-slate-500">{file ? `${(file.size / 1024).toFixed(0)} KB` : `PDF, PNG or JPG · max ${MAX_MB} MB`}</span>
        </button>
        <input
          ref={input} type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" className="hidden"
          aria-label="Report file" onChange={(e) => pick(e.target.files[0])}
        />
        {busy && (
          <div className="h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full bg-brand-600 transition-all" style={{ width: `${progress}%` }} />
          </div>
        )}
        <p className="text-xs text-slate-500">The patient and the ordering doctor can download it right after upload. Reports are never public links.</p>
      </div>
    </Modal>
  );
}
