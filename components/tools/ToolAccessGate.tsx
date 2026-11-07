'use client';

import Link from 'next/link';
import { Crown, Loader2, Lock, LogIn, UserPlus } from 'lucide-react';
import { openAuth } from '@/components/site/AuthDialog';
import { useMe } from '@/components/site/useMe';
import { useSiteConfig } from '@/components/site/SiteConfigProvider';
import { UpgradeAction } from '@/components/site/PricingCards';
import { lockReason, type ToolAccess } from '@/lib/tool-access';

/**
 * Shows the tool to visitors allowed to use it, and a lock card to everyone else. Tools open to everyone render
 * straight away; locked ones wait for the sign-in check. The guide and FAQs on the page stay visible either way.
 */
export function ToolAccessGate({ access = 'PUBLIC', toolName, children }: { access?: ToolAccess; toolName: string; children: React.ReactNode }) {
  const me = useMe();
  const { plans, system } = useSiteConfig();
  if (access === 'PUBLIC') return <>{children}</>;

  if (me === undefined) {
    return (
      <div className="flex min-h-48 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground" role="status">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden /> Checking access…
      </div>
    );
  }

  const reason = lockReason(access, me?.user?.plan ?? null);
  if (!reason) return <>{children}</>;

  const here = typeof window === 'undefined' ? undefined : window.location.pathname;
  return (
    <div className="rounded-xl border border-border bg-gradient-to-b from-primary/5 to-card p-8 text-center sm:p-12">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
        {reason === 'upgrade' ? <Crown className="h-7 w-7" aria-hidden /> : <Lock className="h-7 w-7" aria-hidden />}
      </span>
      {reason === 'signin' ? (
        <>
          <h2 className="mt-4 text-xl font-bold">{access === 'PAID' ? `${toolName} is part of ${plans.paidName}` : `Sign in to use ${toolName}`}</h2>
          <p className="mx-auto mt-2 max-w-md text-muted-foreground">
            {access === 'PAID' ? `Log in with your ${plans.paidName} account to use this tool.` : 'It only takes a moment, and it is free. The guide below explains how the tool works.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {access === 'FREE' && plans && system.signupsOpen && (
              <button type="button" onClick={() => openAuth('signup', here)} className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 font-medium text-primary-foreground hover:bg-primary-hover">
                <UserPlus className="h-4 w-4" aria-hidden /> Sign up free
              </button>
            )}
            <button
              type="button"
              onClick={() => openAuth('login', here)}
              className={access === 'FREE' ? 'inline-flex items-center gap-2 rounded-full border border-border bg-background px-5 py-2.5 font-medium hover:bg-accent' : 'inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 font-medium text-primary-foreground hover:bg-primary-hover'}
            >
              <LogIn className="h-4 w-4" aria-hidden /> Log in
            </button>
          </div>
        </>
      ) : (
        <>
          <h2 className="mt-4 text-xl font-bold">
            {toolName} is part of {plans.paidName}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-muted-foreground">
            You are on the {plans.freeName} plan. {plans.paidAvailable ? `Upgrade to ${plans.paidName} to use it.` : `${plans.paidName} is coming soon.`} The guide below explains what this tool does.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <UpgradeAction plans={plans} />
            {plans.pricingPage && (
              <Link href="/pricing" className="inline-flex items-center rounded-full border border-border px-4 py-2 text-sm font-medium hover:bg-accent">
                Compare plans
              </Link>
            )}
          </div>
        </>
      )}
    </div>
  );
}
