import { bookingAvailability, canCancel } from './eventStatus';
import type { Booking, EventItem } from '../api/types';

const NOW = new Date('2030-01-01T12:00:00Z');

const event = (overrides: Partial<EventItem> = {}): EventItem => ({
  id: 1,
  code: 'ROCK',
  name: 'Rock Night',
  venue: 'Arena',
  category: 'concert',
  dateTime: '2030-02-01T19:00:00Z',
  ticketPrice: 50,
  seatsAvailable: 10,
  ...overrides,
});

describe('bookingAvailability', () => {
  it('is bookable when seats remain and the event is in the future', () => {
    expect(bookingAvailability(event(), NOW)).toEqual({ canBook: true, reason: null });
  });

  it('is sold out when no seats remain', () => {
    expect(bookingAvailability(event({ seatsAvailable: 0 }), NOW)).toEqual({ canBook: false, reason: 'sold-out' });
  });

  it('is closed once the event has started, even with seats left', () => {
    expect(bookingAvailability(event({ dateTime: '2030-01-01T12:00:00Z' }), NOW)).toEqual({
      canBook: false,
      reason: 'started',
    });
  });
});

describe('canCancel', () => {
  const booking = (status: Booking['status'], dateTime: string) =>
    ({ status, event: { dateTime } }) as Booking;

  it('allows cancelling a confirmed booking for a future event', () => {
    expect(canCancel(booking('CONFIRMED', '2030-02-01T00:00:00Z'), NOW)).toBe(true);
  });

  it('does not allow cancelling a cancelled booking', () => {
    expect(canCancel(booking('CANCELLED', '2030-02-01T00:00:00Z'), NOW)).toBe(false);
  });

  it('does not allow cancelling after the event has started', () => {
    expect(canCancel(booking('CONFIRMED', '2029-12-31T00:00:00Z'), NOW)).toBe(false);
  });
});
