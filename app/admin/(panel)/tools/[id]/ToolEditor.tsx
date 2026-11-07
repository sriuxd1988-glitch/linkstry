'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowLeft, ArrowUp, Crown, ExternalLink, EyeOff, Globe, Info, Lock, Plus, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react';
import { Field, SaveBar, Section, Segmented, Toggle, inputClass } from '@/components/admin/ui';
import { PairListEditor, StringListEditor } from '@/components/admin/ListEditors';
import { ACCESS_HINT, ACCESS_LABEL, ACCESS_LEVELS, type ToolAccess } from '@/lib/tool-access';
import { ROBOTS_OPTIONS, type RobotsOption, type ToolEdit } from '@/lib/tool-editor';
import type { ToolEditorMeta } from '@/lib/tool-editor-server';
import { cn } from '@/lib/utils';
import { STATUS_LABEL, STATUS_STYLE } from '../ToolsTable';

const TABS = ['Details', 'Access', 'Guide', 'FAQs', 'SEO'] as const;
type Tab = (typeof TABS)[number];
const ACCESS_ICON: Record<ToolAccess, typeof Globe> = { PUBLIC: Globe, FREE: Lock, PAID: Crown };
const FIELD_LABEL: Record<string, string> = { name: 'name', shortDesc: 'short description', longDesc: 'long description', categoryId: 'category', featured: 'featured', sortOrder: 'order', guide: 'guide', faqs: 'FAQs' };

export function ToolEditor({ initial, meta: initialMeta, categories }: { initial: ToolEdit; meta: ToolEditorMeta; categories: { id: string; name: string }[] }) {
  const [saved, setSaved] = useState(initial);
  const [edit, setEdit] = useState(initial);
  const [meta, setMeta] = useState(initialMeta);
  const [tab, setTab] = useState<Tab>('Details');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const dirty = JSON.stringify(saved) !== JSON.stringify(edit);

  const set = <K extends keyof ToolEdit>(key: K, v: ToolEdit[K]) => {
    setError(null);
    setEdit((e) => ({ ...e, [key]: v }));
  };
  const setGuide = <K extends keyof ToolEdit['guide']>(key: K, v: ToolEdit['guide'][K]) => set('guide', { ...edit.guide, [key]: v });
  const setSeo = <K extends keyof ToolEdit['seo']>(key: K, v: ToolEdit['seo'][K]) => set('seo', { ...edit.seo, [key]: v });

  const applyResponse = (data: { edit: ToolEdit; meta: ToolEditorMeta }) => {
    setSaved(data.edit);
    setEdit(data.edit);
    setMeta(data.meta);
    setSavedAt(Date.now());
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/tools/${meta.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(edit) });
      const data = await res.json().catch(() => ({}));
      if (res.ok) applyResponse(data);
      else setError(data.error || 'Save failed');
    } catch {
      setError('Save failed. Check your connection.');
    }
    setSaving(false);
  };

  const restore = async () => {
    if (!window.confirm('Put back the original name, descriptions, guide, FAQs, category and order from the catalog? Status, access and SEO stay as they are.')) return;
    setSaving(true);
    setError(null);
    const res = await fetch(`/api/admin/tools/${meta.id}/reset`, { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    if (res.ok) applyResponse(data);
    else setError(data.error || 'Restore failed');
    setSaving(false);
  };

  const faqs = edit.faqs;
  const moveFaq = (i: number, by: number) => {
    const next = [...faqs];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    set('faqs', next);
  };
  // Empty fields use the suggestions written for search (worked out from the saved name and description)
  const seoTitle = edit.seo.title || meta.suggested.title;
  const seoDesc = edit.seo.description || meta.suggested.description;

  return (
    <div className="max-w-5xl">
      <Link href="/admin/tools" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All tools
      </Link>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold sm:text-3xl">{saved.name}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', STATUS_STYLE[saved.status])}>{STATUS_LABEL[saved.status]}</span>
            <span className="font-mono">/tools/{meta.slug}</span>
            <span>· runs {meta.mode === 'SERVER' ? 'on the server' : 'in the browser'}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {meta.editedFields.length > 0 && (
            <button type="button" onClick={restore} disabled={saving} className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50" title={`Edited: ${meta.editedFields.map((f) => FIELD_LABEL[f] ?? f).join(', ')}`}>
              <RotateCcw className="h-4 w-4" aria-hidden /> Restore original
            </button>
          )}
          {saved.status === 'PUBLISHED' && (
            <a href={`/tools/${meta.slug}`} target="_blank" rel="noopener" className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-2 text-sm font-medium hover:bg-accent">
              <ExternalLink className="h-4 w-4" aria-hidden /> View page
            </a>
          )}
        </div>
      </div>

      {meta.editedFields.length > 0 && (
        <p className="mb-4 flex items-start gap-2 rounded-lg bg-muted/60 p-3 text-sm text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            You changed its {meta.editedFields.map((f) => FIELD_LABEL[f] ?? f).join(', ')}. Catalog updates will not overwrite these; “Restore original” puts the catalog version back.
          </span>
        </p>
      )}

      <div role="tablist" aria-label="Tool settings" className="mb-5 flex gap-1 overflow-x-auto border-b border-border">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn('-mb-px whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium transition-colors', tab === t ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}
          >
            {t}
            {t === 'FAQs' && <span className="ml-1.5 rounded-full bg-muted px-1.5 text-xs">{faqs.length}</span>}
          </button>
        ))}
      </div>

      <div role="tabpanel" aria-label={tab} className="space-y-6">
        {tab === 'Details' && (
          <>
            <Section title="Name and descriptions">
              <Field id="t-name" label="Name" count={edit.name.length} max={120}>
                <input id="t-name" value={edit.name} onChange={(e) => set('name', e.target.value)} className={inputClass} maxLength={120} />
              </Field>
              <Field id="t-short" label="Short description" hint="Shown under the name on the tool page and in lists." count={edit.shortDesc.length} max={300}>
                <textarea id="t-short" rows={2} value={edit.shortDesc} onChange={(e) => set('shortDesc', e.target.value)} className={inputClass} maxLength={300} />
              </Field>
              <Field id="t-long" label="Introduction (optional)" hint="A paragraph under the short description on the tool page.">
                <textarea id="t-long" rows={4} value={edit.longDesc} onChange={(e) => set('longDesc', e.target.value)} className={inputClass} maxLength={10000} />
              </Field>
            </Section>
            <Section title="Publishing">
              <Field label="Status" hint={edit.status === 'PUBLISHED' ? 'Live on the site.' : 'Not shown on the site; its page returns “not found”.'}>
                <Segmented label="Status" value={edit.status} onChange={(v) => set('status', v)} options={(['PUBLISHED', 'DRAFT', 'DISABLED', 'ARCHIVED'] as const).map((s) => ({ value: s, label: STATUS_LABEL[s] }))} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="t-cat" label="Category">
                  <select id="t-cat" value={edit.categoryId} onChange={(e) => set('categoryId', e.target.value)} className={inputClass}>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field id="t-order" label="Order in its category" hint="Lower numbers come first.">
                  <input id="t-order" type="number" min={0} max={10000} value={edit.sortOrder} onChange={(e) => set('sortOrder', Math.max(0, Math.min(10000, Math.round(Number(e.target.value) || 0))))} className={inputClass} />
                </Field>
              </div>
              <Toggle checked={edit.featured} onChange={(v) => set('featured', v)} label="Featured" description="Shown in the homepage's Featured tools and the popular links under the search box." />
            </Section>
          </>
        )}

        {tab === 'Access' && (
          <Section title="Who can use this tool" description="The guide, FAQs and page text stay visible to everyone, so the page still shows in search results.">
            <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Who can use this tool">
              {ACCESS_LEVELS.map((a) => {
                const Icon = ACCESS_ICON[a];
                return (
                  <button
                    key={a}
                    type="button"
                    role="radio"
                    aria-checked={edit.access === a}
                    onClick={() => set('access', a)}
                    className={cn('rounded-xl border-2 p-4 text-left transition-colors', edit.access === a ? 'border-primary bg-primary/5' : 'border-border hover:bg-accent')}
                  >
                    <Icon className={cn('h-5 w-5', edit.access === a ? 'text-primary' : 'text-muted-foreground')} aria-hidden />
                    <p className="mt-2 font-semibold">{ACCESS_LABEL[a]}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">{ACCESS_HINT[a]}</p>
                  </button>
                );
              })}
            </div>
            {edit.access !== 'PUBLIC' && (
              <p className="flex items-start gap-2 rounded-lg bg-muted/60 p-3 text-sm">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                <span>
                  {meta.mode === 'SERVER'
                    ? 'This tool runs on the server, so it is fully protected: the server refuses anyone without access.'
                    : 'This tool runs in the visitor’s browser. Visitors without access see a sign-in or upgrade message instead of the tool, but a technical person could still find its code, so don’t rely on this for anything secret.'}{' '}
                  Locked tools can’t be embedded on other websites.
                </span>
              </p>
            )}
          </Section>
        )}

        {tab === 'Guide' && (
          <>
            <Section title="How it works" description="The numbered steps on the tool page.">
              <StringListEditor items={edit.guide.howItWorks} onChange={(v) => setGuide('howItWorks', v)} label="Step" numbered />
            </Section>
            <Section title="What you need">
              <StringListEditor items={edit.guide.requirements} onChange={(v) => setGuide('requirements', v)} label="Requirement" />
            </Section>
            <Section title="Tips">
              <StringListEditor items={edit.guide.tips} onChange={(v) => setGuide('tips', v)} label="Tip" />
            </Section>
            <Section title="Limitations">
              <StringListEditor items={edit.guide.limitations} onChange={(v) => setGuide('limitations', v)} label="Limitation" />
            </Section>
            <Section title="Privacy note">
              <Field id="t-privacy" label="Where the tool runs and what data leaves the browser">
                <textarea id="t-privacy" rows={2} value={edit.guide.privacy} onChange={(e) => setGuide('privacy', e.target.value)} className={inputClass} maxLength={1000} />
              </Field>
            </Section>
            <Section title="Worked examples">
              <PairListEditor
                items={edit.guide.workedExamples}
                onChange={(v) => setGuide('workedExamples', v)}
                label="Example"
                max={10}
                get={(x) => [x.title, x.text]}
                make={(title, text) => ({ title, text })}
                firstLabel="Title"
                secondLabel="Explanation"
              />
            </Section>
            <Section title="Definitions">
              <PairListEditor items={edit.guide.definitions} onChange={(v) => setGuide('definitions', v)} label="Definition" max={30} get={(x) => x} make={(a, b): [string, string] => [a, b]} firstLabel="Term" secondLabel="Meaning" />
            </Section>
            {(meta.formulaCount > 0 || meta.exampleCount > 0) && (
              <p className="flex items-start gap-2 rounded-lg bg-muted/60 p-3 text-sm text-muted-foreground">
                <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>
                  {[meta.formulaCount && `${meta.formulaCount} ${meta.formulaCount === 1 ? 'formula' : 'formulas'}`, meta.exampleCount && `${meta.exampleCount} “Try an example” ${meta.exampleCount === 1 ? 'button' : 'buttons'}`].filter(Boolean).join(' and ')} are tied to how the tool calculates, so a developer changes them in the
                  code. They are kept as they are.
                </span>
              </p>
            )}
          </>
        )}

        {tab === 'FAQs' && (
          <Section
            title="Frequently asked questions"
            description="Shown at the bottom of the tool page, and to search engines as FAQ results."
            aside={
              <button
                type="button"
                onClick={() => set('faqs', [...faqs, { question: '', answer: '', hidden: false }])}
                disabled={faqs.length >= 30}
                className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-40"
              >
                <Plus className="h-4 w-4" aria-hidden /> Add FAQ
              </button>
            }
          >
            {faqs.length === 0 && <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No FAQs yet.</p>}
            {faqs.map((f, i) => (
              <div key={i} className={cn('rounded-lg border border-border p-3', f.hidden && 'opacity-60')}>
                <div className="flex items-start gap-2">
                  <div className="flex-1 space-y-2">
                    <input
                      value={f.question}
                      onChange={(e) => set('faqs', faqs.map((x, j) => (j === i ? { ...x, question: e.target.value } : x)))}
                      placeholder="Question"
                      aria-label={`FAQ ${i + 1} question`}
                      className={cn(inputClass, 'font-medium', !f.question.trim() && 'border-red-400')}
                    />
                    <textarea
                      value={f.answer}
                      onChange={(e) => set('faqs', faqs.map((x, j) => (j === i ? { ...x, answer: e.target.value } : x)))}
                      rows={3}
                      placeholder="Answer"
                      aria-label={`FAQ ${i + 1} answer`}
                      className={cn(inputClass, !f.answer.trim() && 'border-red-400')}
                    />
                  </div>
                  <div className="flex shrink-0 flex-col gap-0.5 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => set('faqs', faqs.map((x, j) => (j === i ? { ...x, hidden: !x.hidden } : x)))}
                      aria-pressed={f.hidden}
                      aria-label={f.hidden ? `Show FAQ ${i + 1}` : `Hide FAQ ${i + 1}`}
                      title={f.hidden ? 'Hidden from the page' : 'Shown on the page'}
                      className={cn('rounded-md p-2 hover:bg-accent', f.hidden ? 'text-primary' : 'text-muted-foreground')}
                    >
                      <EyeOff className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => moveFaq(i, -1)} disabled={i === 0} aria-label={`Move FAQ ${i + 1} up`} className="rounded-md p-2 text-muted-foreground hover:bg-accent disabled:opacity-30">
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => moveFaq(i, 1)} disabled={i === faqs.length - 1} aria-label={`Move FAQ ${i + 1} down`} className="rounded-md p-2 text-muted-foreground hover:bg-accent disabled:opacity-30">
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => set('faqs', faqs.filter((_, j) => j !== i))} aria-label={`Remove FAQ ${i + 1}`} className="rounded-md p-2 text-muted-foreground hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </Section>
        )}

        {tab === 'SEO' && (
          <>
            <Section title="Search result" description="Leave a field empty to use the suggestion, written around what people search for. Your own text always wins.">
              <div className="rounded-lg border border-border bg-background p-4" aria-label="Search result preview">
                <p className="truncate text-xs text-muted-foreground">yoursite.com › tools › {meta.slug}</p>
                <p className={cn('mt-0.5 truncate text-lg', seoTitle.length > 60 ? 'text-amber-600' : 'text-[#1a0dab] dark:text-[#8ab4f8]')}>{seoTitle}</p>
                <p className="line-clamp-2 text-sm text-muted-foreground">{seoDesc}</p>
              </div>
              <Field id="t-seo-title" label="Title" hint="Up to about 60 characters show in Google." count={edit.seo.title.length} max={60}>
                <input id="t-seo-title" value={edit.seo.title} onChange={(e) => setSeo('title', e.target.value)} placeholder={meta.suggested.title} className={inputClass} maxLength={120} />
              </Field>
              <Field id="t-seo-desc" label="Description" hint="120-160 characters works best." count={edit.seo.description.length} max={160}>
                <textarea id="t-seo-desc" rows={3} value={edit.seo.description} onChange={(e) => setSeo('description', e.target.value)} placeholder={meta.suggested.description} className={inputClass} maxLength={320} />
              </Field>
              <div>
                <p className="mb-1.5 text-sm font-medium">Keywords this page targets</p>
                <ul className="flex flex-wrap gap-1.5 text-xs">
                  {meta.suggested.keywords.map((k) => (
                    <li key={k} className="rounded-full bg-muted px-2.5 py-1">
                      {k}
                    </li>
                  ))}
                </ul>
                <p className="mt-1.5 text-xs text-muted-foreground">Use the main one in your title and description if you write your own.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="t-robots" label="Search engines">
                  <select id="t-robots" value={edit.seo.robots} onChange={(e) => setSeo('robots', e.target.value as RobotsOption)} className={inputClass}>
                    {Object.entries(ROBOTS_OPTIONS).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field id="t-canonical" label="Canonical address (advanced)" hint="Only when another page is the main version of this one.">
                  <input id="t-canonical" value={edit.seo.canonical} onChange={(e) => setSeo('canonical', e.target.value.trim())} placeholder={`/tools/${meta.slug}`} className={cn(inputClass, 'font-mono text-xs')} />
                </Field>
              </div>
            </Section>
            <Section title="When shared" description="The text on WhatsApp, X, LinkedIn and Facebook previews.">
              <Field id="t-og-title" label="Share title">
                <input id="t-og-title" value={edit.seo.ogTitle} onChange={(e) => setSeo('ogTitle', e.target.value)} placeholder={edit.name} className={inputClass} maxLength={120} />
              </Field>
              <Field id="t-og-desc" label="Share description">
                <textarea id="t-og-desc" rows={2} value={edit.seo.ogDescription} onChange={(e) => setSeo('ogDescription', e.target.value)} placeholder={edit.shortDesc} className={inputClass} maxLength={320} />
              </Field>
            </Section>
          </>
        )}
      </div>

      <SaveBar dirty={dirty} saving={saving} onSave={save} onReset={() => setEdit(saved)} error={error} savedAt={savedAt} />
    </div>
  );
}
