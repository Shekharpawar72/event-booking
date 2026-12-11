import type { Category } from '../api/types';

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 });

export const formatPrice = (value: number) => money.format(value);

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

export const formatDateTime = (iso: string) => `${formatDate(iso)} · ${formatTime(iso)}`;

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Day-of-month and short month, for the big date block on tickets. */
export function dateParts(iso: string) {
  const d = new Date(iso);
  return {
    day: d.toLocaleDateString('en-IN', { day: '2-digit' }),
    month: d.toLocaleDateString('en-IN', { month: 'short' }).toUpperCase(),
  };
}

/** Converts an ISO string into the value a <input type="datetime-local"> expects, in local time. */
export function toLocalInputValue(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const CATEGORY_STYLE: Record<Category, { label: string; className: string }> = {
  concert: { label: 'Concert', className: 'bg-stamp text-white' },
  conference: { label: 'Conference', className: 'bg-teal text-white' },
  sports: { label: 'Sports', className: 'bg-mustard text-ink' },
  theatre: { label: 'Theatre', className: 'bg-plum text-white' },
};

/** Turns any thrown value into a message we can show to the user. */
export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong. Please try again.';
