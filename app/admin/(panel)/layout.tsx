import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ShieldAlert } from 'lucide-react';
import { getCurrentUser } from '@/lib/user-auth';
import { getSiteConfig } from '@/lib/site-config-server';
import { AdminShell } from '@/components/admin/AdminShell';

export const metadata: Metadata = {
  title: 'Admin',
  robots: { index: false, follow: false },
};

// Every admin page renders per request with the current session
export const dynamic = 'force-dynamic';

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect('/?auth=login&next=/admin/dashboard');

  if (user.plan !== 'admin') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="max-w-md rounded-xl border border-border bg-card p-8 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-primary" aria-hidden />
          <h1 className="mt-4 text-2xl font-bold">Admins only</h1>
          <p className="mt-2 text-muted-foreground">You are signed in as {user.email}, which does not have admin access.</p>
          <Link href="/dashboard" className="mt-6 inline-block rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover">
            Go to your dashboard
          </Link>
        </div>
      </main>
    );
  }

  const { branding } = await getSiteConfig();
  return (
    <AdminShell user={{ email: user.email, name: user.name }} siteName={branding.siteName}>
      {children}
    </AdminShell>
  );
}
