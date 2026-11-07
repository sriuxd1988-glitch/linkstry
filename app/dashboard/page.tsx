import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Crown, KeyRound, LayoutGrid, Mail, Shield, Star } from 'lucide-react';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import { LogoutButton } from '@/components/site/LogoutButton';
import { UpgradeAction } from '@/components/site/PricingCards';
import { PROVIDER_LABEL, type Plan } from '@/lib/account';
import { getSiteConfig } from '@/lib/site-config-server';
import { getCurrentUser } from '@/lib/user-auth';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Your Dashboard',
  robots: { index: false, follow: false },
};

const PLAN_STYLE: Record<Plan, { icon: typeof Star; badge: string }> = {
  free: { icon: Star, badge: 'bg-muted text-foreground' },
  paid: { icon: Crown, badge: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' },
  admin: { icon: Shield, badge: 'bg-primary/15 text-primary' },
};

export default async function DashboardPage() {
  const [user, { plans }] = await Promise.all([getCurrentUser(), getSiteConfig()]);
  if (!user) redirect('/?auth=login');

  const display = user.name || user.email.split('@')[0];
  // Plan names and text come from the Plans settings in the admin panel
  const plan = {
    ...PLAN_STYLE[user.plan],
    label: { free: plans.freeName, paid: plans.paidName, admin: 'Admin' }[user.plan],
    text: {
      free: plans.freeDescription || 'Every free tool on the site is yours to use.',
      paid: `Thank you for your support. Your ${plans.paidName} plan is active.`,
      admin: 'You are an administrator. Manage the whole site in the admin panel.',
    }[user.plan],
  };
  const PlanIcon = plan.icon;
  const since = user.createdAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="container mx-auto flex-1 px-4 py-10 sm:py-12">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Dashboard</p>
            <h1 className="mt-1 text-3xl font-bold sm:text-4xl">Welcome, {display}</h1>
          </div>
          <LogoutButton />
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-3">
          <section className="rounded-xl border border-border bg-card p-6 lg:col-span-2" aria-labelledby="plan-title">
            <div className="flex items-center justify-between gap-3">
              <h2 id="plan-title" className="flex items-center gap-2 text-lg font-semibold">
                <PlanIcon className="h-5 w-5 text-primary" aria-hidden /> Your plan
              </h2>
              <span className={cn('rounded-full px-3 py-1 text-sm font-semibold', plan.badge)}>{plan.label}</span>
            </div>
            <p className="mt-3 text-muted-foreground">{plan.text}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/tools" className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover">
                <LayoutGrid className="h-4 w-4" aria-hidden /> Browse all tools
              </Link>
              {user.plan === 'admin' && (
                <Link href="/admin/dashboard" className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-medium hover:bg-accent">
                  <Shield className="h-4 w-4" aria-hidden /> Open admin panel
                </Link>
              )}
              {user.plan === 'free' && <UpgradeAction plans={plans} />}
              {user.plan === 'free' && plans.pricingPage && (
                <Link href="/pricing" className="inline-flex items-center rounded-full border border-border px-4 py-2 text-sm font-medium hover:bg-accent">
                  Compare plans
                </Link>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-border bg-card p-6" aria-labelledby="account-title">
            <h2 id="account-title" className="text-lg font-semibold">
              Account
            </h2>
            <dl className="mt-4 space-y-4 text-sm">
              <div>
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <Mail className="h-4 w-4" aria-hidden /> Email
                </dt>
                <dd className="mt-0.5 break-all font-medium">{user.email}</dd>
              </div>
              <div>
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <KeyRound className="h-4 w-4" aria-hidden /> Sign-in methods
                </dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">
                  {user.methods.map((m) => (
                    <span key={m} className="rounded-md bg-muted px-2 py-0.5 font-medium">
                      {PROVIDER_LABEL[m as keyof typeof PROVIDER_LABEL] ?? m}
                    </span>
                  ))}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Member since</dt>
                <dd className="mt-0.5 font-medium">{since}</dd>
              </div>
            </dl>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
