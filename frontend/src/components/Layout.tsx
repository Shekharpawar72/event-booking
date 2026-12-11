import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
    isActive ? 'bg-ink text-paper' : 'text-ink-soft hover:bg-ink/5 hover:text-ink'
  }`;

/** Page chrome for logged-in users: header, navigation and the current page. */
export function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-line bg-paper/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
          <NavLink to="/" className="flex items-center gap-2" aria-label="Front Row home">
            <Logo />
            <span className="font-display text-2xl font-black tracking-tight uppercase">Front Row</span>
          </NavLink>
          <nav className="order-3 flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto" aria-label="Main">
            <NavLink to="/" end className={linkClass}>Events</NavLink>
            <NavLink to="/my-bookings" className={linkClass}>My bookings</NavLink>
            {isAdmin && <NavLink to="/admin" className={linkClass}>Admin</NavLink>}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-right text-sm leading-tight sm:block">
              <span className="block font-semibold">{user?.name}</span>
              <span className="eyebrow text-[10px]">{isAdmin ? 'Admin' : 'Member'}</span>
            </span>
            <button
              type="button"
              className="btn-ghost px-3.5 py-1.5"
              onClick={() => {
                logout();
                navigate('/login');
              }}
            >
              Log out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <Outlet />
      </main>
      <footer className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
        <div className="perforation mb-4" />
        <p className="eyebrow">Front Row · Admit one · Keep this stub</p>
      </footer>
    </div>
  );
}

export function Logo({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path fill="var(--color-stamp)" d="M3 8a2 2 0 0 1 2-2h22a2 2 0 0 1 2 2v4a4 4 0 0 0 0 8v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4a4 4 0 0 0 0-8z" />
      <path stroke="var(--color-paper)" strokeDasharray="2 2" strokeWidth="1.5" d="M21 8v16" />
    </svg>
  );
}

/** Centered message for empty lists, loading and errors. */
export function Notice({ title, children, tone = 'plain' }: { title: string; children?: React.ReactNode; tone?: 'plain' | 'error' }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : undefined}
      className={`rounded-2xl border-2 border-dashed px-6 py-14 text-center ${tone === 'error' ? 'border-stamp/50' : 'border-line'}`}
    >
      <p className="font-display text-2xl font-extrabold uppercase">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-sm text-ink-soft">{children}</div>}
    </div>
  );
}

export function PageHeader({ eyebrow, title, children }: { eyebrow: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="eyebrow mb-2">{eyebrow}</p>
        <h1 className="font-display text-5xl leading-[0.9] font-black tracking-tight uppercase sm:text-7xl">{title}</h1>
      </div>
      {children}
    </div>
  );
}
