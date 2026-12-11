import { ConflictError, ForbiddenError } from '../errors';

/**
 * Pure business rules for bookings. No database or HTTP here, so they are easy to unit test.
 * `now` is a parameter so tests can control the clock.
 */

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

/** Total = ticket price × tickets, computed in whole cents to avoid floating-point drift. */
export function calculateTotalPrice(ticketPrice: number, tickets: number): number {
  return (Math.round(ticketPrice * 100) * tickets) / 100;
}

export function assertCanBook(
  event: { dateTime: Date; seatsAvailable: number },
  tickets: number,
  now: Date,
): void {
  if (event.dateTime.getTime() <= now.getTime()) {
    throw new ConflictError('This event has already started and can no longer be booked');
  }
  if (event.seatsAvailable === 0) {
    throw new ConflictError('This event is sold out');
  }
  if (tickets > event.seatsAvailable) {
    const seats = event.seatsAvailable === 1 ? '1 seat is' : `${event.seatsAvailable} seats are`;
    throw new ConflictError(`Only ${seats} available for this event`);
  }
}

export function assertCanCancel(
  booking: { userId: number; status: BookingStatus; eventDateTime: Date },
  callerId: number,
  now: Date,
): void {
  if (booking.userId !== callerId) {
    throw new ForbiddenError('You can only cancel your own bookings');
  }
  if (booking.status === 'CANCELLED') {
    throw new ConflictError('This booking is already cancelled');
  }
  if (booking.eventDateTime.getTime() <= now.getTime()) {
    throw new ConflictError('This event has already started, so the booking can no longer be cancelled');
  }
}
