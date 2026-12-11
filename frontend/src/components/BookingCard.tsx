import { useState } from 'react';
import type { Booking } from '../api/types';
import { canCancel } from '../lib/eventStatus';
import { CATEGORY_STYLE, dateParts, errorMessage, formatDate, formatDateTime, formatPrice, plural } from '../lib/format';

interface BookingCardProps {
  booking: Booking;
  onCancel: (bookingId: number) => Promise<void>;
  now?: Date;
  style?: React.CSSProperties;
}

/** One of the user's bookings, with a two-step Cancel while cancellation is still allowed. */
export function BookingCard({ booking, onCancel, now, style }: BookingCardProps) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { event } = booking;
  const cancelled = booking.status === 'CANCELLED';
  const cancellable = canCancel(booking, now);
  const isPast = new Date(event.dateTime).getTime() <= (now ?? new Date()).getTime();
  const { day, month } = dateParts(event.dateTime);

  async function cancel() {
    setBusy(true);
    setError(null);
    try {
      await onCancel(booking.id);
      setConfirming(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <article
      className={`ticket flex animate-rise flex-col gap-4 p-5 [--tear:50%] sm:flex-row sm:items-center ${cancelled ? 'opacity-70' : ''}`}
      style={style}
    >
      <div className="flex min-w-0 flex-1 gap-4">
        <div className="flex w-14 shrink-0 flex-col items-center rounded-lg border border-ink/15 py-1.5">
          <span className="font-display text-3xl leading-none font-black">{day}</span>
          <span className="font-mono text-[10px] font-semibold tracking-widest text-stamp">{month}</span>
        </div>
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${CATEGORY_STYLE[event.category].className}`}>
              {CATEGORY_STYLE[event.category].label}
            </span>
            <span className="font-mono text-[11px] text-ink-soft">Booking #{booking.id}</span>
          </div>
          <h3 className={`font-display text-2xl leading-tight font-extrabold uppercase ${cancelled ? 'line-through decoration-stamp decoration-2' : ''}`}>
            {event.name}
          </h3>
          <p className="truncate text-sm text-ink-soft">
            {event.venue} · {formatDateTime(event.dateTime)}
          </p>
          <p className="mt-1 text-xs text-ink-soft">Booked {formatDate(booking.bookedAt)}</p>
        </div>
      </div>

      <div className="flex shrink-0 flex-col gap-2 border-t-2 border-dashed border-line pt-4 sm:items-end sm:border-t-0 sm:border-l-2 sm:pt-0 sm:pl-6">
        <div className="flex items-center gap-3 sm:flex-col sm:items-end sm:gap-1">
          <span
            className={`-rotate-3 rounded border-2 px-2 py-0.5 font-mono text-[11px] font-bold tracking-widest uppercase ${
              cancelled ? 'border-stamp text-stamp' : isPast ? 'border-ink-soft text-ink-soft' : 'border-grass text-grass'
            }`}
          >
            {cancelled ? 'Cancelled' : isPast ? 'Attended' : 'Confirmed'}
          </span>
          <span className="text-sm text-ink-soft">{plural(booking.tickets, 'ticket')}</span>
          <span className="font-display text-xl font-extrabold">{formatPrice(booking.totalPrice)}</span>
        </div>

        {cancellable && !confirming && (
          <button type="button" className="btn-ghost px-4 py-1.5 text-xs" onClick={() => setConfirming(true)}>
            Cancel booking
          </button>
        )}
        {cancellable && confirming && (
          <div className="flex flex-col gap-2 sm:items-end">
            <p className="text-xs text-ink-soft">Return {plural(booking.tickets, 'ticket')}?</p>
            <div className="flex gap-2">
              <button type="button" className="btn-stamp px-4 py-1.5 text-xs" disabled={busy} onClick={cancel}>
                {busy ? 'Cancelling…' : 'Yes, cancel'}
              </button>
              <button type="button" className="btn-ghost px-4 py-1.5 text-xs" onClick={() => setConfirming(false)}>
                Keep it
              </button>
            </div>
          </div>
        )}
        {error && (
          <p role="alert" className="max-w-56 text-xs text-stamp-dark">
            {error}
          </p>
        )}
      </div>
    </article>
  );
}
