import type { AuthResponse, Booking, EventFilters, EventInput, EventItem } from './types';

/** Base URL of the API. Empty in development (Vite proxies /api); set VITE_API_URL in production. */
const BASE_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');
const TOKEN_KEY = 'frontrow.token';

/** An error returned by the API, carrying the HTTP status and the server's message. */
export class ApiError extends Error {
  readonly status: number;
  readonly details?: { field?: string; message: string }[];

  constructor(status: number, message: string, details?: { field?: string; message: string }[]) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const tokenStore = {
  get: (): string | null => {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set: (token: string | null) => {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* storage unavailable: the session just won't survive a reload */
    }
  },
};

/** Called when the server says our token is no longer valid, so the app can log the user out. */
let onUnauthorized: () => void = () => {};
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized();
    throw new ApiError(res.status, data?.error?.message ?? `Request failed (${res.status})`, data?.error?.details);
  }
  return data as T;
}

/** Drops empty filters and builds a query string. */
function toQuery(filters: EventFilters): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && String(value).trim() !== '') params.set(key, String(value).trim());
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}

export const api = {
  register: (input: { name: string; email: string; password: string }) =>
    request<AuthResponse>('POST', '/api/auth/register', input),
  login: (input: { email: string; password: string }) => request<AuthResponse>('POST', '/api/auth/login', input),

  listEvents: () => request<EventItem[]>('GET', '/api/events'),
  searchEvents: (filters: EventFilters) => request<EventItem[]>('GET', `/api/events/search${toQuery(filters)}`),
  createEvent: (input: EventInput) => request<EventItem>('POST', '/api/events', input),
  updateEvent: (id: number, input: Partial<EventInput>) => request<EventItem>('PUT', `/api/events/${id}`, input),
  deleteEvent: (id: number) => request<void>('DELETE', `/api/events/${id}`),
  addSeats: (id: number, seats: number) => request<EventItem>('POST', `/api/events/${id}/add-seats`, { seats }),

  bookTickets: (eventId: number, tickets: number) =>
    request<Booking>('POST', `/api/events/${eventId}/book`, { tickets }),
  myBookings: () => request<Booking[]>('GET', '/api/bookings/me'),
  cancelBooking: (bookingId: number) => request<Booking>('POST', `/api/bookings/${bookingId}/cancel`),
};
