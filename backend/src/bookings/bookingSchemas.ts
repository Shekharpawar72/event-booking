import { z } from 'zod';

const TICKETS_ERROR = 'Tickets must be a whole number of at least 1';
const SEATS_ERROR = 'Seats must be a whole number of at least 1';

/** Strict: the JSON value must be a number (a string such as "2" is rejected), whole, and at least 1. */
export const bookTicketsSchema = z.object({
  tickets: z.number({ error: TICKETS_ERROR }).int({ error: TICKETS_ERROR }).min(1, { error: TICKETS_ERROR }),
});

export const addSeatsSchema = z.object({
  seats: z
    .number({ error: SEATS_ERROR })
    .int({ error: SEATS_ERROR })
    .min(1, { error: SEATS_ERROR })
    .max(100_000, { error: 'Seats cannot exceed 100000 at a time' }),
});
