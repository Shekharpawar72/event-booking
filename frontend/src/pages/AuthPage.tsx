import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Logo } from '../components/Layout';
import { errorMessage } from '../lib/format';

/** Login and registration share one layout; `mode` picks the form. */
export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isLogin = mode === 'login';
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  if (user) return <Navigate to={from} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (isLogin) await login(email, password);
      else await register(name, email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      {/* Poster side */}
      <aside className="relative hidden overflow-hidden bg-ink p-12 text-paper lg:flex lg:flex-col">
        <div className="flex items-center gap-2">
          <Logo />
          <span className="font-display text-2xl font-black uppercase">Front Row</span>
        </div>
        <div className="my-auto">
          <p className="eyebrow mb-6 text-mustard">Concerts · Conferences · Sports · Theatre</p>
          <p className="font-display text-[clamp(4rem,8vw,8.5rem)] leading-[0.82] font-black uppercase">
            Your seat
            <br />
            <span className="text-stamp">is waiting.</span>
          </p>
        </div>
        <div className="perforation opacity-30" />
        <p className="mt-4 font-mono text-xs text-paper/60">ADMIT ONE · NO. 000{isLogin ? '421' : '777'} · KEEP THIS STUB</p>
        <div aria-hidden="true" className="absolute -right-24 -bottom-24 size-96 rounded-full border-[40px] border-stamp/20" />
      </aside>

      {/* Form side */}
      <main className="flex items-center justify-center px-4 py-12 sm:px-10">
        <div className="w-full max-w-md animate-rise">
          <div className="mb-8 flex items-center gap-2 lg:hidden">
            <Logo />
            <span className="font-display text-2xl font-black uppercase">Front Row</span>
          </div>
          <p className="eyebrow mb-2">{isLogin ? 'Welcome back' : 'New here'}</p>
          <h1 className="font-display text-6xl leading-none font-black uppercase">{isLogin ? 'Log in' : 'Sign up'}</h1>
          <p className="mt-3 text-ink-soft">
            {isLogin ? 'Pick up where you left off and grab your tickets.' : 'Create an account to start booking events.'}
          </p>

          <form onSubmit={submit} className="mt-8 space-y-4">
            {!isLogin && (
              <div>
                <label htmlFor="name" className="field-label">Name</label>
                <input id="name" className="field" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
            )}
            <div>
              <label htmlFor="email" className="field-label">Email</label>
              <input id="email" type="email" className="field" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label htmlFor="password" className="field-label">Password</label>
              <input
                id="password"
                type="password"
                className="field"
                required
                minLength={isLogin ? undefined : 8}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              {!isLogin && <p className="mt-1.5 text-xs text-ink-soft">At least 8 characters.</p>}
            </div>
            {error && (
              <p role="alert" className="rounded-lg bg-stamp/10 px-3 py-2 text-sm text-stamp-dark">
                {error}
              </p>
            )}
            <button type="submit" className="btn-stamp w-full py-3 text-base" disabled={busy}>
              {busy ? 'Please wait…' : isLogin ? 'Log in' : 'Create account'}
            </button>
          </form>

          <p className="mt-6 text-sm text-ink-soft">
            {isLogin ? 'No account yet? ' : 'Already have an account? '}
            <Link to={isLogin ? '/register' : '/login'} state={location.state} className="font-semibold text-ink underline decoration-stamp decoration-2 underline-offset-4">
              {isLogin ? 'Sign up' : 'Log in'}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
