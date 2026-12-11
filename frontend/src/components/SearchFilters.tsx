import { useState, type FormEvent } from 'react';
import { CATEGORIES, type Category, type EventFilters } from '../api/types';
import { CATEGORY_STYLE } from '../lib/format';

interface SearchFiltersProps {
  onSearch: (filters: EventFilters) => void;
}

const EMPTY: EventFilters = { name: '', venue: '', category: '', dateFrom: '', dateTo: '', minPrice: '', maxPrice: '' };

/** Name/venue/date/price filters plus category chips. Chips apply immediately; the rest on submit. */
export function SearchFilters({ onSearch }: SearchFiltersProps) {
  const [filters, setFilters] = useState<EventFilters>(EMPTY);
  const [open, setOpen] = useState(false);

  const set = (key: keyof EventFilters) => (e: { target: { value: string } }) =>
    setFilters((f) => ({ ...f, [key]: e.target.value }));

  // Date inputs give "YYYY-MM-DD"; make the range cover whole days in the user's time zone.
  const toApi = (f: EventFilters): EventFilters => ({
    ...f,
    dateFrom: f.dateFrom ? new Date(`${f.dateFrom}T00:00:00`).toISOString() : '',
    dateTo: f.dateTo ? new Date(`${f.dateTo}T23:59:59.999`).toISOString() : '',
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    onSearch(toApi(filters));
  }

  function pickCategory(category: Category | '') {
    const next = { ...filters, category };
    setFilters(next);
    onSearch(toApi(next));
  }

  function clear() {
    setFilters(EMPTY);
    onSearch({});
  }

  const advancedCount = [filters.venue, filters.dateFrom, filters.dateTo, filters.minPrice, filters.maxPrice].filter(Boolean).length;

  return (
    <form onSubmit={submit} className="mb-8 rounded-2xl border border-line bg-card/70 p-4 sm:p-5" role="search" aria-label="Search events">
      <div className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="search-name" className="sr-only">Event name</label>
        <input id="search-name" className="field flex-1" placeholder="Search by event name…" value={filters.name} onChange={set('name')} />
        <div className="flex gap-2">
          <button type="button" className="btn-ghost" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            More filters{advancedCount > 0 && <span className="rounded-full bg-stamp px-1.5 text-[11px] text-white">{advancedCount}</span>}
          </button>
          <button type="submit" className="btn-primary">Search</button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Category">
        {(['', ...CATEGORIES] as const).map((c) => {
          const active = filters.category === c;
          return (
            <button
              key={c || 'all'}
              type="button"
              aria-pressed={active}
              onClick={() => pickCategory(c)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                active ? (c ? `${CATEGORY_STYLE[c].className} border-transparent` : 'border-ink bg-ink text-paper') : 'border-line text-ink-soft hover:border-ink hover:text-ink'
              }`}
            >
              {c ? CATEGORY_STYLE[c].label : 'All'}
            </button>
          );
        })}
      </div>

      {open && (
        <div className="mt-4 grid gap-4 border-t border-line pt-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-1">
            <label htmlFor="search-venue" className="field-label">Venue</label>
            <input id="search-venue" className="field" placeholder="Any venue" value={filters.venue} onChange={set('venue')} />
          </div>
          <div>
            <label htmlFor="search-from" className="field-label">From date</label>
            <input id="search-from" type="date" className="field" value={filters.dateFrom} onChange={set('dateFrom')} />
          </div>
          <div>
            <label htmlFor="search-to" className="field-label">To date</label>
            <input id="search-to" type="date" className="field" value={filters.dateTo} onChange={set('dateTo')} />
          </div>
          <div>
            <label htmlFor="search-min" className="field-label">Min price (₹)</label>
            <input id="search-min" type="number" min={0} className="field" value={filters.minPrice} onChange={set('minPrice')} />
          </div>
          <div>
            <label htmlFor="search-max" className="field-label">Max price (₹)</label>
            <input id="search-max" type="number" min={0} className="field" value={filters.maxPrice} onChange={set('maxPrice')} />
          </div>
          <div className="flex gap-2 sm:col-span-2 lg:col-span-5">
            <button type="submit" className="btn-primary">Apply filters</button>
            <button type="button" className="btn-ghost" onClick={clear}>Clear all</button>
          </div>
        </div>
      )}
    </form>
  );
}
