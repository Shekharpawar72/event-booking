import { Queryable } from '../db/pool';
import { Category } from '../events/eventSchemas';
import { BookingStatus } from './bookingRules';

/** A booking as returned by the API, with a summary of its event for display. */
export interface Booking {
  id: number;
  userId: number;
  eventId: number;
  tickets: number;
  totalPrice: number;
  bookedAt: Date;
  status: BookingStatus;
  cancelledAt: Date | null;
  event: {
    id: number;
    code: string;
    name: string;
    venue: string;
    category: Category;
    dateTime: Date;
    ticketPrice: number;
  };
}

/** The fields needed to decide whether a booking can be cancelled. */
export interface BookingForCancel {
  id: number;
  userId: number;
  eventId: number;
  tickets: number;
  status: BookingStatus;
  eventDateTime: Date;
}

/** Data access for bookings. Methods that change seats are meant to run inside a transaction. */
export interface BookingRepository {
  create(input: { userId: number; eventId: number; tickets: number; totalPrice: number }): Promise<number>;
  findById(id: number): Promise<Booking | null>;
  findByUser(userId: number): Promise<Booking[]>;
  /** Locks the booking row so concurrent cancellations are processed one at a time. */
  findForCancelLocked(id: number): Promise<BookingForCancel | null>;
  markCancelled(id: number): Promise<void>;
}

const SELECT_BOOKING = `
  SELECT b.id, b.user_id AS "userId", b.event_id AS "eventId", b.tickets,
         b.total_price AS "totalPrice", b.booked_at AS "bookedAt", b.status, b.cancelled_at AS "cancelledAt",
         json_build_object(
           'id', e.id, 'code', e.code, 'name', e.name, 'venue', e.venue, 'category', e.category,
           'dateTime', e.date_time, 'ticketPrice', e.ticket_price
         ) AS event
  FROM bookings b JOIN events e ON e.id = b.event_id`;

/** json_build_object returns the date as a string and the price as a number; normalise to match Event. */
function hydrate(row: Booking & { event: { dateTime: string | Date; ticketPrice: number | string } }): Booking {
  return {
    ...row,
    event: { ...row.event, dateTime: new Date(row.event.dateTime), ticketPrice: Number(row.event.ticketPrice) },
  };
}

export class PgBookingRepository implements BookingRepository {
  constructor(private readonly db: Queryable) {}

  async create(input: { userId: number; eventId: number; tickets: number; totalPrice: number }): Promise<number> {
    const { rows } = await this.db.query(
      'INSERT INTO bookings (user_id, event_id, tickets, total_price) VALUES ($1, $2, $3, $4) RETURNING id',
      [input.userId, input.eventId, input.tickets, input.totalPrice],
    );
    return rows[0].id;
  }

  async findById(id: number): Promise<Booking | null> {
    const { rows } = await this.db.query(`${SELECT_BOOKING} WHERE b.id = $1`, [id]);
    return rows[0] ? hydrate(rows[0]) : null;
  }

  async findByUser(userId: number): Promise<Booking[]> {
    const { rows } = await this.db.query(`${SELECT_BOOKING} WHERE b.user_id = $1 ORDER BY b.booked_at DESC, b.id DESC`, [
      userId,
    ]);
    return rows.map(hydrate);
  }

  async findForCancelLocked(id: number): Promise<BookingForCancel | null> {
    const { rows } = await this.db.query(
      `SELECT b.id, b.user_id AS "userId", b.event_id AS "eventId", b.tickets, b.status, e.date_time AS "eventDateTime"
       FROM bookings b JOIN events e ON e.id = b.event_id
       WHERE b.id = $1
       FOR UPDATE OF b`,
      [id],
    );
    return rows[0] ?? null;
  }

  async markCancelled(id: number): Promise<void> {
    await this.db.query(`UPDATE bookings SET status = 'CANCELLED', cancelled_at = now() WHERE id = $1`, [id]);
  }
}
