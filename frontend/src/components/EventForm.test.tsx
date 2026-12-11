import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EventForm } from './EventForm';

describe('EventForm', () => {
  it('submits typed values for a new event', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<EventForm onSubmit={onSubmit} submitLabel="Create event" />);

    await userEvent.type(screen.getByLabelText(/event code/i), 'JAZZ-1');
    await userEvent.type(screen.getByLabelText(/^name/i), 'Jazz Night');
    await userEvent.type(screen.getByLabelText(/venue/i), 'Blue Hall');
    await userEvent.selectOptions(screen.getByLabelText(/category/i), 'theatre');
    await userEvent.type(screen.getByLabelText(/date and time/i), '2030-06-15T19:30');
    await userEvent.type(screen.getByLabelText(/ticket price/i), '25.5');
    await userEvent.type(screen.getByLabelText(/seats/i), '120');
    await userEvent.click(screen.getByRole('button', { name: 'Create event' }));

    expect(onSubmit).toHaveBeenCalledWith({
      code: 'JAZZ-1',
      name: 'Jazz Night',
      venue: 'Blue Hall',
      category: 'theatre',
      dateTime: new Date('2030-06-15T19:30').toISOString(),
      ticketPrice: 25.5,
      seatsAvailable: 120,
    });
  });

  it('shows the server error and keeps the form filled', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error('An event with code "JAZZ-1" already exists'));
    render(
      <EventForm
        onSubmit={onSubmit}
        submitLabel="Save"
        initial={{ code: 'JAZZ-1', name: 'Jazz', venue: 'Hall', category: 'concert', dateTime: '2030-06-15T19:30:00Z', ticketPrice: 10, seatsAvailable: 5 }}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('already exists');
    expect(screen.getByLabelText(/event code/i)).toHaveValue('JAZZ-1');
  });
});
