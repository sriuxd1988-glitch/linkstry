import Link from 'next/link';
import { Check, Crown, Sparkles } from 'lucide-react';
import type { PlanSettings } from '@/lib/site-config';
import { cn } from '@/lib/utils';

export interface ToolCounts {
  PUBLIC: number;
  FREE: number;
  PAID: number;
}

const external = (href: string) => /^(https?:|mailto:)/i.test(href);

/** The paid plan's call to action: the buy button when it is on sale, otherwise "coming soon" */
export function UpgradeAction({ plans, className }: { plans: PlanSettings; className?: string }) {
  if (!plans.paidAvailable) {
    return (
      <span className={cn('inline-flex items-center gap-2 rounded-lg border border-dashed border-border px-4 py-2 text-sm text-muted-foreground', className)}>
        <Sparkles className="h-4 w-4" aria-hidden /> {plans.paidName} is coming soon
      </span>
    );
  }
  return (
    <Link
      href={plans.buttonHref}
      {...(external(plans.buttonHref) ? { target: '_blank', rel: 'noopener' } : {})}
      className={cn('inline-flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover', className)}
    >
      <Crown className="h-4 w-4" aria-hidden /> {plans.buttonLabel}
    </Link>
  );
}

/** Free and paid plans side by side, with how many tools each one unlocks */
export function PricingCards({ plans, counts, preview = false }: { plans: PlanSettings; counts: ToolCounts; preview?: boolean }) {
  const freeTools = counts.PUBLIC + counts.FREE;
  const paidTools = freeTools + counts.PAID;
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="flex flex-col rounded-2xl border border-border bg-card p-6 sm:p-8">
        <h2 className="text-xl font-bold">{plans.freeName}</h2>
        <p className="mt-1 text-3xl font-bold">
          ₹0 <span className="text-base font-normal text-muted-foreground">forever</span>
        </p>
        {plans.freeDescription && <p className="mt-3 text-muted-foreground">{plans.freeDescription}</p>}
        <p className="mt-4 text-sm font-medium">{freeTools} tools</p>
        <ul className="mt-3 flex-1 space-y-2 text-sm">
          {plans.freeFeatures.map((f, i) => (
            <li key={i} className="flex gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden /> {f}
            </li>
          ))}
        </ul>
        <Link href="/tools" tabIndex={preview ? -1 : undefined} className="mt-6 inline-flex justify-center rounded-full border border-border px-4 py-2 text-sm font-medium hover:bg-accent">
          Start using tools
        </Link>
      </div>
      <div className="relative flex flex-col rounded-2xl border-2 border-primary bg-card p-6 sm:p-8">
        <span className="absolute -top-3 left-6 rounded-full bg-primary px-3 py-0.5 text-xs font-semibold text-primary-foreground">{plans.paidAvailable ? 'Most complete' : 'Coming soon'}</span>
        <h2 className="text-xl font-bold">{plans.paidName}</h2>
        <p className="mt-1 text-3xl font-bold">{plans.paidPrice || <span className="text-xl text-muted-foreground">Price to be announced</span>}</p>
        {plans.paidDescription && <p className="mt-3 text-muted-foreground">{plans.paidDescription}</p>}
        <p className="mt-4 text-sm font-medium">
          {paidTools} tools{counts.PAID > 0 && <span className="font-normal text-muted-foreground"> · {counts.PAID} only on {plans.paidName}</span>}
        </p>
        <ul className="mt-3 flex-1 space-y-2 text-sm">
          {plans.paidFeatures.map((f, i) => (
            <li key={i} className="flex gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden /> {f}
            </li>
          ))}
        </ul>
        <UpgradeAction plans={plans} className="mt-6 w-full justify-center" />
      </div>
    </div>
  );
}
