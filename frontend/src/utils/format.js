// Display helpers used across the app.
import { format, parseISO, isToday, isTomorrow, formatDistanceToNow } from 'date-fns';

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });

/** 1234.5 -> "₹1,234.50" */
export const formatCurrency = (n) => inr.format(Number(n || 0)).replace(/\.00$/, '');

/** '2026-12-08' -> '8 Dec 2026' (dates come from the API as 'YYYY-MM-DD') */
export function formatDate(value, pattern = 'd MMM yyyy') {
  if (!value) return '-';
  const d = typeof value === 'string' ? parseISO(value) : value;
  return format(d, pattern);
}

/** '2026-12-08' -> 'Today' / 'Tomorrow' / 'Tue, 8 Dec' */
export function formatFriendlyDate(value) {
  if (!value) return '-';
  const d = parseISO(value);
  if (isToday(d)) return 'Today';
  if (isTomorrow(d)) return 'Tomorrow';
  return format(d, 'EEE, d MMM');
}

/** '14:30' -> '2:30 PM' */
export function formatTime(hhmm) {
  if (!hhmm) return '-';
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${suffix}`;
}

/** ISO timestamp -> '3 hours ago' */
export const timeAgo = (iso) => (iso ? formatDistanceToNow(new Date(iso), { addSuffix: true }) : '-');

/** 'Dr. Arjun Rao' -> 'AR' (avatar initials, "Dr." ignored) */
export function initials(name = '') {
  return name
    .replace(/^Dr\.?\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

/** 'NO_SHOW' -> 'No-show', 'REPORT_READY' -> 'Report ready' */
export function humanize(status = '') {
  if (status === 'NO_SHOW') return 'No-show';
  const s = status.toLowerCase().replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** How we address someone: doctors -> "Dr. Rao", admins -> full name, others -> first name ("Priya") */
export function displayName(name = '', role) {
  if (role === 'ADMIN') return name;
  const parts = name.replace(/^Dr\.?\s+/i, '').trim().split(/\s+/);
  return /^Dr\.?\s/i.test(name) ? `Dr. ${parts[parts.length - 1]}` : parts[0];
}
