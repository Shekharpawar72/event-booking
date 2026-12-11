import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api } from '../api/client';
import type { EventInput, EventItem } from '../api/types';
import { EventForm } from '../components/EventForm';
import { Notice, PageHeader } from '../components/Layout';
import { CATEGORY_STYLE, errorMessage, formatDateTime, formatPrice, plural } from '../lib/format';

/** Admin console: create events, and edit, delete or add seats to upcoming ones. */
export function AdminPage() {
  const [events, setEvents] = useState<EventItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  const load = useCallback(() => {
    api.listEvents().then(setEvents).catch((err) => setError(errorMessage(err)));
  }, []);
  useEffect(load, [load]);

  const replace = (updated: EventItem) => setEvents((list) => list?.map((e) => (e.id === updated.id ? updated : e)) ?? null);

  async function create(input: EventInput) {
    const created = await api.createEvent(input);
    setCreating(false);
    setFlash(`Created ${created.name} (${created.code}).`);
    load();
  }

  return (
    <>
      <PageHeader eyebrow="Box office" title="Manage events">
        {!creating && (
          <button type="button" className="btn-stamp" onClick={() => setCreating(true)}>
            + New event
          </button>
        )}
      </PageHeader>

      {flash && (
        <p role="status" className="mb-6 rounded-xl bg-grass/10 px-4 py-3 text-sm font-medium text-grass">
          {flash}
        </p>
      )}

      {creating && (
        <section className="mb-10 rounded-2xl border border-line bg-card p-5 animate-rise sm:p-7">
          <h2 className="mb-5 font-display text-3xl font-extrabold uppercase">New event</h2>
          <EventForm submitLabel="Create event" onSubmit={create} onCancel={() => setCreating(false)} />
        </section>
      )}

      {error ? (
        <Notice title="Couldn't load events" tone="error">{error}</Notice>
      ) : events === null ? (
        <Notice title="Loading events…" />
      ) : events.length === 0 ? (
        <Notice title="No upcoming events">Create one with the “New event” button.</Notice>
      ) : (
        <section aria-label="Upcoming events" className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
          {events.map((event) => (
            <AdminEventRow
              key={event.id}
              event={event}
              onUpdated={(e) => {
                replace(e);
                setFlash(`Saved changes to ${e.name}.`);
              }}
              onDeleted={() => {
                setEvents((list) => list?.filter((e) => e.id !== event.id) ?? null);
                setFlash(`Deleted ${event.name}.`);
              }}
            />
          ))}
        </section>
      )}
    </>
  );
}

type Mode = 'view' | 'edit' | 'seats' | 'delete';

function AdminEventRow({ event, onUpdated, onDeleted }: { event: EventItem; onUpdated: (e: EventItem) => void; onDeleted: () => void }) {
  const [mode, setMode] = useState<Mode>('view');
  const [seats, setSeats] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchTo = (m: Mode) => {
    setMode(m);
    setError(null);
  };

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const addSeats = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      onUpdated(await api.addSeats(event.id, Number(seats)));
      setSeats('');
      switchTo('view');
    });
  };

  const save = async (input: EventInput) => {
    onUpdated(await api.updateEvent(event.id, input));
    switchTo('view');
  };

  return (
    <article className="p-4 sm:p-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${CATEGORY_STYLE[event.category].className}`}>
              {CATEGORY_STYLE[event.category].label}
            </span>
            <span className="font-mono text-xs text-ink-soft">{event.code}</span>
          </div>
          <h3 className="mt-1 font-display text-2xl leading-tight font-extrabold uppercase">{event.name}</h3>
          <p className="text-sm text-ink-soft">
            {event.venue} · {formatDateTime(event.dateTime)}
          </p>
        </div>
        <div className="flex items-center gap-5 font-mono text-sm">
          <span>{formatPrice(event.ticketPrice)}</span>
          <span className={event.seatsAvailable === 0 ? 'font-semibold text-stamp' : ''}>{plural(event.seatsAvailable, 'seat')}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-ghost px-3 py-1.5 text-xs" aria-label={`Add seats to ${event.name}`} onClick={() => switchTo(mode === 'seats' ? 'view' : 'seats')}>
            Add seats
          </button>
          <button type="button" className="btn-ghost px-3 py-1.5 text-xs" aria-label={`Edit ${event.name}`} onClick={() => switchTo(mode === 'edit' ? 'view' : 'edit')}>
            Edit
          </button>
          <button type="button" className="btn-ghost px-3 py-1.5 text-xs hover:border-stamp hover:text-stamp" aria-label={`Delete ${event.name}`} onClick={() => switchTo('delete')}>
            Delete
          </button>
        </div>
      </div>

      {mode === 'seats' && (
        <form onSubmit={addSeats} className="mt-4 flex flex-wrap items-end gap-2 rounded-xl bg-paper p-4">
          <div>
            <label htmlFor={`seats-${event.id}`} className="field-label">Seats to add</label>
            <input id={`seats-${event.id}`} type="number" min={1} step={1} required className="field w-36" value={seats} onChange={(e) => setSeats(e.target.value)} />
          </div>
          <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Adding…' : 'Add seats'}</button>
          <button type="button" className="btn-ghost" onClick={() => switchTo('view')}>Cancel</button>
        </form>
      )}

      {mode === 'edit' && (
        <div className="mt-4 rounded-xl bg-paper p-4 sm:p-5">
          <EventForm initial={event} submitLabel="Save changes" onSubmit={save} onCancel={() => switchTo('view')} />
        </div>
      )}

      {mode === 'delete' && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-stamp/10 p-4">
          <p className="flex-1 text-sm">
            Delete <strong>{event.name}</strong>? Its bookings will be removed too. This can’t be undone.
          </p>
          <button type="button" className="btn-stamp" disabled={busy} onClick={() => run(async () => { await api.deleteEvent(event.id); onDeleted(); })}>
            {busy ? 'Deleting…' : 'Yes, delete'}
          </button>
          <button type="button" className="btn-ghost" onClick={() => switchTo('view')}>Keep it</button>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm text-stamp-dark">
          {error}
        </p>
      )}
    </article>
  );
}
