'use client';

import { Megaphone, Plus, Trash2 } from 'lucide-react';
import { Field, ImageUpload, PageHeader, SaveBar, Section, Toggle, inputClass, useSiteSection } from '@/components/admin/ui';
import { AD_PLACEMENTS, type AdPlacement, type AdSettings, type AdUnit } from '@/lib/site-config';
import { cn } from '@/lib/utils';

const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');

export function AdsForm({ initial }: { initial: AdSettings }) {
  const form = useSiteSection('ads', initial);
  const a = form.value;
  const setUnit = (i: number, patch: Partial<AdUnit>) => form.set('units', a.units.map((u, j) => (j === i ? { ...u, ...patch } : u)));
  // A new ad starts without an image; saving asks for one
  const add = () => form.set('units', [...a.units, { id: newId(), name: `Ad ${a.units.length + 1}`, placement: 'tool-bottom', image: '', href: 'https://', alt: '', active: true }]);
  const live = a.enabled ? a.units.filter((u) => u.active).length : 0;

  return (
    <div className="max-w-4xl">
      <PageHeader title="Ads" description="Banner ads: your own image and link, shown in chosen places on the site. They load no outside scripts, so the site stays fast and private." />

      <div className="space-y-6">
        <Section title="Show ads" aside={<Toggle checked={a.enabled} onChange={(v) => form.set('enabled', v)} label="Ads on" />}>
          <p className="text-sm text-muted-foreground">{a.enabled ? `${live} active ${live === 1 ? 'ad' : 'ads'} on the site.` : 'Ads are off: none show anywhere.'}</p>
          <Toggle checked={a.hideForPaid} onChange={(v) => form.set('hideForPaid', v)} label="Hide ads for paid accounts" description="Paid members and admins never see ads. A good reason to upgrade; mention it in your plan features." />
        </Section>

        <Section
          title="Ads"
          description="When several active ads share a place, each visit shows one at random."
          aside={
            <button type="button" onClick={add} disabled={a.units.length >= 20} className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-40">
              <Plus className="h-4 w-4" aria-hidden /> Add ad
            </button>
          }
        >
          {a.units.length === 0 && (
            <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              <Megaphone className="mx-auto h-6 w-6" aria-hidden />
              <p className="mt-2">No ads yet.</p>
            </div>
          )}
          {a.units.map((u, i) => (
            <div key={u.id} className={cn('space-y-4 rounded-xl border border-border p-4', !u.active && 'opacity-70')}>
              <div className="flex flex-wrap items-center gap-3">
                <input value={u.name} onChange={(e) => setUnit(i, { name: e.target.value })} aria-label={`Ad ${i + 1} name`} className={cn(inputClass, 'max-w-xs font-medium')} maxLength={60} />
                <Toggle checked={u.active} onChange={(v) => setUnit(i, { active: v })} label={u.active ? 'Active' : 'Paused'} />
                <button
                  type="button"
                  onClick={() => form.set('units', a.units.filter((_, j) => j !== i))}
                  aria-label={`Remove ${u.name}`}
                  className="ml-auto rounded-md p-2 text-muted-foreground hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <ImageUpload
                value={u.image || null}
                onChange={(id) => setUnit(i, { image: id ?? '' })}
                purpose="ad-image"
                accept="image/png,image/jpeg,image/webp,image/gif"
                hint="PNG, JPG, WebP or GIF, up to 1 MB. Wide banners (e.g. 1200 × 200) work best."
                previewClass="h-16 w-48"
                emptyLabel="No image"
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id={`ad-place-${u.id}`} label="Where it shows">
                  <select id={`ad-place-${u.id}`} value={u.placement} onChange={(e) => setUnit(i, { placement: e.target.value as AdPlacement })} className={inputClass}>
                    {Object.entries(AD_PLACEMENTS).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field id={`ad-href-${u.id}`} label="Link">
                  <input id={`ad-href-${u.id}`} value={u.href} onChange={(e) => setUnit(i, { href: e.target.value.trim() })} className={cn(inputClass, 'font-mono text-xs')} />
                </Field>
              </div>
              <Field id={`ad-alt-${u.id}`} label="Image description" hint="Read aloud by screen readers, e.g. “Acme Bank home loans from 8.4%”.">
                <input id={`ad-alt-${u.id}`} value={u.alt} onChange={(e) => setUnit(i, { alt: e.target.value })} className={inputClass} maxLength={150} />
              </Field>
            </div>
          ))}
        </Section>
      </div>

      <SaveBar dirty={form.dirty} saving={form.saving} onSave={form.save} onReset={form.reset} error={form.error} savedAt={form.savedAt} />
    </div>
  );
}
