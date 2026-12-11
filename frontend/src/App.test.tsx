import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from './App';
import { AuthProvider } from './auth/AuthContext';
import { api, ApiError, tokenStore } from './api/client';
import type { User } from './api/types';

vi.mock('./api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./api/client')>();
  return {
    ...actual,
    api: {
      login: vi.fn(),
      register: vi.fn(),
      listEvents: vi.fn().mockResolvedValue([]),
      searchEvents: vi.fn().mockResolvedValue([]),
      myBookings: vi.fn().mockResolvedValue([]),
    },
  };
});

const ALICE: User = { id: 1, name: 'Alice', email: 'alice@test.com', role: 'USER' };
const ADMIN: User = { id: 2, name: 'Ada', email: 'ada@test.com', role: 'ADMIN' };

function renderAt(path: string, user?: User) {
  if (user) {
    tokenStore.set('token');
    localStorage.setItem('frontrow.user', JSON.stringify(user));
  }
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('routing and auth', () => {
  it('sends visitors who are not logged in to the login page', async () => {
    renderAt('/my-bookings');
    expect(await screen.findByRole('heading', { name: /log in/i })).toBeInTheDocument();
  });

  it('logs in and shows the events page', async () => {
    vi.mocked(api.login).mockResolvedValue({ user: ALICE, token: 'jwt' });
    renderAt('/login');

    await userEvent.type(screen.getByLabelText(/email/i), 'alice@test.com');
    await userEvent.type(screen.getByLabelText(/password/i), 'alice-pass-123');
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));

    expect(api.login).toHaveBeenCalledWith({ email: 'alice@test.com', password: 'alice-pass-123' });
    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
    expect(tokenStore.get()).toBe('jwt');
  });

  it('shows the server message when login fails', async () => {
    vi.mocked(api.login).mockRejectedValue(new ApiError(401, 'Invalid email or password'));
    renderAt('/login');

    await userEvent.type(screen.getByLabelText(/email/i), 'alice@test.com');
    await userEvent.type(screen.getByLabelText(/password/i), 'wrong-pass');
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('hides the admin link and admin page from normal users', async () => {
    renderAt('/admin', ALICE);

    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /admin/i })).not.toBeInTheDocument();
  });

  it('shows the admin link to admins', async () => {
    renderAt('/', ADMIN);

    expect(await screen.findByRole('link', { name: /admin/i })).toBeInTheDocument();
  });
});
