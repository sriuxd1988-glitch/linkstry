'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Eye, EyeOff, Facebook, Loader2, X } from 'lucide-react';
import { LoginSchema, PASSWORD_MIN, SignupSchema, firstIssue, type OAuthProvider } from '@/lib/account';
import { cn } from '@/lib/utils';
import { useSiteConfig } from './SiteConfigProvider';

export type AuthMode = 'login' | 'signup';

/** Opens the Login / Sign up popup from anywhere on the page; `next` is where to go after signing in */
export function openAuth(mode: AuthMode = 'login', next?: string) {
  window.dispatchEvent(new CustomEvent('alltools:auth', { detail: { mode, next } }));
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.07H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.93l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.96 10.96 0 0 0 12 1 11 11 0 0 0 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
    </svg>
  );
}

const inputClass = 'w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-ring';

/**
 * The Login / Sign up popup: Google, Facebook, or email and password.
 * On success it opens the dashboard with a full page load, so every server component sees the new session.
 */
export function AuthDialog({
  mode,
  onMode,
  onClose,
  providers,
  initialError,
  next,
}: {
  mode: AuthMode;
  onMode: (m: AuthMode) => void;
  onClose: () => void;
  providers: Record<OAuthProvider, boolean> | null;
  initialError?: string | null;
  /** Where to go after signing in; the dashboard when not given */
  next?: string | null;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [busy, setBusy] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);
  const { branding, system } = useSiteConfig();
  const { siteName } = branding;
  // With sign-ups closed in the System settings, the popup only logs people in
  const signupsOpen = system.signupsOpen;
  if (!signupsOpen && mode === 'signup') mode = 'login';

  // Lock page scroll, close on Escape, keep Tab inside the popup and return focus when it closes
  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    emailInput.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key !== 'Tab' || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input')];
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
      previousFocus?.focus();
    };
  }, [onClose]);

  const switchMode = (m: AuthMode) => {
    setError(null);
    setConfirm('');
    onMode(m);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = mode === 'login' ? { email, password } : { email, password, confirmPassword: confirm };
    const check = (mode === 'login' ? LoginSchema : SignupSchema).safeParse(body);
    if (!check.success) return setError(firstIssue(check.error));

    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        window.location.href = next || '/dashboard';
        return;
      }
      setError(data.error || 'Something went wrong. Please try again.');
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    }
    setBusy(false);
  };

  const social: { id: OAuthProvider; label: string; icon: React.ReactNode }[] = [
    { id: 'google', label: 'Google', icon: <GoogleIcon /> },
    { id: 'facebook', label: 'Facebook', icon: <Facebook className="h-5 w-5 fill-[#1877F2] text-[#1877F2]" aria-hidden /> },
  ];
  const noSocial = providers && !providers.google && !providers.facebook;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="auth-title">
      <button type="button" className="absolute inset-0 bg-foreground/40 backdrop-blur-[2px]" onClick={onClose} aria-label="Close" tabIndex={-1} />
      <div ref={panel} className="relative max-h-[100dvh] w-full overflow-y-auto rounded-t-2xl border border-border bg-card p-6 shadow-2xl sm:max-w-md sm:rounded-2xl sm:p-8">
        <button type="button" onClick={onClose} className="absolute right-3 top-3 rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground" aria-label="Close">
          <X className="h-5 w-5" />
        </button>

        <h2 id="auth-title" className="text-2xl font-bold">
          {mode === 'login' ? 'Welcome back' : 'Create your account'}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{mode === 'login' ? 'Log in to open your dashboard.' : 'Free forever. No credit card needed.'}</p>

        {signupsOpen && (
        <div className="mt-5 grid grid-cols-2 rounded-lg bg-muted p-1 text-sm font-medium" role="tablist" aria-label="Log in or sign up">
          {(['login', 'signup'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => switchMode(m)}
              className={cn('rounded-md py-2 transition-colors', mode === m ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}
            >
              {m === 'login' ? 'Log in' : 'Sign up'}
            </button>
          ))}
        </div>
        )}

        <div className="mt-5 space-y-2.5">
          {social.map((s) =>
            providers?.[s.id] ? (
              <a key={s.id} href={`/api/auth/oauth/${s.id}${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="flex w-full items-center justify-center gap-3 rounded-lg border border-border bg-background py-2.5 text-sm font-medium transition-colors hover:bg-accent">
                {s.icon} {mode === 'login' ? 'Log in' : 'Sign up'} with {s.label}
              </a>
            ) : (
              <button key={s.id} type="button" disabled className="flex w-full cursor-not-allowed items-center justify-center gap-3 rounded-lg border border-border bg-background py-2.5 text-sm font-medium opacity-50" title={`${s.label} sign-in is not set up yet`}>
                {s.icon} {mode === 'login' ? 'Log in' : 'Sign up'} with {s.label}
              </button>
            ),
          )}
          {noSocial && <p className="text-center text-xs text-muted-foreground">Google and Facebook sign-in are coming soon.</p>}
        </div>

        <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-wide text-muted-foreground">
          <span className="h-px flex-1 bg-border" /> or with email <span className="h-px flex-1 bg-border" />
        </div>

        <form onSubmit={submit} className="space-y-3.5" noValidate>
          <div>
            <label htmlFor="auth-email" className="mb-1.5 block text-sm font-medium">
              Email
            </label>
            <input ref={emailInput} id="auth-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={inputClass} required />
          </div>
          <div>
            <label htmlFor="auth-password" className="mb-1.5 block text-sm font-medium">
              Password
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={show ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={cn(inputClass, 'pr-11')}
                aria-describedby={mode === 'signup' ? 'auth-password-hint' : undefined}
                required
              />
              <button type="button" onClick={() => setShow((v) => !v)} className="absolute inset-y-0 right-0 px-3 text-muted-foreground hover:text-foreground" aria-label={show ? 'Hide password' : 'Show password'}>
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {mode === 'signup' && (
              <p id="auth-password-hint" className="mt-1.5 text-xs text-muted-foreground">
                At least {PASSWORD_MIN} characters, with a letter and a number.
              </p>
            )}
          </div>
          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-confirm" className="mb-1.5 block text-sm font-medium">
                Re-enter password
              </label>
              <input id="auth-confirm" type={show ? 'text' : 'password'} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputClass} required />
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-600 dark:bg-red-950/40 dark:text-red-400">
              {error}
            </p>
          )}

          <button type="submit" disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-2.5 font-medium text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-60">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'login' ? 'Log in' : 'Create account'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-muted-foreground">
          {mode === 'login' && !signupsOpen ? (
            <>New sign-ups are closed right now.</>
          ) : mode === 'login' ? (
            <>
              New to {siteName}?{' '}
              <button type="button" onClick={() => switchMode('signup')} className="font-medium text-primary hover:underline">
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button type="button" onClick={() => switchMode('login')} className="font-medium text-primary hover:underline">
                Log in
              </button>
            </>
          )}
        </p>
        {mode === 'signup' && (
          <p className="mt-3 text-center text-xs text-muted-foreground">
            By signing up you agree to our{' '}
            <Link href="/terms" className="underline hover:text-foreground">
              Terms
            </Link>{' '}
            and{' '}
            <Link href="/privacy" className="underline hover:text-foreground">
              Privacy Policy
            </Link>
            .
          </p>
        )}
      </div>
    </div>
  );
}
