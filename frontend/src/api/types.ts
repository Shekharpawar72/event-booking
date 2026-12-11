/** Shapes returned by the backend API. Dates arrive as ISO strings. */

export type Role = 'USER' | 'ADMIN';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;
export type Category = (typeof CATEGORIES)[number];

export interface EventItem {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: Category;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export type EventInput = Omit<EventItem, 'id'>;

export interface EventFilters {
  name?: string;
  venue?: string;
  category?: Category | '';
  dateFrom?: string;
  dateTo?: string;
  minPrice?: string;
  maxPrice?: string;
}

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface Booking {
  id: number;
  userId: number;
  eventId: number;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
  cancelledAt: string | null;
  event: Omit<EventItem, 'seatsAvailable'>;
}
