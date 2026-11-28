'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { UserRound } from 'lucide-react';
import { AUTH_ERRORS, safeNext } from '@/lib/account';
import { getInitials } from '@/lib/utils';
import { AuthDialog, type AuthMode } from './AuthDialog';
import { useMe } from './useMe';
import { useSiteConfig } from './SiteConfigProvider';

/**
 * The header's account control: "Log in / Sign up" opens the popup; once signed in it links to the dashboard.
 * Pages are static, so who is signed in is looked up in the browser.
 * ?auth=login or ?auth=signup opens the popup (with ?next= for where to go afterwards), and ?auth_error= shows why a
 * Google or Facebook sign-in failed. The popup works even when the Header settings hide the button
 * (`showButton`), so admins and locked tools can still open it.
 */
export function AccountButton({ showButton = true }: { showButton?: boolean }) {
  const me = useMe();
  const { signupsOpen } = useSiteConfig().system;
  const [mode, setMode] = useState<AuthMode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [next, setNext] = useState<string | null>(null);

  useEffect(() => {
    const url = new URL(window.location.href);
    const ask = url.searchParams.get('auth');
    const failed = url.searchParams.get('auth_error');
    const askedNext = safeNext(url.searchParams.get('next'));

    if (ask === 'login' || ask === 'signup' || failed) {
      const target = ask === 'signup' ? '/signup' : '/login';
      const dest = new URL(target, window.location.origin);
      if (askedNext) dest.searchParams.set('next', askedNext);
      if (failed) dest.searchParams.set('auth_error', failed);
      window.location.replace(dest.toString());
      return;
    }

    const onOpen = (e: Event) => {
      const detail = (e as CustomEvent<{ mode: AuthMode; next?: string }>).detail;
      const target = detail?.mode === 'signup' ? '/signup' : '/login';
      const dest = new URL(target, window.location.origin);
      if (detail?.next) dest.searchParams.set('next', detail.next);
      window.location.href = dest.toString();
    };
    window.addEventListener('alltools:auth', onOpen);
    return () => window.removeEventListener('alltools:auth', onOpen);
  }, []);

  // Already signed in: a login link (such as /admin) goes straight to where it was heading
  useEffect(() => {
    if (!me?.user || !next || mode !== 'login') return;
    window.location.replace(next);
  }, [me, next, mode]);

  const close = useCallback(() => setMode(null), []);
  const user = me?.user;

  return (
    <>
      {!showButton ? null : user ? (
        <Link
          href={user.plan === 'admin' ? '/admin/dashboard' : '/dashboard'}
          className="flex items-center gap-2 rounded-full py-1 pl-1 pr-1 text-sm font-medium hover:bg-accent sm:pr-3"
          title={user.email}
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground" aria-hidden>
            {getInitials(user.name || user.email.split('@')[0]).slice(0, 2)}
          </span>
          <span className="hidden sm:inline">{user.plan === 'admin' ? 'Admin Panel' : 'Dashboard'}</span>
          <span className="sr-only sm:hidden">{user.plan === 'admin' ? 'Admin Panel' : 'Dashboard'}</span>
        </Link>
      ) : (
        <Link
          href="/login"
          className="group flex items-center justify-between gap-2 whitespace-nowrap rounded-full bg-[#864FFE] hover:bg-[#723be8] pl-3.5 pr-1 py-1 text-xs sm:text-sm font-semibold text-white shadow-sm transition-all duration-300 hover:shadow-[0_4px_16px_rgba(134,79,254,0.35)] hover:-translate-y-0.5"
        >
          <span className="hidden sm:inline">{signupsOpen ? 'Log in / Sign up' : 'Log in'}</span>
          <span className="sm:hidden">Log in</span>
          <span className="flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full bg-white text-black shadow-xs transition-transform duration-300 group-hover:scale-105">
            <UserRound className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden />
          </span>
        </Link>
      )}

      {mode && <AuthDialog mode={mode} onMode={setMode} onClose={close} providers={me?.providers ?? null} initialError={error} next={next} />}
    </>
  );
}
