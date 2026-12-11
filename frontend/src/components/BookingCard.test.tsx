import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BookingCard } from './BookingCard';
import type { Booking } from '../api/types';

const NOW = new Date('2030-01-01T12:00:00Z');

const booking = (overrides: Partial<Booking> = {}, eventDate = '2030-02-01T19:00:00Z'): Booking => ({
  id: 3,
  userId: 1,
  eventId: 7,
  tickets: 2,
  totalPrice: 99,
  bookedAt: '2029-12-20T10:00:00Z',
  status: 'CONFIRMED',
  cancelledAt: null,
  event: { id: 7, code: 'ROCK', name: 'Rock Night', venue: 'Arena', category: 'concert', dateTime: eventDate, ticketPrice: 49.5 },
  ...overrides,
});

describe('BookingCard', () => {
  it('shows the booking details', () => {
    render(<BookingCard booking={booking()} now={NOW} onCancel={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'Rock Night' })).toBeInTheDocument();
    expect(screen.getByText(/2 tickets/i)).toBeInTheDocument();
    expect(screen.getByText(/99\.00/)).toBeInTheDocument();
    expect(screen.getByText(/confirmed/i)).toBeInTheDocument();
  });

  it('cancels after the user confirms', async () => {
    const onCancel = vi.fn().mockResolvedValue(undefined);
    render(<BookingCard booking={booking()} now={NOW} onCancel={onCancel} />);

    await userEvent.click(screen.getByRole('button', { name: /^cancel booking/i }));
    await userEvent.click(screen.getByRole('button', { name: /yes, cancel/i }));

    expect(onCancel).toHaveBeenCalledWith(3);
  });

  it('has no Cancel button for a cancelled booking', () => {
    render(<BookingCard booking={booking({ status: 'CANCELLED', cancelledAt: '2029-12-21T10:00:00Z' })} now={NOW} onCancel={vi.fn()} />);

    expect(screen.queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();
    expect(screen.getByText(/cancelled/i)).toBeInTheDocument();
  });

  it('has no Cancel button once the event has started', () => {
    render(<BookingCard booking={booking({}, '2029-12-31T19:00:00Z')} now={NOW} onCancel={vi.fn()} />);

    expect(screen.queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();
  });
});
