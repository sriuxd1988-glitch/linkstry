'use client';

import Link from 'next/link';
import { ArrowDown, ArrowRight, ArrowUp, ExternalLink, Search } from 'lucide-react';
import { Field, PageHeader, SaveBar, Section, Toggle, inputClass, useSiteSection } from '@/components/admin/ui';
import { HOME_SECTIONS, type HomeSettings } from '@/lib/site-config';
import { cn } from '@/lib/utils';

type Button = HomeSettings['primaryButton'];

function ButtonFields({ id, label, value, onChange, listId }: { id: string; label: string; value: Button; onChange: (b: Button) => void; listId: string }) {
  return (
    <fieldset className="rounded-lg border border-border p-3">
      <legend className="px-1 text-sm font-medium">{label}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id={`${id}-label`} label="Text">
          <input id={`${id}-label`} value={value.label} onChange={(e) => onChange({ ...value, label: e.target.value })} className={inputClass} maxLength={30} placeholder="Leave empty to hide" />
        </Field>
        <Field id={`${id}-href`} label="Link">
          <input id={`${id}-href`} value={value.href} onChange={(e) => onChange({ ...value, href: e.target.value })} className={cn(inputClass, 'font-mono text-xs')} list={listId} />
        </Field>
      </div>
    </fieldset>
  );
}

export function HomepageForm({ initial, suggestions, toolCount, featuredAvailable }: { initial: HomeSettings; suggestions: { href: string; label: string }[]; toolCount: number; featuredAvailable: number }) {
  const form = useSiteSection('home', initial);
  const h = form.value;
  const buttons = [h.primaryButton, h.secondaryButton].filter((b) => b.label && b.href);

  const updateSection = (i: number, patch: Partial<HomeSettings['sections'][number]>) => form.set('sections', h.sections.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const moveSection = (i: number, by: number) => {
    const next = [...h.sections];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    form.set('sections', next);
  };

  return (
    <div className="max-w-5xl">
      <PageHeader title="Homepage" description="The headline, buttons and the sections below them, in the order you choose.">
        <a href="/" target="_blank" rel="noopener" className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-2 text-sm font-medium hover:bg-accent">
          <ExternalLink className="h-4 w-4" aria-hidden /> Open homepage
        </a>
      </PageHeader>

      <datalist id="home-pages">
        {suggestions.map((s) => (
          <option key={s.href} value={s.href}>
            {s.label}
          </option>
        ))}
      </datalist>

      <div className="mb-6 space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Preview</p>
        <div className="rounded-xl border border-border bg-gradient-to-b from-primary/5 via-background to-background px-4 py-10 text-center" aria-label="Homepage top preview" role="img">
          <p className="text-2xl font-bold tracking-tight sm:text-4xl">
            {h.heroTitle || 'Your headline'}
            {h.heroHighlight && (
              <>
                <br />
                <span className="text-primary">{h.heroHighlight}</span>
              </>
            )}
          </p>
          {h.heroText && <p className="mx-auto mt-4 max-w-2xl text-muted-foreground sm:text-lg">{h.heroText.replaceAll('{count}', String(toolCount))}</p>}
          <div className="mx-auto mt-6 flex max-w-md items-center gap-2 rounded-full border border-input bg-background px-4 py-3 text-sm text-muted-foreground">
            <Search className="h-4 w-4" aria-hidden /> Search {toolCount} tools…
          </div>
          {buttons.length > 0 && (
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {buttons.map((b, i) => (
                <span key={i} className={cn('inline-flex items-center gap-2 rounded-lg px-5 py-2.5 font-medium', i === 0 ? 'bg-primary text-primary-foreground' : 'border border-input bg-background')}>
                  {b.label} {i === 0 && <ArrowRight className="h-4 w-4" aria-hidden />}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="space-y-6">
        <Section title="Headline and text">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="h-title" label="Headline" count={h.heroTitle.length} max={80}>
              <input id="h-title" value={h.heroTitle} onChange={(e) => form.set('heroTitle', e.target.value)} className={inputClass} maxLength={80} />
            </Field>
            <Field id="h-highlight" label="Second line, in the brand colour" count={h.heroHighlight.length} max={80}>
              <input id="h-highlight" value={h.heroHighlight} onChange={(e) => form.set('heroHighlight', e.target.value)} className={inputClass} maxLength={80} placeholder="Optional" />
            </Field>
          </div>
          <Field id="h-text" label="Text under the headline" hint={<>{'{count}'} shows the number of published tools (now {toolCount}).</>} count={h.heroText.length} max={300}>
            <textarea id="h-text" rows={3} value={h.heroText} onChange={(e) => form.set('heroText', e.target.value)} className={inputClass} maxLength={300} />
          </Field>
          <Toggle checked={h.showPopular} onChange={(v) => form.set('showPopular', v)} label="Popular tools under the search box" description="Quick links to the first five featured tools." />
        </Section>

        <Section title="Buttons" description="Under the search box. Leave a button's text empty to hide it.">
          <ButtonFields id="h-btn1" label="Main button" value={h.primaryButton} onChange={(b) => form.set('primaryButton', b)} listId="home-pages" />
          <ButtonFields id="h-btn2" label="Second button" value={h.secondaryButton} onChange={(b) => form.set('secondaryButton', b)} listId="home-pages" />
        </Section>

        <Section title="Sections" description="Below the headline, top to bottom. Turn a section off to hide it.">
          <ol className="space-y-2">
            {h.sections.map((sec, i) => (
              <li key={sec.id} className={cn('rounded-lg border border-border p-3', !sec.enabled && 'opacity-60')}>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{HOME_SECTIONS[sec.id]}</p>
                    {sec.id === 'recent' && <p className="text-xs text-muted-foreground">Only shows for visitors who have used or saved tools.</p>}
                  </div>
                  <div className="flex items-center gap-0.5">
                    <button type="button" onClick={() => moveSection(i, -1)} disabled={i === 0} aria-label={`Move ${HOME_SECTIONS[sec.id]} up`} className="rounded-md p-2 text-muted-foreground hover:bg-accent disabled:opacity-30">
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => moveSection(i, 1)} disabled={i === h.sections.length - 1} aria-label={`Move ${HOME_SECTIONS[sec.id]} down`} className="rounded-md p-2 text-muted-foreground hover:bg-accent disabled:opacity-30">
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="w-24">
                    <Toggle checked={sec.enabled} onChange={(v) => updateSection(i, { enabled: v })} label={sec.enabled ? 'Shown' : 'Hidden'} />
                  </div>
                </div>
                {sec.enabled && sec.id !== 'recent' && (
                  <div className="mt-3 grid gap-3 pl-10 sm:grid-cols-2">
                    <Field id={`h-sec-${sec.id}`} label="Heading">
                      <input id={`h-sec-${sec.id}`} value={sec.title} onChange={(e) => updateSection(i, { title: e.target.value })} placeholder={HOME_SECTIONS[sec.id]} className={inputClass} maxLength={60} />
                    </Field>
                    {sec.id === 'featured' && (
                      <Field
                        id="h-featured-count"
                        label="How many tools"
                        hint={
                          <>
                            {featuredAvailable} tools are marked as featured on the{' '}
                            <Link href="/admin/tools" className="text-primary hover:underline">
                              Tools
                            </Link>{' '}
                            page.
                          </>
                        }
                      >
                        <select id="h-featured-count" value={h.featuredCount} onChange={(e) => form.set('featuredCount', Number(e.target.value))} className={inputClass}>
                          {[3, 6, 9, 12].map((n) => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>
                      </Field>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ol>
        </Section>
      </div>

      <SaveBar dirty={form.dirty} saving={form.saving} onSave={form.save} onReset={form.reset} error={form.error} savedAt={form.savedAt} />
    </div>
  );
}
