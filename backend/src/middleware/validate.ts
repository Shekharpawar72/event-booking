import { z } from 'zod';
import { ValidationError } from '../errors';

/**
 * Parses `input` with a zod schema, returning typed data or throwing a ValidationError
 * listing every invalid field, e.g. `{ field: 'tickets', message: 'Tickets must be a whole number' }`.
 */
export function parseOrThrow<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join('.') || undefined,
      message: issue.message,
    }));
    throw new ValidationError(details[0]?.message ?? 'Invalid request', details);
  }
  return result.data;
}
