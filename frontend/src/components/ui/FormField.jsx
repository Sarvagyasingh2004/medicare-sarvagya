// Labelled form controls that show validation errors inline.
// They forward refs so react-hook-form's register() works:  <Input {...register('email')} />
import { forwardRef, useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

const base =
  'block w-full rounded-lg border bg-white px-3 text-sm text-slate-800 placeholder:text-slate-500 ' +
  'transition-colors focus:outline-none focus:ring-2 disabled:bg-slate-100 disabled:text-slate-500';
const ok = 'border-slate-300 focus:border-brand-600 focus:ring-brand-600/20';
const bad = 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20';

function Field({ id, label, error, hint, required, children }) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-slate-700">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs font-medium text-rose-600" role="alert">{error}</p>
      ) : hint ? (
        <p className="text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

export const Input = forwardRef(function Input({ label, error, hint, required, icon: Icon, className = '', ...props }, ref) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} hint={hint} required={required}>
      <div className="relative">
        {Icon && <Icon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" aria-hidden />}
        <input
          ref={ref}
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`${base} ${error ? bad : ok} h-10 ${Icon ? 'pl-9' : ''} ${className}`}
          {...props}
        />
      </div>
    </Field>
  );
});

export const PasswordInput = forwardRef(function PasswordInput({ label, error, hint, required, ...props }, ref) {
  const id = useId();
  const [show, setShow] = useState(false);
  return (
    <Field id={id} label={label} error={error} hint={hint} required={required}>
      <div className="relative">
        <input
          ref={ref}
          id={id}
          type={show ? 'text' : 'password'}
          aria-invalid={Boolean(error)}
          className={`${base} ${error ? bad : ok} h-10 pr-10`}
          {...props}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-500 hover:text-slate-600"
          aria-label={show ? 'Hide password' : 'Show password'}
        >
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
    </Field>
  );
});

export const Select = forwardRef(function Select({ label, error, hint, required, children, className = '', ...props }, ref) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} hint={hint} required={required}>
      <select ref={ref} id={id} aria-invalid={Boolean(error)} className={`${base} ${error ? bad : ok} h-10 ${className}`} {...props}>
        {children}
      </select>
    </Field>
  );
});

export const Textarea = forwardRef(function Textarea({ label, error, hint, required, rows = 3, ...props }, ref) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} hint={hint} required={required}>
      <textarea ref={ref} id={id} rows={rows} aria-invalid={Boolean(error)} className={`${base} ${error ? bad : ok} py-2`} {...props} />
    </Field>
  );
});
