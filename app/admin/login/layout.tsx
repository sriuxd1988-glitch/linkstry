import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getAdminUser } from '@/lib/auth';

export const metadata: Metadata = {
  title: 'Admin Login',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function AdminLoginLayout({ children }: { children: React.ReactNode }) {
  // Already signed in - skip the login form
  if (await getAdminUser()) {
    redirect('/admin/dashboard');
  }
  return children;
}
