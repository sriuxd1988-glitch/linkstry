'use client';

import { AlertTriangle, ExternalLink } from 'lucide-react';
import { Field, PageHeader, SaveBar, Section, Toggle, inputClass, useSiteSection } from '@/components/admin/ui';
import type { SystemSettings } from '@/lib/site-config';
import { cn } from '@/lib/utils';

function Warning({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> <span>{children}</span>
    </p>
  );
}

export function SystemForm({ initial }: { initial: SystemSettings }) {
  const form = useSiteSection('system', initial);
  const s = form.value;

  return (
    <div className="max-w-4xl">
      <PageHeader title="Settings" description="Site-wide switches: maintenance mode, who can sign up, and how search engines see the site." />

      <div className="space-y-6">
        <Section title="Maintenance mode" description="For big changes or problems: visitors see a maintenance page instead of the site." aside={<Toggle checked={s.maintenance} onChange={(v) => form.set('maintenance', v)} label="Maintenance on" />}>
          {s.maintenance && <Warning>When you save, visitors see only this message. You (signed in as an admin) still see the whole site, with a reminder bar. The admin panel keeps working.</Warning>}
          <Field id="s-m-title" label="Heading">
            <input id="s-m-title" value={s.maintenanceTitle} onChange={(e) => form.set('maintenanceTitle', e.target.value)} className={inputClass} maxLength={80} />
          </Field>
          <Field id="s-m-msg" label="Message" count={s.maintenanceMessage.length} max={400}>
            <textarea id="s-m-msg" rows={3} value={s.maintenanceMessage} onChange={(e) => form.set('maintenanceMessage', e.target.value)} className={inputClass} maxLength={400} />
          </Field>
        </Section>

        <Section title="Accounts">
          <Toggle
            checked={s.signupsOpen}
            onChange={(v) => form.set('signupsOpen', v)}
            label="Anyone can sign up"
            description="Off: the Sign up option disappears and new sign-ups (by email, Google or Facebook) are refused. Existing accounts still log in."
          />
          {!s.signupsOpen && <Warning>Tools set to “Free account” can then only be used by people who already have an account.</Warning>}
        </Section>

        <Section title="Search engines">
          <Toggle
            checked={s.searchVisible}
            onChange={(v) => form.set('searchVisible', v)}
            label="Show the site in search results"
            description="Off: robots.txt and every page ask Google, Bing and others not to list the site. Use while you’re still setting things up."
          />
          {!s.searchVisible && <Warning>Pages already listed drop out of search results over the following days or weeks, and come back the same way when you turn this on again.</Warning>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id="s-google"
              label="Google Search Console code"
              hint={
                <>
                  From the “HTML tag” option in{' '}
                  <a href="https://search.google.com/search-console" target="_blank" rel="noopener" className="inline-flex items-center gap-0.5 text-primary hover:underline">
                    Search Console <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                  : only the code inside content=&quot;…&quot;.
                </>
              }
            >
              <input id="s-google" value={s.googleVerification} onChange={(e) => form.set('googleVerification', e.target.value.trim())} className={cn(inputClass, 'font-mono text-xs')} maxLength={100} />
            </Field>
            <Field
              id="s-bing"
              label="Bing Webmaster code"
              hint={
                <>
                  From the meta tag option in{' '}
                  <a href="https://www.bing.com/webmasters" target="_blank" rel="noopener" className="inline-flex items-center gap-0.5 text-primary hover:underline">
                    Bing Webmaster Tools <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                  .
                </>
              }
            >
              <input id="s-bing" value={s.bingVerification} onChange={(e) => form.set('bingVerification', e.target.value.trim())} className={cn(inputClass, 'font-mono text-xs')} maxLength={100} />
            </Field>
          </div>
        </Section>
      </div>

      <SaveBar dirty={form.dirty} saving={form.saving} onSave={form.save} onReset={form.reset} error={form.error} savedAt={form.savedAt} />
    </div>
  );
}
