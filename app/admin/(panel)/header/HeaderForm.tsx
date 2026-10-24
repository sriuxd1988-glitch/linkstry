'use client';

import Link from 'next/link';
import { CalendarClock } from 'lucide-react';
import { LinkListEditor } from '@/components/admin/LinkListEditor';
import { Field, PageHeader, SaveBar, Section, SitePreview, Toggle, combineSections, inputClass, useSiteSection } from '@/components/admin/ui';
import { ANNOUNCEMENT_CLASSES } from '@/components/site/AnnouncementBar';
import { SiteHeader } from '@/components/site/SiteHeader';
import { ANNOUNCEMENT_STYLES, announcementLive, fromLocalInput, toLocalInput, type Announcement, type AnnouncementStyle, type HeaderSettings } from '@/lib/site-config';
import { cn } from '@/lib/utils';

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function scheduleNote(a: Announcement) {
  if (!a.enabled) return 'The bar is off.';
  if (!a.text) return 'Write a message to show the bar.';
  if (announcementLive(a)) return a.endsAt ? `Showing now, until ${when(a.endsAt)}.` : 'Showing now.';
  if (a.startsAt && new Date(a.startsAt) > new Date()) return `Scheduled: starts ${when(a.startsAt)}.`;
  return 'Ended: the end time has passed.';
}

export function HeaderForm({ header, announcement, suggestions }: { header: HeaderSettings; announcement: Announcement; suggestions: { href: string; label: string }[] }) {
  const h = useSiteSection('header', header);
  const a = useSiteSection('announcement', announcement);
  const both = combineSections(h, a);
  const ann = a.value;

  return (
    <div className="max-w-5xl">
      <PageHeader title="Header" description="The menu at the top of every page, and an optional announcement bar above it." />

      <div className="mb-6 space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Preview</p>
        {/* The announcement shows here even when off or scheduled, so it can be checked before it goes live */}
        <SitePreview label="Header preview" overrides={{ header: h.value, announcement: { ...ann, enabled: ann.enabled && !!ann.text, startsAt: '', endsAt: '' } }}>
          <SiteHeader />
        </SitePreview>
      </div>

      <div className="space-y-6">
        <Section title="Menu links" description="Shown in this order. On phones they move to a second row, so keep them short.">
          <LinkListEditor links={h.value.links} onChange={(links) => h.set('links', links)} max={8} suggestions={suggestions} />
        </Section>

        <Section title="Header controls">
          <Toggle checked={h.value.showSearch} onChange={(v) => h.set('showSearch', v)} label="Search box" description="The tool search in the header (Ctrl/⌘ + K)." />
          <Toggle checked={h.value.showLogin} onChange={(v) => h.set('showLogin', v)} label="Log in / Sign up button" description="Turn off to hide accounts from visitors. Admins can still sign in at /admin." />
          <p className="text-sm text-muted-foreground">
            The light/dark switch is set on the{' '}
            <Link href="/admin/design" className="text-primary hover:underline">
              Design system
            </Link>{' '}
            page.
          </p>
        </Section>

        <Section
          title="Announcement bar"
          description="A one-line message above the header on every page: a new tool, an offer, planned maintenance."
          aside={<Toggle checked={ann.enabled} onChange={(v) => a.set('enabled', v)} label="Show the bar" />}
        >
          <Field id="a-text" label="Message" count={ann.text.length} max={160}>
            <input id="a-text" value={ann.text} onChange={(e) => a.set('text', e.target.value)} className={inputClass} maxLength={160} placeholder="New: 64 calculators added this week" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="a-link-label" label="Link text (optional)">
              <input id="a-link-label" value={ann.linkLabel} onChange={(e) => a.set('linkLabel', e.target.value)} className={inputClass} maxLength={30} placeholder="See what's new" />
            </Field>
            <Field id="a-link" label="Link address">
              <input id="a-link" value={ann.linkHref} onChange={(e) => a.set('linkHref', e.target.value)} className={cn(inputClass, 'font-mono text-xs')} list="a-pages" placeholder="/categories/calculators" />
              <datalist id="a-pages">
                {suggestions.map((s) => (
                  <option key={s.href} value={s.href}>
                    {s.label}
                  </option>
                ))}
              </datalist>
            </Field>
          </div>
          <Field label="Colour">
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Announcement colour">
              {(Object.keys(ANNOUNCEMENT_STYLES) as AnnouncementStyle[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={ann.style === k}
                  onClick={() => a.set('style', k)}
                  className={cn('rounded-lg px-3 py-1.5 text-sm font-medium ring-offset-2 ring-offset-background', ANNOUNCEMENT_CLASSES[k], ann.style === k && 'ring-2 ring-foreground')}
                >
                  {ANNOUNCEMENT_STYLES[k]}
                </button>
              ))}
            </div>
          </Field>
          <Toggle checked={ann.dismissible} onChange={(v) => a.set('dismissible', v)} label="Visitors can close it" description="Once closed it stays hidden for that visitor until you change the message." />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="a-start" label="Start showing (optional)">
              <input id="a-start" type="datetime-local" value={toLocalInput(ann.startsAt)} onChange={(e) => a.set('startsAt', fromLocalInput(e.target.value))} className={inputClass} />
            </Field>
            <Field id="a-end" label="Stop showing (optional)" hint={`In your time zone (${Intl.DateTimeFormat().resolvedOptions().timeZone}).`}>
              <input id="a-end" type="datetime-local" value={toLocalInput(ann.endsAt)} onChange={(e) => a.set('endsAt', fromLocalInput(e.target.value))} className={inputClass} />
            </Field>
          </div>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <CalendarClock className="h-4 w-4" aria-hidden /> {scheduleNote(ann)}
          </p>
        </Section>
      </div>

      <SaveBar {...both} onSave={both.save} onReset={both.reset} />
    </div>
  );
}
