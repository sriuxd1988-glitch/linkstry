'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ExternalLink, RotateCcw, Trash2 } from 'lucide-react';
import { Field, SaveBar, Section, Segmented, Toggle, inputClass } from '@/components/admin/ui';
import { MarkdownEditor, PAGE_PREVIEW_CLASS } from '@/components/admin/MarkdownEditor';
import { ContentStatusBadge } from '@/components/admin/ContentStatus';
import { STATUS_OPTIONS, toSlug, type ContentStatus, type PageEdit } from '@/lib/content-editor';
import type { PageEditorData } from '@/lib/content-server';
import { cn } from '@/lib/utils';

const BLANK: PageEdit = { title: '', slug: '', summary: '', content: '', status: 'DRAFT', seoTitle: '', robots: 'index, follow' };

export function PageEditor({ initial, meta: initialMeta }: { initial: PageEdit | null; meta: PageEditorData['meta'] | null }) {
  const router = useRouter();
  const isNew = !initialMeta;
  const [saved, setSaved] = useState<PageEdit>(initial ?? BLANK);
  const [edit, setEdit] = useState<PageEdit>(initial ?? BLANK);
  const [meta, setMeta] = useState(initialMeta);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const system = !!meta?.system;
  const dirty = isNew ? !!(edit.title || edit.content) : JSON.stringify(saved) !== JSON.stringify(edit);

  const set = <K extends keyof PageEdit>(key: K, v: PageEdit[K]) => {
    setError(null);
    setEdit((e) => ({ ...e, [key]: v, ...(key === 'title' && !slugTouched ? { slug: toSlug(String(v)) } : {}) }));
  };

  const send = async (url: string, method: string, body?: object) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
      const data = await res.json().catch(() => ({}));
      setSaving(false);
      if (!res.ok) {
        setError(data.error || 'Save failed');
        return null;
      }
      return data;
    } catch {
      setSaving(false);
      setError('Save failed. Check your connection.');
      return null;
    }
  };
  const apply = (data: PageEditorData) => {
    setSaved(data.edit);
    setEdit(data.edit);
    setMeta(data.meta);
    setSavedAt(Date.now());
  };

  const save = async () => {
    const data = await send(isNew ? '/api/admin/pages' : `/api/admin/pages/${meta!.id}`, isNew ? 'POST' : 'PUT', edit);
    if (!data) return;
    if (isNew) router.replace(`/admin/pages/${data.meta.id}`);
    else apply(data);
  };
  const restore = async () => {
    if (!window.confirm('Put back the original title, summary and text of this page? Your edits to them will be lost.')) return;
    const data = await send(`/api/admin/pages/${meta!.id}/reset`, 'POST');
    if (data) apply(data);
  };
  const remove = async () => {
    if (!window.confirm(`Delete “${saved.title}” for good? Links to /${saved.slug} will stop working.`)) return;
    if (await send(`/api/admin/pages/${meta!.id}`, 'DELETE')) router.push('/admin/pages');
  };

  return (
    <div className="max-w-5xl">
      <Link href="/admin/pages" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All pages
      </Link>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold sm:text-3xl">{isNew ? 'New page' : saved.title}</h1>
          {!isNew && (
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <ContentStatusBadge status={saved.status} />
              <span className="font-mono">/{saved.slug}</span>
              {system && <span>· built-in page</span>}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {system && meta!.editedFields.length > 0 && (
            <button type="button" onClick={restore} disabled={saving} className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50">
              <RotateCcw className="h-4 w-4" aria-hidden /> Restore original
            </button>
          )}
          {!isNew && saved.status === 'PUBLISHED' && (
            <a href={`/${saved.slug}`} target="_blank" rel="noopener" className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-2 text-sm font-medium hover:bg-accent">
              <ExternalLink className="h-4 w-4" aria-hidden /> View page
            </a>
          )}
        </div>
      </div>

      <div className="space-y-6">
        <Section title="Title and address">
          <Field id="pg-title" label="Title" count={edit.title.length} max={120}>
            <input id="pg-title" value={edit.title} onChange={(e) => set('title', e.target.value)} className={cn(inputClass, 'text-base font-medium')} maxLength={120} autoFocus={isNew} />
          </Field>
          <Field id="pg-slug" label="Address" hint={system ? 'Built-in pages keep their address.' : 'Changing it after publishing breaks links to the page.'}>
            <div className="flex items-center rounded-lg border border-input bg-background focus-within:ring-2 focus-within:ring-ring">
              <span className="pl-3 font-mono text-sm text-muted-foreground">yoursite.com/</span>
              <input
                id="pg-slug"
                value={edit.slug}
                readOnly={system}
                onChange={(e) => {
                  setSlugTouched(true);
                  set('slug', toSlug(e.target.value));
                }}
                className="min-w-0 flex-1 bg-transparent py-2 pr-3 font-mono text-sm focus:outline-none read-only:text-muted-foreground"
              />
            </div>
          </Field>
          <Field id="pg-summary" label="Summary" hint="Shown under the title, and as the description in search results." count={edit.summary.length} max={300}>
            <textarea id="pg-summary" rows={2} value={edit.summary} onChange={(e) => set('summary', e.target.value)} className={inputClass} maxLength={300} />
          </Field>
        </Section>

        <Section title="Text">
          <MarkdownEditor id="pg-content" value={edit.content} onChange={(v) => set('content', v)} previewClass={PAGE_PREVIEW_CLASS} placeholder={'## A section heading\n\nYour text here.'} />
        </Section>

        <Section title="Publishing">
          <Field label="Status" hint={edit.status === 'PUBLISHED' ? 'Live on the site.' : edit.status === 'DRAFT' ? 'Not on the site yet.' : 'Taken off the site; its address shows “not found”.'}>
            <Segmented label="Status" value={edit.status} onChange={(v) => set('status', v as ContentStatus)} options={Object.entries(STATUS_OPTIONS).map(([value, label]) => ({ value: value as ContentStatus, label }))} />
          </Field>
          <Field id="pg-seo-title" label="SEO title" hint="Leave empty to use the title.">
            <input id="pg-seo-title" value={edit.seoTitle} onChange={(e) => set('seoTitle', e.target.value)} placeholder={edit.title} className={inputClass} maxLength={120} />
          </Field>
          <Toggle checked={edit.robots === 'index, follow'} onChange={(v) => set('robots', v ? 'index, follow' : 'noindex, follow')} label="Show in search results" description="Turn off for pages meant only for people with the link, like a thank-you page." />
        </Section>

        {!isNew && !system && (
          <div className="flex justify-end">
            <button type="button" onClick={remove} disabled={saving} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 dark:hover:bg-red-950/40">
              <Trash2 className="h-4 w-4" aria-hidden /> Delete page
            </button>
          </div>
        )}
      </div>

      <SaveBar dirty={dirty} saving={saving} onSave={save} onReset={() => setEdit(saved)} error={error} savedAt={savedAt} />
    </div>
  );
}
