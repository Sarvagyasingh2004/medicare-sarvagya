// Small display components: Card, Badge, StatusBadge, Avatar, StatCard, PageHeader.
import { useEffect } from 'react';
import { humanize, initials } from '../../utils/format';

export function Card({ className = '', children, ...props }) {
  return (
    <div className={`rounded-xl border border-slate-200 bg-white shadow-sm ${className}`} {...props}>
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
      <div>
        <h2 className="font-semibold text-slate-800">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

const TONES = {
  gray: 'bg-slate-100 text-slate-700 ring-slate-200',
  teal: 'bg-brand-50 text-brand-800 ring-brand-200',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  blue: 'bg-sky-50 text-sky-700 ring-sky-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  red: 'bg-rose-50 text-rose-700 ring-rose-200',
  purple: 'bg-violet-50 text-violet-700 ring-violet-200',
};

export function Badge({ tone = 'gray', children, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${TONES[tone]} ${className}`}>
      {children}
    </span>
  );
}

// Every status in the system -> a colour
const STATUS_TONE = {
  CONFIRMED: 'blue', COMPLETED: 'green', CANCELLED: 'gray', NO_SHOW: 'amber',
  PENDING: 'amber', DELIVERED: 'green',
  BOOKED: 'blue', SAMPLE_COLLECTED: 'purple', REPORT_READY: 'green',
  AVAILABLE: 'green', PARTIAL: 'amber', OUT_OF_STOCK: 'red', EXPIRED: 'red', DISCONTINUED: 'gray',
  LOW_STOCK: 'amber',
};

export function StatusBadge({ status }) {
  return <Badge tone={STATUS_TONE[status] ?? 'gray'}>{humanize(status)}</Badge>;
}

const AVATAR_SIZES = { sm: 'size-8 text-xs', md: 'size-10 text-sm', lg: 'size-14 text-lg', xl: 'size-20 text-2xl' };

/** Initial avatar (the task allows this instead of photos) */
export function Avatar({ name, size = 'md', className = '' }) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-800 ${AVATAR_SIZES[size]} ${className}`}
      aria-hidden
    >
      {initials(name)}
    </div>
  );
}

export function StatCard({ label, value, icon: Icon, tone = 'teal', hint }) {
  const iconTone = {
    teal: 'bg-brand-50 text-brand-700', blue: 'bg-sky-50 text-sky-700', amber: 'bg-amber-50 text-amber-700',
    green: 'bg-emerald-50 text-emerald-700', red: 'bg-rose-50 text-rose-700', purple: 'bg-violet-50 text-violet-700',
  }[tone];
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-slate-500">{label}</p>
          <p className="mt-1 truncate text-2xl font-semibold tracking-tight text-slate-900">{value}</p>
          {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
        </div>
        {Icon && (
          <div className={`rounded-lg p-2.5 ${iconTone}`}>
            <Icon className="size-5" aria-hidden />
          </div>
        )}
      </div>
    </Card>
  );
}

/** Page title + subtitle + buttons. Also sets the browser tab title
 *  ("Lab tests · MediCare"); pass `docTitle` when the heading is a greeting. */
export function PageHeader({ title, subtitle, actions, docTitle }) {
  const tabTitle = docTitle ?? (typeof title === 'string' ? title : null);
  useEffect(() => {
    if (tabTitle) document.title = `${tabTitle} · MediCare`;
  }, [tabTitle]);
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
