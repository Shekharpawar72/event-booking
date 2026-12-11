import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { Booking } from '../api/types';
import { BookingCard } from '../components/BookingCard';
import { Notice, PageHeader } from '../components/Layout';
import { errorMessage, formatPrice } from '../lib/format';

/** The logged-in user's bookings, newest first, with Cancel where still allowed. */
export function MyBookingsPage() {
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.myBookings().then(setBookings).catch((err) => setError(errorMessage(err)));
  }, []);

  async function cancel(bookingId: number) {
    const updated = await api.cancelBooking(bookingId);
    setBookings((list) => list?.map((b) => (b.id === updated.id ? updated : b)) ?? null);
  }

  const active = bookings?.filter((b) => b.status === 'CONFIRMED') ?? [];
  const spent = active.reduce((sum, b) => sum + b.totalPrice, 0);

  return (
    <>
      <PageHeader eyebrow="Your stubs" title="My bookings">
        {bookings && bookings.length > 0 && (
          <dl className="flex gap-6 font-mono text-sm">
            <div>
              <dt className="eyebrow">Active</dt>
              <dd className="font-display text-3xl font-black">{active.length}</dd>
            </div>
            <div>
              <dt className="eyebrow">Tickets</dt>
              <dd className="font-display text-3xl font-black">{active.reduce((n, b) => n + b.tickets, 0)}</dd>
            </div>
            <div>
              <dt className="eyebrow">Total</dt>
              <dd className="font-display text-3xl font-black">{formatPrice(spent)}</dd>
            </div>
          </dl>
        )}
      </PageHeader>

      {error ? (
        <Notice title="Couldn't load bookings" tone="error">{error}</Notice>
      ) : bookings === null ? (
        <Notice title="Loading bookings…" />
      ) : bookings.length === 0 ? (
        <Notice title="No bookings yet">
          <Link to="/" className="font-semibold text-ink underline decoration-stamp decoration-2 underline-offset-4">Browse upcoming events</Link> and grab a seat.
        </Notice>
      ) : (
        <div className="grid gap-5">
          {bookings.map((booking, i) => (
            <BookingCard key={booking.id} booking={booking} onCancel={cancel} style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }} />
          ))}
        </div>
      )}
    </>
  );
}
