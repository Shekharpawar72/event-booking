import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { EventFilters, EventItem } from '../api/types';
import { EventCard } from '../components/EventCard';
import { Notice, PageHeader } from '../components/Layout';
import { SearchFilters } from '../components/SearchFilters';
import { errorMessage, plural } from '../lib/format';

const hasFilters = (f: EventFilters) => Object.values(f).some((v) => v !== undefined && String(v).trim() !== '');

/** Home page: every upcoming event, with search/filter and booking. */
export function EventsPage() {
  const [events, setEvents] = useState<EventItem[] | null>(null);
  const [filters, setFilters] = useState<EventFilters>({});
  const [error, setError] = useState<string | null>(null);
  const [booked, setBooked] = useState<string | null>(null);

  const load = useCallback(async (f: EventFilters) => {
    setError(null);
    try {
      setEvents(await (hasFilters(f) ? api.searchEvents(f) : api.listEvents()));
    } catch (err) {
      setError(errorMessage(err));
      setEvents([]);
    }
  }, []);

  useEffect(() => {
    load(filters);
  }, [filters, load]);

  async function book(event: EventItem, tickets: number) {
    const booking = await api.bookTickets(event.id, tickets);
    setBooked(`${plural(booking.tickets, 'ticket')} booked for ${event.name}.`);
    // Show the new seat count straight away, then refresh from the server.
    setEvents((list) => list?.map((e) => (e.id === event.id ? { ...e, seatsAvailable: e.seatsAvailable - tickets } : e)) ?? null);
    load(filters);
  }

  return (
    <>
      <PageHeader eyebrow="Now booking" title="Upcoming events">
        {events && <p className="font-mono text-sm text-ink-soft">{plural(events.length, 'event')} {hasFilters(filters) ? 'match' : 'on sale'}</p>}
      </PageHeader>

      <SearchFilters onSearch={setFilters} />

      {booked && (
        <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-ink px-5 py-4 text-paper animate-rise">
          <p>
            <span className="mr-2 font-mono text-xs text-mustard">✓ BOOKED</span>
            {booked}
          </p>
          <div className="flex gap-2">
            <Link to="/my-bookings" className="btn bg-paper px-4 py-1.5 text-ink hover:bg-mustard">View my bookings</Link>
            <button type="button" className="btn px-3 py-1.5 text-paper/70 hover:text-paper" onClick={() => setBooked(null)} aria-label="Dismiss">✕</button>
          </div>
        </div>
      )}

      {error ? (
        <Notice title="Couldn't load events" tone="error">{error}</Notice>
      ) : events === null ? (
        <Notice title="Loading events…" />
      ) : events.length === 0 ? (
        <Notice title={hasFilters(filters) ? 'No matches' : 'Nothing on sale yet'}>
          {hasFilters(filters) ? 'Try widening your search or clearing some filters.' : 'Check back soon — new events are added regularly.'}
        </Notice>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event, i) => (
            <EventCard key={event.id} event={event} onBook={book} style={{ animationDelay: `${Math.min(i, 8) * 60}ms` }} />
          ))}
        </div>
      )}
    </>
  );
}
