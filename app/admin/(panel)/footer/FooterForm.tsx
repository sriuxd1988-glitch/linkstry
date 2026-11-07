'use client';

import { ArrowLeft, ArrowRight, Plus, Trash2 } from 'lucide-react';
import { LinkListEditor } from '@/components/admin/LinkListEditor';
import { Field, PageHeader, SaveBar, Section, SitePreview, inputClass, useSiteSection } from '@/components/admin/ui';
import { SiteFooter } from '@/components/site/SiteFooter';
import { useSiteConfig } from '@/components/site/SiteConfigProvider';
import { SOCIAL_NETWORKS, copyrightText, type FooterSettings, type SocialNetwork } from '@/lib/site-config';

export function FooterForm({ initial, suggestions }: { initial: FooterSettings; suggestions: { href: string; label: string }[] }) {
  const form = useSiteSection('footer', initial);
  const f = form.value;
  const { branding } = useSiteConfig();

  const setColumns = (columns: FooterSettings['columns']) => form.set('columns', columns);
  const updateColumn = (i: number, patch: Partial<FooterSettings['columns'][number]>) => setColumns(f.columns.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  const moveColumn = (i: number, by: number) => {
    const next = [...f.columns];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setColumns(next);
  };

  return (
    <div className="max-w-5xl">
      <PageHeader title="Footer" description="The links, text and social profiles at the bottom of every page." />

      <div className="space-y-6">
        <Section title="About text" description="Shown under the logo.">
          <Field id="f-about" label="Text" hint="Leave empty to use the site description from Branding." count={f.about.length} max={300}>
            <textarea id="f-about" rows={2} value={f.about} onChange={(e) => form.set('about', e.target.value)} placeholder={branding.description} className={inputClass} maxLength={300} />
          </Field>
        </Section>

        <Section
          title="Link columns"
          description="Up to 4 columns of links."
          aside={
            <button
              type="button"
              onClick={() => setColumns([...f.columns, { title: 'New column', links: [] }])}
              disabled={f.columns.length >= 4}
              className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-40"
            >
              <Plus className="h-4 w-4" aria-hidden /> Add column
            </button>
          }
        >
          {f.columns.length === 0 && <p className="text-sm text-muted-foreground">No columns: the footer shows only the logo, text and copyright.</p>}
          {f.columns.map((col, i) => (
            <div key={i} className="rounded-xl border border-border p-4">
              <div className="mb-3 flex flex-wrap items-end gap-2">
                <Field id={`f-col-${i}`} label={`Column ${i + 1} title`}>
                  <input id={`f-col-${i}`} value={col.title} onChange={(e) => updateColumn(i, { title: e.target.value })} className={inputClass} maxLength={40} />
                </Field>
                <div className="ml-auto flex gap-0.5">
                  <button type="button" onClick={() => moveColumn(i, -1)} disabled={i === 0} aria-label={`Move column ${i + 1} left`} className="rounded-md p-2 text-muted-foreground hover:bg-accent disabled:opacity-30">
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => moveColumn(i, 1)} disabled={i === f.columns.length - 1} aria-label={`Move column ${i + 1} right`} className="rounded-md p-2 text-muted-foreground hover:bg-accent disabled:opacity-30">
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setColumns(f.columns.filter((_, j) => j !== i))}
                    aria-label={`Remove column ${i + 1}`}
                    className="rounded-md p-2 text-muted-foreground hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <LinkListEditor links={col.links} onChange={(links) => updateColumn(i, { links })} max={10} suggestions={suggestions} />
            </div>
          ))}
        </Section>

        <Section title="Social profiles" description="Icons appear under the about text for each profile you add.">
          <div className="grid gap-4 sm:grid-cols-2">
            {(Object.keys(SOCIAL_NETWORKS) as SocialNetwork[]).map((k) => (
              <Field key={k} id={`f-social-${k}`} label={SOCIAL_NETWORKS[k]}>
                <input
                  id={`f-social-${k}`}
                  type="url"
                  value={f.social[k]}
                  onChange={(e) => form.set('social', { ...f.social, [k]: e.target.value.trim() })}
                  placeholder="https://"
                  className={`${inputClass} font-mono text-xs`}
                />
              </Field>
            ))}
          </div>
        </Section>

        <Section title="Copyright line">
          <Field id="f-copy" label="Text" hint={<>Use {'{year}'} and {'{siteName}'}; they fill in automatically. Shows as: “{copyrightText(f.copyright, branding.siteName)}”. Leave empty to hide the line.</>}>
            <input id="f-copy" value={f.copyright} onChange={(e) => form.set('copyright', e.target.value)} className={inputClass} maxLength={200} />
          </Field>
        </Section>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Preview</p>
          <SitePreview label="Footer preview" overrides={{ footer: f }} className="[&_footer]:mt-0">
            <SiteFooter />
          </SitePreview>
        </div>
      </div>

      <SaveBar dirty={form.dirty} saving={form.saving} onSave={form.save} onReset={form.reset} error={form.error} savedAt={form.savedAt} />
    </div>
  );
}
