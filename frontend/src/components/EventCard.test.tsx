import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EventCard } from './EventCard';
import type { EventItem } from '../api/types';

const NOW = new Date('2030-01-01T12:00:00Z');

const event = (overrides: Partial<EventItem> = {}): EventItem => ({
  id: 7,
  code: 'ROCK-2030',
  name: 'Rock Night',
  venue: 'Arena One',
  category: 'concert',
  dateTime: '2030-02-01T19:00:00Z',
  ticketPrice: 49.5,
  seatsAvailable: 10,
  ...overrides,
});

describe('EventCard', () => {
  it('shows the event details', () => {
    render(<EventCard event={event()} now={NOW} onBook={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'Rock Night' })).toBeInTheDocument();
    expect(screen.getByText('Arena One')).toBeInTheDocument();
    expect(screen.getByText('ROCK-2030')).toBeInTheDocument();
    expect(screen.getByText(/10 seats left/i)).toBeInTheDocument();
  });

  it('disables the Book button when the event is sold out', () => {
    render(<EventCard event={event({ seatsAvailable: 0 })} now={NOW} onBook={vi.fn()} />);

    expect(screen.getByRole('button', { name: /sold out/i })).toBeDisabled();
  });

  it('disables the Book button when the event has already started', () => {
    render(<EventCard event={event({ dateTime: '2029-12-31T10:00:00Z' })} now={NOW} onBook={vi.fn()} />);

    expect(screen.getByRole('button', { name: /started/i })).toBeDisabled();
  });

  it('lets the user choose a number of tickets and see the total before booking', async () => {
    const onBook = vi.fn().mockResolvedValue(undefined);
    render(<EventCard event={event()} now={NOW} onBook={onBook} />);

    await userEvent.click(screen.getByRole('button', { name: /^book/i }));
    await userEvent.click(screen.getByRole('button', { name: /add a ticket/i }));
    await userEvent.click(screen.getByRole('button', { name: /add a ticket/i }));

    expect(screen.getByLabelText(/number of tickets/i)).toHaveValue(3);
    expect(screen.getByText(/148\.50/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /confirm 3 tickets/i }));
    expect(onBook).toHaveBeenCalledWith(expect.objectContaining({ id: 7 }), 3);
  });

  it('does not allow choosing more tickets than seats available', async () => {
    render(<EventCard event={event({ seatsAvailable: 2 })} now={NOW} onBook={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: /^book/i }));
    await userEvent.click(screen.getByRole('button', { name: /add a ticket/i }));

    expect(screen.getByLabelText(/number of tickets/i)).toHaveValue(2);
    expect(screen.getByRole('button', { name: /add a ticket/i })).toBeDisabled();
  });

  it('shows the server error if booking fails', async () => {
    const onBook = vi.fn().mockRejectedValue(new Error('Only 1 seat is available for this event'));
    render(<EventCard event={event()} now={NOW} onBook={onBook} />);

    await userEvent.click(screen.getByRole('button', { name: /^book/i }));
    await userEvent.click(screen.getByRole('button', { name: /confirm 1 ticket/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Only 1 seat is available for this event');
  });
});
