import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { api } from '../api/client';
import type { Booking, EventItem } from '../api/types';
import { AdminPage } from './AdminPage';
import { EventsPage } from './EventsPage';
import { MyBookingsPage } from './MyBookingsPage';

vi.mock('../api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/client')>();
  return {
    ...actual,
    api: {
      listEvents: vi.fn(),
      searchEvents: vi.fn(),
      bookTickets: vi.fn(),
      myBookings: vi.fn(),
      cancelBooking: vi.fn(),
      createEvent: vi.fn(),
      updateEvent: vi.fn(),
      deleteEvent: vi.fn(),
      addSeats: vi.fn(),
    },
  };
});

const EVENT: EventItem = {
  id: 1,
  code: 'ROCK',
  name: 'Rock Night',
  venue: 'Arena',
  category: 'concert',
  dateTime: '2099-02-01T19:00:00Z',
  ticketPrice: 100,
  seatsAvailable: 5,
};

const BOOKING: Booking = {
  id: 9,
  userId: 1,
  eventId: 1,
  tickets: 2,
  totalPrice: 200,
  bookedAt: '2098-12-01T10:00:00Z',
  status: 'CONFIRMED',
  cancelledAt: null,
  event: { id: 1, code: 'ROCK', name: 'Rock Night', venue: 'Arena', category: 'concert', dateTime: EVENT.dateTime, ticketPrice: 100 },
};

const inRouter = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

beforeEach(() => vi.clearAllMocks());

describe('EventsPage', () => {
  it('lists upcoming events and books tickets', async () => {
    vi.mocked(api.listEvents).mockResolvedValue([EVENT]);
    vi.mocked(api.bookTickets).mockResolvedValue(BOOKING);
    inRouter(<EventsPage />);

    await userEvent.click(await screen.findByRole('button', { name: /book tickets/i }));
    await userEvent.click(screen.getByRole('button', { name: /add a ticket/i }));
    await userEvent.click(screen.getByRole('button', { name: /confirm 2 tickets/i }));

    expect(api.bookTickets).toHaveBeenCalledWith(1, 2);
    expect(await screen.findByRole('status')).toHaveTextContent('2 tickets booked for Rock Night');
  });

  it('searches with the chosen category and name', async () => {
    vi.mocked(api.listEvents).mockResolvedValue([EVENT]);
    vi.mocked(api.searchEvents).mockResolvedValue([]);
    inRouter(<EventsPage />);
    await screen.findByText('Rock Night');

    await userEvent.type(screen.getByLabelText(/event name/i), 'jazz');
    await userEvent.click(screen.getByRole('button', { name: 'Theatre' }));

    expect(api.searchEvents).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'jazz', category: 'theatre' }));
    expect(await screen.findByText(/no matches/i)).toBeInTheDocument();
  });

  it('shows an error if events cannot be loaded', async () => {
    vi.mocked(api.listEvents).mockRejectedValue(new Error('Cannot reach the server.'));
    inRouter(<EventsPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.');
  });
});

describe('MyBookingsPage', () => {
  it('cancels a booking and shows it as cancelled', async () => {
    vi.mocked(api.myBookings).mockResolvedValue([BOOKING]);
    vi.mocked(api.cancelBooking).mockResolvedValue({ ...BOOKING, status: 'CANCELLED', cancelledAt: '2098-12-02T10:00:00Z' });
    inRouter(<MyBookingsPage />);

    await userEvent.click(await screen.findByRole('button', { name: /cancel booking/i }));
    await userEvent.click(screen.getByRole('button', { name: /yes, cancel/i }));

    expect(api.cancelBooking).toHaveBeenCalledWith(9);
    expect(await screen.findByText('Cancelled')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
  });

  it('shows an empty state when there are no bookings', async () => {
    vi.mocked(api.myBookings).mockResolvedValue([]);
    inRouter(<MyBookingsPage />);

    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
  });
});

describe('AdminPage', () => {
  it('adds seats to an event', async () => {
    vi.mocked(api.listEvents).mockResolvedValue([EVENT]);
    vi.mocked(api.addSeats).mockResolvedValue({ ...EVENT, seatsAvailable: 55 });
    inRouter(<AdminPage />);

    await userEvent.click(await screen.findByRole('button', { name: /add seats to rock night/i }));
    await userEvent.type(screen.getByLabelText(/seats to add/i), '50');
    await userEvent.click(screen.getByRole('button', { name: /^add seats$/i }));

    expect(api.addSeats).toHaveBeenCalledWith(1, 50);
    expect(await screen.findByText('55 seats')).toBeInTheDocument();
  });

  it('deletes an event after confirmation', async () => {
    vi.mocked(api.listEvents).mockResolvedValue([EVENT]);
    vi.mocked(api.deleteEvent).mockResolvedValue(undefined);
    inRouter(<AdminPage />);

    await userEvent.click(await screen.findByRole('button', { name: /delete rock night/i }));
    await userEvent.click(screen.getByRole('button', { name: /yes, delete/i }));

    expect(api.deleteEvent).toHaveBeenCalledWith(1);
    expect(await screen.findByRole('status')).toHaveTextContent('Deleted Rock Night');
  });

  it('edits an event and shows the server error for a duplicate code', async () => {
    vi.mocked(api.listEvents).mockResolvedValue([EVENT]);
    vi.mocked(api.updateEvent).mockRejectedValue(new Error('An event with code "JAZZ" already exists'));
    inRouter(<AdminPage />);

    await userEvent.click(await screen.findByRole('button', { name: /edit rock night/i }));
    const code = screen.getByLabelText(/event code/i);
    await userEvent.clear(code);
    await userEvent.type(code, 'JAZZ');
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }));

    expect(api.updateEvent).toHaveBeenCalledWith(1, expect.objectContaining({ code: 'JAZZ' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('already exists');
  });

  it('creates a new event', async () => {
    vi.mocked(api.listEvents).mockResolvedValue([]);
    vi.mocked(api.createEvent).mockResolvedValue({ ...EVENT, id: 2, code: 'NEW', name: 'New Show' });
    inRouter(<AdminPage />);

    await userEvent.click(await screen.findByRole('button', { name: /new event/i }));
    const form = screen.getByRole('button', { name: /create event/i }).closest('form')!;
    await userEvent.type(within(form).getByLabelText(/event code/i), 'NEW');
    await userEvent.type(within(form).getByLabelText(/^name/i), 'New Show');
    await userEvent.type(within(form).getByLabelText(/venue/i), 'Hall');
    await userEvent.type(within(form).getByLabelText(/date and time/i), '2099-01-01T10:00');
    await userEvent.type(within(form).getByLabelText(/ticket price/i), '10');
    await userEvent.type(within(form).getByLabelText(/seats/i), '20');
    await userEvent.click(screen.getByRole('button', { name: /create event/i }));

    expect(api.createEvent).toHaveBeenCalledWith(expect.objectContaining({ code: 'NEW', seatsAvailable: 20 }));
    expect(await screen.findByRole('status')).toHaveTextContent('Created New Show (NEW)');
  });
});
