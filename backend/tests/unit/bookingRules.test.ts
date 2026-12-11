import { assertCanBook, assertCanCancel, calculateTotalPrice } from '../../src/bookings/bookingRules';
import { ConflictError, ForbiddenError } from '../../src/errors';

const NOW = new Date('2030-01-01T12:00:00Z');
const LATER = new Date('2030-01-02T12:00:00Z');
const EARLIER = new Date('2029-12-31T12:00:00Z');

describe('calculateTotalPrice', () => {
  it('multiplies ticket price by number of tickets', () => {
    expect(calculateTotalPrice(49.5, 3)).toBe(148.5);
  });

  it('avoids floating-point errors by working in cents', () => {
    // 0.1 * 3 is 0.30000000000000004 in plain JS.
    expect(calculateTotalPrice(0.1, 3)).toBe(0.3);
    expect(calculateTotalPrice(19.99, 7)).toBe(139.93);
  });
});

describe('assertCanBook', () => {
  it('allows booking up to the seats available for a future event', () => {
    expect(() => assertCanBook({ dateTime: LATER, seatsAvailable: 5 }, 5, NOW)).not.toThrow();
  });

  it('rejects an event that starts now or earlier', () => {
    expect(() => assertCanBook({ dateTime: NOW, seatsAvailable: 5 }, 1, NOW)).toThrow(ConflictError);
    expect(() => assertCanBook({ dateTime: EARLIER, seatsAvailable: 5 }, 1, NOW)).toThrow(/already started/);
  });

  it('rejects a sold-out event', () => {
    expect(() => assertCanBook({ dateTime: LATER, seatsAvailable: 0 }, 1, NOW)).toThrow('This event is sold out');
  });

  it('rejects more tickets than seats, using singular wording for one seat', () => {
    expect(() => assertCanBook({ dateTime: LATER, seatsAvailable: 1 }, 2, NOW)).toThrow('Only 1 seat is available for this event');
    expect(() => assertCanBook({ dateTime: LATER, seatsAvailable: 3 }, 4, NOW)).toThrow('Only 3 seats are available for this event');
  });
});

describe('assertCanCancel', () => {
  const booking = { userId: 1, status: 'CONFIRMED' as const, eventDateTime: LATER };

  it('allows the owner to cancel a confirmed booking before the event', () => {
    expect(() => assertCanCancel(booking, 1, NOW)).not.toThrow();
  });

  it('rejects anyone who is not the owner', () => {
    expect(() => assertCanCancel(booking, 2, NOW)).toThrow(ForbiddenError);
  });

  it('rejects a booking that is already cancelled', () => {
    expect(() => assertCanCancel({ ...booking, status: 'CANCELLED' }, 1, NOW)).toThrow('This booking is already cancelled');
  });

  it('rejects once the event has started', () => {
    expect(() => assertCanCancel({ ...booking, eventDateTime: EARLIER }, 1, NOW)).toThrow(/already started/);
  });
});
