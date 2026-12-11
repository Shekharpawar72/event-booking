import { useState, type FormEvent } from 'react';
import { CATEGORIES, type EventInput } from '../api/types';
import { CATEGORY_STYLE, errorMessage, toLocalInputValue } from '../lib/format';

interface EventFormProps {
  initial?: EventInput;
  submitLabel: string;
  onSubmit: (input: EventInput) => Promise<void>;
  onCancel?: () => void;
}

const EMPTY = { code: '', name: '', venue: '', category: 'concert', dateTime: '', ticketPrice: '', seatsAvailable: '' };

/** Create/edit form for events (admin). Field values are kept as strings and converted on submit. */
export function EventForm({ initial, submitLabel, onSubmit, onCancel }: EventFormProps) {
  const [values, setValues] = useState(() =>
    initial
      ? {
          ...initial,
          dateTime: toLocalInputValue(initial.dateTime),
          ticketPrice: String(initial.ticketPrice),
          seatsAvailable: String(initial.seatsAvailable),
        }
      : EMPTY,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (key: keyof typeof EMPTY) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSubmit({
        code: values.code.trim(),
        name: values.name.trim(),
        venue: values.venue.trim(),
        category: values.category as EventInput['category'],
        // datetime-local is in the browser's time zone; the API stores UTC.
        dateTime: new Date(values.dateTime).toISOString(),
        ticketPrice: Number(values.ticketPrice),
        seatsAvailable: Number(values.seatsAvailable),
      });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const id = (name: string) => `event-${name}`;

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <div>
        <label className="field-label" htmlFor={id('code')}>Event code</label>
        <input id={id('code')} className="field font-mono uppercase" required maxLength={30} value={values.code} onChange={set('code')} placeholder="JAZZ-2030" />
      </div>
      <div>
        <label className="field-label" htmlFor={id('category')}>Category</label>
        <select id={id('category')} className="field" value={values.category} onChange={set('category')}>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{CATEGORY_STYLE[c].label}</option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className="field-label" htmlFor={id('name')}>Name</label>
        <input id={id('name')} className="field" required maxLength={150} value={values.name} onChange={set('name')} placeholder="Monsoon Jazz Sessions" />
      </div>
      <div className="sm:col-span-2">
        <label className="field-label" htmlFor={id('venue')}>Venue</label>
        <input id={id('venue')} className="field" required maxLength={150} value={values.venue} onChange={set('venue')} placeholder="Blue Frog, Pune" />
      </div>
      <div className="sm:col-span-2">
        <label className="field-label" htmlFor={id('dateTime')}>Date and time</label>
        <input id={id('dateTime')} type="datetime-local" className="field" required value={values.dateTime} onChange={set('dateTime')} />
      </div>
      <div>
        <label className="field-label" htmlFor={id('price')}>Ticket price (₹)</label>
        <input id={id('price')} type="number" min={0} step="0.01" className="field" required value={values.ticketPrice} onChange={set('ticketPrice')} />
      </div>
      <div>
        <label className="field-label" htmlFor={id('seats')}>Seats available</label>
        <input id={id('seats')} type="number" min={0} step={1} className="field" required value={values.seatsAvailable} onChange={set('seatsAvailable')} />
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-stamp/10 px-3 py-2 text-sm text-stamp-dark sm:col-span-2">
          {error}
        </p>
      )}
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" className="btn-stamp" disabled={busy}>
          {busy ? 'Saving…' : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn-ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
