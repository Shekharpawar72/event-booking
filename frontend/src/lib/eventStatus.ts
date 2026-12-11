import type { Booking, EventItem } from '../api/types';

export type UnavailableReason = 'sold-out' | 'started' | null;

/** Mirrors the backend rules so the UI can disable actions that would be rejected anyway. */
export function bookingAvailability(event: EventItem, now: Date = new Date()): { canBook: boolean; reason: UnavailableReason } {
  if (new Date(event.dateTime).getTime() <= now.getTime()) return { canBook: false, reason: 'started' };
  if (event.seatsAvailable <= 0) return { canBook: false, reason: 'sold-out' };
  return { canBook: true, reason: null };
}

/** A booking can be cancelled while it is confirmed and its event has not started. */
export function canCancel(booking: Booking, now: Date = new Date()): boolean {
  return booking.status === 'CONFIRMED' && new Date(booking.event.dateTime).getTime() > now.getTime();
}
