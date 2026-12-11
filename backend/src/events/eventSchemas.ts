import { z } from 'zod';

export const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;
export type Category = (typeof CATEGORIES)[number];

const categoryError = { error: `Category must be one of: ${CATEGORIES.join(', ')}` };

/** Event codes are trimmed and upper-cased so "rock-2030" and "ROCK-2030" count as the same code. */
const code = z
  .string({ error: 'Event code is required' })
  .trim()
  .min(1, { error: 'Event code is required' })
  .max(30, { error: 'Event code must be at most 30 characters' })
  .transform((value) => value.toUpperCase());

const futureDateTime = z
  .iso.datetime({ offset: true, error: 'Date and time must be an ISO 8601 date-time, e.g. 2030-06-15T19:30:00Z' })
  .transform((value) => new Date(value))
  .refine((date) => date.getTime() > Date.now(), { error: 'Event date and time must be in the future' });

export const createEventSchema = z.object({
  code,
  name: z.string({ error: 'Name is required' }).trim().min(1, { error: 'Name is required' }).max(150),
  venue: z.string({ error: 'Venue is required' }).trim().min(1, { error: 'Venue is required' }).max(150),
  category: z.enum(CATEGORIES, categoryError),
  dateTime: futureDateTime,
  ticketPrice: z
    .number({ error: 'Ticket price must be a number' })
    .nonnegative({ error: 'Ticket price cannot be negative' })
    .max(1_000_000, { error: 'Ticket price is too high' })
    .multipleOf(0.01, { error: 'Ticket price can have at most 2 decimal places' }),
  seatsAvailable: z
    .number({ error: 'Seats available must be a number' })
    .int({ error: 'Seats available must be a whole number' })
    .nonnegative({ error: 'Seats available cannot be negative' }),
});

/** For updates every field is optional, but at least one must be present. */
export const updateEventSchema = createEventSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, { error: 'Provide at least one field to update' });

/** Query-string values arrive as strings; empty strings mean "no filter". */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional());

const queryDate = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), { error: 'Dates must be valid, e.g. 2030-06-15' })
  .transform((value) => new Date(value));

const queryPrice = z.coerce
  .number({ error: 'Prices must be numbers' })
  .refine((n) => Number.isFinite(n), { error: 'Prices must be numbers' })
  .nonnegative({ error: 'Prices cannot be negative' });

export const searchEventsSchema = z
  .object({
    name: optional(z.string().trim()),
    venue: optional(z.string().trim()),
    category: optional(z.enum(CATEGORIES, categoryError)),
    dateFrom: optional(queryDate),
    dateTo: optional(queryDate),
    minPrice: optional(queryPrice),
    maxPrice: optional(queryPrice),
  })
  .refine((q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice, {
    error: 'Minimum price cannot be greater than maximum price',
    path: ['minPrice'],
  })
  .refine((q) => !q.dateFrom || !q.dateTo || q.dateFrom <= q.dateTo, {
    error: 'Start date cannot be after end date',
    path: ['dateFrom'],
  });

export const idParamSchema = z.coerce
  .number({ error: 'Id must be a positive whole number' })
  .int({ error: 'Id must be a positive whole number' })
  .positive({ error: 'Id must be a positive whole number' });

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type EventFilters = z.infer<typeof searchEventsSchema>;
