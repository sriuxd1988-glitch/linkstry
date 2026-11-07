'use client';

import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { Field, PageHeader, SaveBar, Section, Toggle, inputClass, useSiteSection } from '@/components/admin/ui';
import { StringListEditor } from '@/components/admin/ListEditors';
import { PricingCards, type ToolCounts } from '@/components/site/PricingCards';
import type { Plan } from '@/lib/account';
import type { PlanSettings } from '@/lib/site-config';
import { cn } from '@/lib/utils';

function Stat({ label, value, href }: { label: string; value: number; href: string }) {
  return (
    <Link href={href} className="rounded-xl border border-border bg-card p-4 hover:border-primary/50">
      <p className="text-2xl font-bold tabular-nums">{value}</p>
      <p className="text-sm text-muted-foreground">{label}</p>
    </Link>
  );
}

export function PlansForm({ initial, tools, users }: { initial: PlanSettings; tools: ToolCounts; users: Record<Plan, number> }) {
  const form = useSiteSection('plans', initial);
  const p = form.value;

  return (
    <div className="max-w-5xl">
      <PageHeader title="Plans" description="What the Free and paid plans are called, what they include, and whether people can get the paid plan yet. Which tools need which plan is set on each tool.">
        {initial.pricingPage && (
          <a href="/pricing" target="_blank" rel="noopener" className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-2 text-sm font-medium hover:bg-accent">
            <ExternalLink className="h-4 w-4" aria-hidden /> Open pricing page
          </a>
        )}
      </PageHeader>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label={`${p.freeName} accounts`} value={users.free} href="/admin/users?plan=free" />
        <Stat label={`${p.paidName} accounts`} value={users.paid} href="/admin/users?plan=paid" />
        <Stat label="Admins" value={users.admin} href="/admin/users?plan=admin" />
        <Stat label="Tools for everyone" value={tools.PUBLIC} href="/admin/tools" />
        <Stat label="Need a free account" value={tools.FREE} href="/admin/tools" />
        <Stat label={`${p.paidName} only`} value={tools.PAID} href="/admin/tools" />
      </div>

      <div className="space-y-6">
        <Section title="Free plan">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="p-free-name" label="Name">
              <input id="p-free-name" value={p.freeName} onChange={(e) => form.set('freeName', e.target.value)} className={inputClass} maxLength={30} />
            </Field>
            <Field id="p-free-desc" label="One-line description" count={p.freeDescription.length} max={200}>
              <input id="p-free-desc" value={p.freeDescription} onChange={(e) => form.set('freeDescription', e.target.value)} className={inputClass} maxLength={200} />
            </Field>
          </div>
          <Field label="What it includes">
            <StringListEditor items={p.freeFeatures} onChange={(v) => form.set('freeFeatures', v)} label="Feature" max={10} />
          </Field>
        </Section>

        <Section title="Paid plan">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field id="p-paid-name" label="Name">
              <input id="p-paid-name" value={p.paidName} onChange={(e) => form.set('paidName', e.target.value)} className={inputClass} maxLength={30} />
            </Field>
            <Field id="p-paid-price" label="Price" hint="As shown, e.g. ₹199/month. Empty shows “Price to be announced”.">
              <input id="p-paid-price" value={p.paidPrice} onChange={(e) => form.set('paidPrice', e.target.value)} className={inputClass} maxLength={40} placeholder="₹199/month" />
            </Field>
            <Field id="p-paid-desc" label="One-line description">
              <input id="p-paid-desc" value={p.paidDescription} onChange={(e) => form.set('paidDescription', e.target.value)} className={inputClass} maxLength={200} />
            </Field>
          </div>
          <Field label="What it includes">
            <StringListEditor items={p.paidFeatures} onChange={(v) => form.set('paidFeatures', v)} label="Feature" max={10} />
          </Field>
          <Toggle
            checked={p.paidAvailable}
            onChange={(v) => form.set('paidAvailable', v)}
            label="People can get the paid plan now"
            description="Off: it shows as “coming soon”. On: a button sends people to buy or ask for it. Moving an account to the paid plan is done on the Users page."
          />
          <div className={cn('grid gap-4 sm:grid-cols-2', !p.paidAvailable && 'opacity-60')}>
            <Field id="p-btn-label" label="Button text">
              <input id="p-btn-label" value={p.buttonLabel} onChange={(e) => form.set('buttonLabel', e.target.value)} className={inputClass} maxLength={30} />
            </Field>
            <Field id="p-btn-href" label="Button link" hint="A payment link (https://…), your contact page, or an email (mailto:…).">
              <input id="p-btn-href" value={p.buttonHref} onChange={(e) => form.set('buttonHref', e.target.value.trim())} className={cn(inputClass, 'font-mono text-xs')} placeholder="/contact" />
            </Field>
          </div>
        </Section>

        <Section title="Pricing page">
          <Toggle
            checked={p.pricingPage}
            onChange={(v) => form.set('pricingPage', v)}
            label="Publish a pricing page at /pricing"
            description="Compares the plans with live tool counts. Add it to the menu on the Header page if you like."
          />
        </Section>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Preview</p>
          <div className="rounded-xl border border-border bg-background p-4 sm:p-6" aria-label="Pricing preview">
            <div inert>
              <PricingCards plans={p} counts={tools} preview />
            </div>
          </div>
        </div>
      </div>

      <SaveBar dirty={form.dirty} saving={form.saving} onSave={form.save} onReset={form.reset} error={form.error} savedAt={form.savedAt} />
    </div>
  );
}
