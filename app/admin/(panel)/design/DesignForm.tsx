'use client';

import { AlertTriangle, ArrowRight, Calculator, CheckCircle2, Search } from 'lucide-react';
import { BrandLogo } from '@/components/site/BrandLogo';
import { Field, PageHeader, SaveBar, Section, Segmented, Toggle, inputClass, useSiteSection } from '@/components/admin/ui';
import { WHITE_TEXT, contrastRatio, darkShade, designCss, textOn } from '@/lib/design-tokens';
import { DEFAULT_DESIGN, FONTS, NEUTRALS, RADII, fontVar, type Branding, type Design, type FontKey, type Neutral, type Radius } from '@/lib/site-config';
import { cn } from '@/lib/utils';

const SWATCHES = [
  { name: 'Violet', hex: '#864FFE' },
  { name: 'Indigo', hex: '#4F46E5' },
  { name: 'Blue', hex: '#2563EB' },
  { name: 'Sky', hex: '#0284C7' },
  { name: 'Teal', hex: '#0D9488' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Purple', hex: '#7C3AED' },
  { name: 'Rose', hex: '#E11D48' },
  { name: 'Orange', hex: '#EA580C' },
  { name: 'Slate', hex: '#334155' },
];

const NEUTRAL_SAMPLE: Record<Neutral, string> = { cool: '#686873', slate: '#64748B', gray: '#6B7280', zinc: '#71717A', neutral: '#737373', stone: '#78716C' };

/** How readable the brand colour is, as text on white and on the dark background */
function ContrastNote({ hex }: { hex: string }) {
  const onWhite = contrastRatio(hex, '#FFFFFF');
  const onDark = contrastRatio(darkShade(hex), '#0B0B10');
  const ok = onWhite >= 4.5 && onDark >= 4.5;
  return (
    <p className={cn('flex items-start gap-2 rounded-lg p-3 text-sm', ok ? 'bg-green-50 text-green-800 dark:bg-green-950/40 dark:text-green-300' : 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300')}>
      {ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />}
      <span>
        Links and highlighted text: {onWhite.toFixed(1)}:1 on light, {onDark.toFixed(1)}:1 on dark.{' '}
        {ok ? 'Easy to read in both themes.' : 'Below 4.5:1 is hard to read for some people. Try a darker (or for dark mode, a brighter) shade.'}
      </span>
    </p>
  );
}

function Preview({ design, branding, dark }: { design: Design; branding: Branding; dark: boolean }) {
  return (
    <div data-design-preview className={cn('overflow-hidden rounded-xl border border-border bg-background text-foreground', dark && 'dark')} style={{ fontFamily: 'var(--font-body)' }}>
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <BrandLogo branding={branding} size="sm" />
        <span className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">Log in</span>
      </div>
      <div className="space-y-4 p-4">
        <div>
          <h3 className="text-xl font-bold">
            Every calculator you need, <span className="text-primary">in one place.</span>
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">Real formulas, step-by-step working and instant charts.</p>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-input px-3 py-2 text-sm text-muted-foreground">
          <Search className="h-4 w-4" aria-hidden /> Search tools
        </div>
        <div className="rounded-lg border border-border bg-card p-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/10 text-primary">
              <Calculator className="h-4 w-4" aria-hidden />
            </span>
            <div>
              <p className="text-sm font-semibold">Home Loan EMI Calculator</p>
              <p className="text-xs text-muted-foreground">Monthly EMI, interest and schedule</p>
            </div>
          </div>
          <div className="mt-3 rounded-md bg-muted p-2">
            <p className="text-xs text-muted-foreground">Monthly payment</p>
            <p className="text-lg font-bold text-primary">₹43,391</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground">
            Calculate <ArrowRight className="h-4 w-4" aria-hidden />
          </span>
          <span className="rounded-lg border border-border px-3 py-2 text-sm font-medium">Reset</span>
          <span className="rounded-lg bg-secondary px-3 py-2 text-sm text-secondary-foreground">Copy</span>
        </div>
      </div>
    </div>
  );
}

export function DesignForm({ initial, branding }: { initial: Design; branding: Branding }) {
  const form = useSiteSection('design', initial);
  const d = form.value;
  const validHex = /^#[0-9a-f]{6}$/i.test(d.primary);
  const previewCss = validHex ? designCss(d, fontVar, { scope: '[data-design-preview]', full: true }) : '';

  return (
    <div className="max-w-6xl">
      <PageHeader title="Design system" description="Colours, fonts and shapes used across the whole site. The preview shows your changes before you publish them.">
        <button type="button" onClick={() => form.setValue(DEFAULT_DESIGN)} className="rounded-full border border-border px-3 py-2 text-sm font-medium hover:bg-accent">
          Restore defaults
        </button>
      </PageHeader>

      <style dangerouslySetInnerHTML={{ __html: previewCss }} />

      <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          <Section title="Brand colour" description="Buttons, links, highlights and focus rings. Dark mode uses a slightly brighter shade automatically.">
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Preset colours">
              {SWATCHES.map((s) => (
                <button
                  key={s.hex}
                  type="button"
                  role="radio"
                  aria-checked={d.primary.toUpperCase() === s.hex}
                  title={s.name}
                  aria-label={s.name}
                  onClick={() => form.set('primary', s.hex)}
                  className={cn('h-9 w-9 rounded-full border-2 transition-transform hover:scale-110', d.primary.toUpperCase() === s.hex ? 'border-foreground' : 'border-transparent')}
                  style={{ background: s.hex }}
                />
              ))}
            </div>
            <Field id="d-primary" label="Custom colour" hint={validHex ? `Text on buttons is ${textOn(d.primary) === WHITE_TEXT ? 'white' : 'dark'} for the best contrast.` : 'Use a six-digit hex colour like #864FFE.'}>
              <div className="flex items-center gap-2">
                <input type="color" value={validHex ? d.primary : '#864FFE'} onChange={(e) => form.set('primary', e.target.value.toUpperCase())} className="h-10 w-14 cursor-pointer rounded-lg border border-input bg-background p-1" aria-label="Pick a colour" />
                <input id="d-primary" value={d.primary} onChange={(e) => form.set('primary', e.target.value.trim())} className={cn(inputClass, 'w-32 font-mono uppercase')} maxLength={7} />
              </div>
            </Field>
            {validHex && <ContrastNote hex={d.primary} />}
          </Section>

          <Section title="Neutral colours" description="The greys used for backgrounds, borders and secondary text.">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5" role="radiogroup" aria-label="Neutral colours">
              {NEUTRALS.map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={d.neutral === n}
                  onClick={() => form.set('neutral', n)}
                  className={cn('flex items-center gap-2 rounded-lg border p-2.5 text-sm font-medium capitalize transition-colors', d.neutral === n ? 'border-primary bg-primary/5' : 'border-border hover:bg-accent')}
                >
                  <span className="h-5 w-5 rounded-full" style={{ background: NEUTRAL_SAMPLE[n] }} aria-hidden /> {n}
                </button>
              ))}
            </div>
          </Section>

          <Section title="Typography" description="Fonts are hosted on this site, so they load fast and need no outside requests.">
            <div className="grid gap-4 sm:grid-cols-2">
              {(
                [
                  ['font', 'Body text'],
                  ['headingFont', 'Headings'],
                ] as const
              ).map(([key, label]) => (
                <Field key={key} id={`d-${key}`} label={label}>
                  <select id={`d-${key}`} value={d[key]} onChange={(e) => form.set(key, e.target.value as FontKey)} className={inputClass} style={{ fontFamily: `var(${fontVar(d[key])})` }}>
                    {Object.entries(FONTS).map(([k, name]) => (
                      <option key={k} value={k}>
                        {name}
                      </option>
                    ))}
                  </select>
                </Field>
              ))}
            </div>
            <div className="rounded-lg bg-muted/60 p-4">
              <p className="text-2xl font-bold" style={{ fontFamily: `var(${fontVar(d.headingFont)})` }}>
                The quick brown fox
              </p>
              <p className="mt-1 text-sm text-muted-foreground" style={{ fontFamily: `var(${fontVar(d.font)})` }}>
                Jumps over the lazy dog - 0123456789 ₹ $ € %
              </p>
            </div>
          </Section>

          <Section title="Corners" description="How rounded cards, buttons and inputs are.">
            <Segmented label="Corner style" value={d.radius} onChange={(v) => form.set('radius', v as Radius)} options={Object.entries(RADII).map(([value, label]) => ({ value: value as Radius, label }))} />
          </Section>

          <Section title="Light and dark mode">
            <Field label="Default for new visitors">
              <Segmented
                label="Default theme"
                value={d.defaultTheme}
                onChange={(v) => form.set('defaultTheme', v)}
                options={[
                  { value: 'system', label: 'Follow device' },
                  { value: 'light', label: 'Light' },
                  { value: 'dark', label: 'Dark' },
                ]}
              />
            </Field>
            <Toggle checked={d.themeToggle} onChange={(v) => form.set('themeToggle', v)} label="Show the light/dark switch in the header" description="Visitors who already chose a theme keep it." />
          </Section>
        </div>

        <aside className="space-y-3 xl:sticky xl:top-24 xl:self-start" aria-label="Preview">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Live preview</p>
          {validHex ? (
            <>
              <Preview design={d} branding={branding} dark={false} />
              <Preview design={d} branding={branding} dark />
            </>
          ) : (
            <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Enter a valid colour to see the preview.</p>
          )}
        </aside>
      </div>

      <SaveBar dirty={form.dirty} saving={form.saving} onSave={form.save} onReset={form.reset} error={form.error} savedAt={form.savedAt} />
    </div>
  );
}
