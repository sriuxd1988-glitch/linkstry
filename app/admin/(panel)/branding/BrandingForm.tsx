'use client';

import { Globe, X } from 'lucide-react';
import { BrandLogo, LOGO_ICON_COMPONENTS } from '@/components/site/BrandLogo';
import { Field, ImageUpload, PageHeader, SaveBar, Section, Segmented, Toggle, inputClass, useSiteSection } from '@/components/admin/ui';
import { LOGO_ICONS, mediaUrl, type Branding } from '@/lib/site-config';
import { cn } from '@/lib/utils';

export function BrandingForm({ initial }: { initial: Branding }) {
  const form = useSiteSection('branding', initial);
  const b = form.value;

  return (
    <div className="max-w-5xl">
      <PageHeader title="Branding" description="Your site's name, logo, browser icon and the image shown when a page is shared. Changes go live on every page when you save." />

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Section title="Identity" description="Used in the header, footer, page titles and search results.">
            <Field id="b-name" label="Site name" count={b.siteName.length} max={40}>
              <input id="b-name" value={b.siteName} onChange={(e) => form.set('siteName', e.target.value)} className={inputClass} maxLength={40} />
            </Field>
            <Field id="b-tagline" label="Tagline" hint="Shown after the site name in the browser tab on the home page." count={b.tagline.length} max={120}>
              <input id="b-tagline" value={b.tagline} onChange={(e) => form.set('tagline', e.target.value)} className={inputClass} maxLength={120} />
            </Field>
            <Field id="b-desc" label="Site description" hint="The default description search engines and social sites show. 120-160 characters works best." count={b.description.length} max={300}>
              <textarea id="b-desc" rows={3} value={b.description} onChange={(e) => form.set('description', e.target.value)} className={inputClass} maxLength={300} />
            </Field>
          </Section>

          <Section title="Logo" description="Pick an icon, or upload your own logo.">
            <Segmented
              label="Logo type"
              value={b.logoType}
              onChange={(v) => form.set('logoType', v)}
              options={[
                { value: 'icon', label: 'Icon and name' },
                { value: 'image', label: 'Uploaded image' },
              ]}
            />
            {b.logoType === 'icon' ? (
              <Field label="Icon">
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Logo icon">
                  {LOGO_ICONS.map((key) => {
                    const Icon = LOGO_ICON_COMPONENTS[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        role="radio"
                        aria-checked={b.logoIcon === key}
                        aria-label={key.replace('-', ' ')}
                        onClick={() => form.set('logoIcon', key)}
                        className={cn('flex h-11 w-11 items-center justify-center rounded-lg border transition-colors', b.logoIcon === key ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:bg-accent')}
                      >
                        <Icon className="h-5 w-5" />
                      </button>
                    );
                  })}
                </div>
              </Field>
            ) : (
              <>
                <ImageUpload
                  value={b.logoImage}
                  onChange={(id) => form.set('logoImage', id)}
                  purpose="logo"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
                  hint="SVG or a PNG with a transparent background works best. It is shown about 32 px tall. Up to 1 MB."
                  previewClass="h-16 w-40"
                  emptyLabel="No logo yet"
                />
                <Toggle checked={b.logoShowName} onChange={(v) => form.set('logoShowName', v)} label="Show the site name next to the logo" description="Turn off when the logo already contains the name." />
              </>
            )}
          </Section>

          <Section title="Browser icon (favicon)" description="The small icon in browser tabs and bookmarks.">
            <ImageUpload value={b.favicon} onChange={(id) => form.set('favicon', id)} purpose="favicon" accept="image/png,image/svg+xml,image/x-icon,.ico" hint="A square PNG (at least 64 × 64), SVG or ICO file, up to 256 KB. Without one, the site uses its built-in icon." />
          </Section>

          <Section title="Share image" description="Shown when the home page or a page without its own image is shared on WhatsApp, X, LinkedIn or Facebook.">
            <ImageUpload value={b.ogImage} onChange={(id) => form.set('ogImage', id)} purpose="og-image" accept="image/png,image/jpeg" hint="1200 × 630 px PNG or JPG, up to 2 MB. Without one, a card with your site name is generated." previewClass="h-24 w-[184px]" emptyLabel="Generated card" />
          </Section>

          <Section title="Contact">
            <Field id="b-email" label="Contact email" hint="Shown on the Contact page. Leave empty to show only the contact form.">
              <input id="b-email" type="email" value={b.contactEmail} onChange={(e) => form.set('contactEmail', e.target.value)} className={inputClass} placeholder="hello@example.com" />
            </Field>
          </Section>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start" aria-label="Preview">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Preview</p>
          <div className="overflow-hidden rounded-xl border border-border">
            <div className="flex items-center gap-2 border-b border-border bg-muted px-3 py-2">
              <span className="flex min-w-0 max-w-[220px] items-center gap-2 rounded-t-md bg-background px-3 py-1.5 text-xs">
                {b.favicon ? (
                  // eslint-disable-next-line @next/next/no-img-element -- preview
                  <img src={mediaUrl(b.favicon)} alt="" className="h-4 w-4 shrink-0" />
                ) : (
                  <Globe className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                )}
                <span className="truncate">
                  {b.siteName} - {b.tagline}
                </span>
                <X className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden />
              </span>
            </div>
            <div className="space-y-px bg-border">
              <div className="flex items-center justify-between bg-white px-4 py-3">
                <BrandLogo branding={b} size="sm"/>
                <span className="text-xs text-slate-500">Light</span>
              </div>
              <div className="dark flex items-center justify-between bg-slate-950 px-4 py-3">
                <BrandLogo branding={b} size="sm" />
                <span className="text-xs text-slate-400">Dark</span>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-border bg-card">
            {b.ogImage ? (
              // eslint-disable-next-line @next/next/no-img-element -- preview
              <img src={mediaUrl(b.ogImage)} alt="" className="aspect-[1200/630] w-full object-cover" />
            ) : (
              <div className="flex aspect-[1200/630] flex-col justify-between bg-gradient-to-br from-indigo-50 to-white p-4 text-slate-900">
                <BrandLogo branding={{ ...b, logoType: 'icon' }} size="sm"/>
                <p className="text-sm font-bold leading-tight">Everyday tools that respect your time and your data</p>
              </div>
            )}
            <div className="border-t border-border p-3">
              <p className="text-[11px] uppercase text-muted-foreground">yoursite.com</p>
              <p className="truncate text-sm font-semibold">
                {b.siteName} - {b.tagline}
              </p>
              <p className="line-clamp-2 text-xs text-muted-foreground">{b.description}</p>
            </div>
          </div>
        </aside>
      </div>

      <SaveBar dirty={form.dirty} saving={form.saving} onSave={form.save} onReset={form.reset} error={form.error} savedAt={form.savedAt} />
    </div>
  );
}
