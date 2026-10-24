'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Wrench } from 'lucide-react';
import { AccountButton } from './AccountButton';
import { openAuth } from './AuthDialog';
import { BrandLogo } from './BrandLogo';
import { useSiteConfig } from './SiteConfigProvider';
import { useMe } from './useMe';

/**
 * Maintenance mode (System settings). Visitors see a maintenance page in place of the site; signed-in admins see the
 * site as normal with a reminder bar, and the admin panel always works. Pages are pre-built, so this happens in the
 * browser; tools that run on the server are also refused by the server while maintenance is on.
 */
export function MaintenanceGate({ children }: { children: React.ReactNode }) {
  const { system, branding } = useSiteConfig();
  const pathname = usePathname() ?? '';
  const me = useMe();

  if (!system.maintenance || pathname.startsWith('/admin')) return <>{children}</>;

  if (me?.user?.plan === 'admin') {
    return (
      <>
        <div className="sticky top-0 z-50 flex items-center justify-center gap-2 bg-amber-400 px-4 py-1.5 text-center text-sm font-medium text-amber-950" role="status">
          <Wrench className="h-4 w-4" aria-hidden /> Maintenance mode is on: visitors see the maintenance page.
          <Link href="/admin/settings" className="underline underline-offset-2">
            Turn it off
          </Link>
        </div>
        {children}
      </>
    );
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-16 text-center">
      <BrandLogo branding={branding} />
      <span className="mt-10 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Wrench className="h-8 w-8" aria-hidden />
      </span>
      <h1 className="mt-6 text-3xl font-bold sm:text-4xl">{system.maintenanceTitle}</h1>
      {system.maintenanceMessage && <p className="mt-3 max-w-md text-lg text-muted-foreground">{system.maintenanceMessage}</p>}
      {me !== undefined && (
        <button type="button" onClick={() => openAuth('login', pathname)} className="mt-12 text-sm text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
          Admin? Log in
        </button>
      )}
      {/* Keeps the login popup available (and the /admin login link working) while the site is hidden */}
      <AccountButton showButton={false} />
    </main>
  );
}
