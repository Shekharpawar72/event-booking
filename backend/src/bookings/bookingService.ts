import { NotFoundError } from '../errors';
import { EventRepository } from '../events/eventRepository';
import { Booking, BookingRepository } from './bookingRepository';
import { assertCanBook, assertCanCancel, calculateTotalPrice } from './bookingRules';

/** Repositories bound to one database transaction. */
export interface TransactionalRepos {
  events: EventRepository;
  bookings: BookingRepository;
}

/** Runs `work` in a single transaction: everything commits together or nothing does. */
export type TransactionRunner = <T>(work: (repos: TransactionalRepos) => Promise<T>) => Promise<T>;

/**
 * Booking and cancellation. Both lock the affected row (SELECT ... FOR UPDATE) before checking the rules,
 * so concurrent requests for the same event or booking are handled one after another and seats can
 * never be oversold or returned twice.
 */
export class BookingService {
  constructor(
    private readonly inTransaction: TransactionRunner,
    private readonly bookings: BookingRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  book(userId: number, eventId: number, tickets: number): Promise<Booking> {
    return this.inTransaction(async ({ events, bookings }) => {
      const event = await events.findByIdForUpdate(eventId);
      if (!event) throw new NotFoundError(`Event ${eventId} not found`);

      assertCanBook(event, tickets, this.now());

      await events.adjustSeats(eventId, -tickets);
      const bookingId = await bookings.create({
        userId,
        eventId,
        tickets,
        totalPrice: calculateTotalPrice(event.ticketPrice, tickets),
      });
      return (await bookings.findById(bookingId))!;
    });
  }

  cancel(userId: number, bookingId: number): Promise<Booking> {
    return this.inTransaction(async ({ events, bookings }) => {
      const booking = await bookings.findForCancelLocked(bookingId);
      if (!booking) throw new NotFoundError(`Booking ${bookingId} not found`);

      assertCanCancel(booking, userId, this.now());

      await bookings.markCancelled(bookingId);
      await events.adjustSeats(booking.eventId, booking.tickets);
      return (await bookings.findById(bookingId))!;
    });
  }

  listForUser(userId: number): Promise<Booking[]> {
    return this.bookings.findByUser(userId);
  }
}
