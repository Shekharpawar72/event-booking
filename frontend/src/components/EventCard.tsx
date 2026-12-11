import { useState } from 'react';
import type { EventItem } from '../api/types';
import { bookingAvailability } from '../lib/eventStatus';
import { CATEGORY_STYLE, dateParts, errorMessage, formatDateTime, formatPrice, plural } from '../lib/format';

interface EventCardProps {
  event: EventItem;
  onBook: (event: EventItem, tickets: number) => Promise<void>;
  /** Injected in tests; defaults to the current time. */
  now?: Date;
  style?: React.CSSProperties;
}

/** An upcoming event drawn as a ticket stub, with an inline ticket picker for booking. */
export function EventCard({ event, onBook, now, style }: EventCardProps) {
  const { canBook, reason } = bookingAvailability(event, now);
  const [picking, setPicking] = useState(false);
  const [tickets, setTickets] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const category = CATEGORY_STYLE[event.category];
  const { day, month } = dateParts(event.dateTime);
  const maxTickets = Math.max(1, Math.min(event.seatsAvailable, 20));
  const lowStock = canBook && event.seatsAvailable <= 10;

  const setCount = (n: number) => setTickets(Math.min(maxTickets, Math.max(1, Math.floor(n) || 1)));

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await onBook(event, tickets);
      setPicking(false);
      setTickets(1);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const bookLabel = reason === 'sold-out' ? 'Sold out' : reason === 'started' ? 'Already started' : 'Book tickets';

  return (
    <article className="ticket flex animate-rise flex-col" style={style}>
      <div className="flex gap-4 p-5 pb-4">
        <div className="flex w-14 shrink-0 flex-col items-center rounded-lg border border-ink/15 py-1.5 text-center">
          <span className="font-display text-3xl leading-none font-black">{day}</span>
          <span className="font-mono text-[10px] font-semibold tracking-widest text-stamp">{month}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${category.className}`}>{category.label}</span>
            <span className="font-mono text-[11px] text-ink-soft">{event.code}</span>
          </div>
          <h3 className="font-display text-[26px] leading-[1.05] font-extrabold tracking-tight uppercase">{event.name}</h3>
          <p className="mt-1.5 truncate text-sm text-ink-soft">{event.venue}</p>
          <p className="text-sm text-ink-soft">{formatDateTime(event.dateTime)}</p>
        </div>
      </div>

      {/* Perforated tear line with notches cut into both edges. */}
      <div className="tear mt-auto py-1" aria-hidden="true">
        <div className="perforation mx-5" />
      </div>

      <div className="flex items-center justify-between gap-3 p-5 pt-4">
        <div>
          <p className="font-display text-2xl leading-none font-extrabold">{formatPrice(event.ticketPrice)}</p>
          <p className={`mt-1 text-xs font-medium ${lowStock ? 'text-stamp' : 'text-ink-soft'}`}>
            {event.seatsAvailable > 0 ? `${plural(event.seatsAvailable, 'seat')} left` : 'No seats left'}
          </p>
        </div>
        {!picking && (
          <button type="button" className="btn-primary" disabled={!canBook} onClick={() => setPicking(true)}>
            {bookLabel}
          </button>
        )}
      </div>

      {picking && (
        <div className="mx-5 mb-5 rounded-xl bg-paper p-4">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor={`tickets-${event.id}`} className="field-label mb-0">
              Number of tickets
            </label>
            <div className="flex items-center gap-1.5">
              <button type="button" aria-label="Remove a ticket" className="btn-ghost size-9 p-0" disabled={tickets <= 1} onClick={() => setCount(tickets - 1)}>
                −
              </button>
              <input
                id={`tickets-${event.id}`}
                type="number"
                min={1}
                max={maxTickets}
                value={tickets}
                onChange={(e) => setCount(Number(e.target.value))}
                className="field w-16 [appearance:textfield] px-2 py-1.5 text-center font-mono [&::-webkit-inner-spin-button]:appearance-none"
              />
              <button type="button" aria-label="Add a ticket" className="btn-ghost size-9 p-0" disabled={tickets >= maxTickets} onClick={() => setCount(tickets + 1)}>
                +
              </button>
            </div>
          </div>
          <p className="mt-3 flex justify-between text-sm">
            <span className="text-ink-soft">Total</span>
            <span className="font-mono font-semibold">{formatPrice((Math.round(event.ticketPrice * 100) * tickets) / 100)}</span>
          </p>
          {error && (
            <p role="alert" className="mt-3 rounded-lg bg-stamp/10 px-3 py-2 text-sm text-stamp-dark">
              {error}
            </p>
          )}
          <div className="mt-4 flex gap-2">
            <button type="button" className="btn-stamp flex-1" disabled={busy} onClick={confirm}>
              {busy ? 'Booking…' : `Confirm ${plural(tickets, 'ticket')}`}
            </button>
            <button type="button" className="btn-ghost" onClick={() => { setPicking(false); setError(null); }}>
              Close
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
