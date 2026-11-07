'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ExternalLink, Info, RotateCcw, Trash2 } from 'lucide-react';
import { Field, ImageUpload, SaveBar, Section, Segmented, inputClass } from '@/components/admin/ui';
import { MarkdownEditor, PAGE_PREVIEW_CLASS } from '@/components/admin/MarkdownEditor';
import { ContentStatusBadge } from '@/components/admin/ContentStatus';
import { BlogIcon } from '@/components/blog/BlogIcon';
import { BLOG_ICONS, coverUrl } from '@/lib/blog/articles';
import { STATUS_OPTIONS, toSlug, type BlogPostEdit, type ContentStatus } from '@/lib/content-editor';
import { fromLocalInput, toLocalInput } from '@/lib/site-config';
import type { PostEditorData } from '@/lib/content-server';
import { cn } from '@/lib/utils';

const BLANK: BlogPostEdit = {
  title: '',
  slug: '',
  description: '',
  category: '',
  image: 'photo-1498050108023-c5249f4df085',
  icon: 'sparkles',
  intro: '',
  body: '',
  status: 'DRAFT',
  publishedAt: new Date().toISOString(),
  seoTitle: '',
  seoDescription: '',
};

export function BlogEditor({ initial, meta: initialMeta, categories }: { initial: BlogPostEdit | null; meta: PostEditorData['meta'] | null; categories: string[] }) {
  const router = useRouter();
  const isNew = !initialMeta;
  const [saved, setSaved] = useState<BlogPostEdit>(initial ?? BLANK);
  const [edit, setEdit] = useState<BlogPostEdit>(initial ?? BLANK);
  const [meta, setMeta] = useState(initialMeta);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const isGuide = meta?.kind === 'GUIDE';
  const dirty = isNew ? !!(edit.title || edit.body) : JSON.stringify(saved) !== JSON.stringify(edit);
  const scheduled = edit.status === 'PUBLISHED' && new Date(edit.publishedAt) > new Date();

  const set = <K extends keyof BlogPostEdit>(key: K, v: BlogPostEdit[K]) => {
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

  const save = async () => {
    const data = await send(isNew ? '/api/admin/blog' : `/api/admin/blog/${meta!.id}`, isNew ? 'POST' : 'PUT', edit);
    if (!data) return;
    if (isNew) {
      router.replace(`/admin/blog/${data.meta.id}`);
      return;
    }
    setSaved(data.edit);
    setEdit(data.edit);
    setMeta(data.meta);
    setSavedAt(Date.now());
  };

  const restore = async () => {
    if (!window.confirm('Put back this guide’s original title, description, category, cover and icon? Its intro, status and SEO stay as they are.')) return;
    const data = await send(`/api/admin/blog/${meta!.id}/reset`, 'POST');
    if (!data) return;
    setSaved(data.edit);
    setEdit(data.edit);
    setMeta(data.meta);
    setSavedAt(Date.now());
  };

  const remove = async () => {
    if (!window.confirm(`Delete “${saved.title}” for good? To keep it but take it off the site, set it to Hidden instead.`)) return;
    if (await send(`/api/admin/blog/${meta!.id}`, 'DELETE')) router.push('/admin/blog');
  };

  const uploaded = edit.image.startsWith('media:') ? edit.image.slice(6) : null;

  return (
    <div className="max-w-5xl">
      <Link href="/admin/blog" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All posts
      </Link>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold sm:text-3xl">{isNew ? 'New article' : saved.title}</h1>
          {!isNew && (
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <ContentStatusBadge status={saved.status} scheduled={saved.status === 'PUBLISHED' && new Date(saved.publishedAt) > new Date()} />
              <span>{isGuide ? 'Tool guide' : 'Article'}</span>
              <span className="font-mono">/blog/{saved.slug}</span>
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {isGuide && meta!.editedFields.length > 0 && (
            <button type="button" onClick={restore} disabled={saving} className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50">
              <RotateCcw className="h-4 w-4" aria-hidden /> Restore original
            </button>
          )}
          {!isNew && saved.status === 'PUBLISHED' && (
            <a href={`/blog/${saved.slug}`} target="_blank" rel="noopener" className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-2 text-sm font-medium hover:bg-accent">
              <ExternalLink className="h-4 w-4" aria-hidden /> View post
            </a>
          )}
        </div>
      </div>

      <div className="space-y-6">
        <Section title="Title and summary">
          <Field id="b-title" label="Title" count={edit.title.length} max={120}>
            <input id="b-title" value={edit.title} onChange={(e) => set('title', e.target.value)} className={cn(inputClass, 'text-base font-medium')} maxLength={120} autoFocus={isNew} />
          </Field>
          <Field id="b-slug" label="Address" hint={isGuide ? 'A guide’s address follows its tool.' : 'Changing it after publishing breaks links people have shared.'}>
            <div className="flex items-center rounded-lg border border-input bg-background focus-within:ring-2 focus-within:ring-ring">
              <span className="pl-3 font-mono text-sm text-muted-foreground">/blog/</span>
              <input
                id="b-slug"
                value={edit.slug}
                readOnly={isGuide}
                onChange={(e) => {
                  setSlugTouched(true);
                  set('slug', toSlug(e.target.value));
                }}
                className="min-w-0 flex-1 bg-transparent py-2 pr-3 font-mono text-sm focus:outline-none read-only:text-muted-foreground"
              />
            </div>
          </Field>
          <Field id="b-desc" label="Short description" hint="Shown on the blog card and in search results." count={edit.description.length} max={300}>
            <textarea id="b-desc" rows={2} value={edit.description} onChange={(e) => set('description', e.target.value)} className={inputClass} maxLength={300} />
          </Field>
          <Field id="b-cat" label="Category" hint="Pick one in use or type a new one.">
            <input id="b-cat" value={edit.category} onChange={(e) => set('category', e.target.value)} list="b-cats" className={inputClass} maxLength={40} />
            <datalist id="b-cats">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
        </Section>

        <Section title="Cover and icon">
          <div className="grid gap-5 md:grid-cols-[260px_1fr]">
            <div className="overflow-hidden rounded-xl border border-border bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element -- preview of the chosen cover */}
              <img src={coverUrl(edit.image, 520)} alt="" className="aspect-[16/10] w-full object-cover" />
            </div>
            <div className="space-y-4">
              <ImageUpload value={uploaded} onChange={(id) => set('image', id ? `media:${id}` : BLANK.image)} purpose="blog-image" accept="image/png,image/jpeg,image/webp" hint="Upload your own (PNG, JPG or WebP, up to 3 MB, ideally 1600 × 1000)…" previewClass="h-12 w-20" emptyLabel="None" />
              <Field id="b-unsplash" label="…or an Unsplash photo id" hint="From an Unsplash photo address, e.g. photo-1518770660439-4636190af475.">
                <input id="b-unsplash" value={uploaded ? '' : edit.image} onChange={(e) => set('image', e.target.value.trim())} placeholder="photo-…" className={cn(inputClass, 'font-mono text-xs')} />
              </Field>
              <Field label="Icon on the card">
                <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Card icon">
                  {BLOG_ICONS.map((icon) => (
                    <button
                      key={icon}
                      type="button"
                      role="radio"
                      aria-checked={edit.icon === icon}
                      aria-label={icon}
                      onClick={() => set('icon', icon)}
                      className={cn('flex h-9 w-9 items-center justify-center rounded-lg border', edit.icon === icon ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:bg-accent')}
                    >
                      <BlogIcon name={icon} size={16} />
                    </button>
                  ))}
                </div>
              </Field>
            </div>
          </div>
        </Section>

        {isGuide ? (
          <Section title="Introduction (optional)" description="Your own text above the guide. The rest of the guide is built from the tool, so it stays up to date with it.">
            <p className="flex items-start gap-2 rounded-lg bg-muted/60 p-3 text-sm text-muted-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>
                To change the steps, tips, examples or FAQs, edit them on the tool in{' '}
                <Link href={`/admin/tools?q=${meta!.toolSlug}`} className="text-primary hover:underline">
                  Tools
                </Link>
                ; the guide follows.
              </span>
            </p>
            <MarkdownEditor id="b-intro" value={edit.intro} onChange={(v) => set('intro', v)} previewClass={PAGE_PREVIEW_CLASS} rows={8} placeholder="Optional. A personal note, a tip, or why this tool matters." />
          </Section>
        ) : (
          <Section title="Article">
            <MarkdownEditor id="b-body" value={edit.body} onChange={(v) => set('body', v)} previewClass={PAGE_PREVIEW_CLASS} placeholder={'Start writing…\n\n## A section heading\n\nText with **bold**, _italic_ and [links](https://example.com).'} />
          </Section>
        )}

        <Section title="Publishing">
          <Field label="Status" hint={edit.status === 'PUBLISHED' ? (scheduled ? 'Scheduled: it appears on the date below.' : 'Live on the site.') : edit.status === 'DRAFT' ? 'Only you can see it, here.' : 'Taken off the site.'}>
            <Segmented label="Status" value={edit.status} onChange={(v) => set('status', v as ContentStatus)} options={Object.entries(STATUS_OPTIONS).map(([value, label]) => ({ value: value as ContentStatus, label }))} />
          </Field>
          {!isGuide && (
            <Field id="b-date" label="Publish date" hint={`Pick a future date to schedule it. Your time zone: ${Intl.DateTimeFormat().resolvedOptions().timeZone}.`}>
              <input id="b-date" type="datetime-local" value={toLocalInput(edit.publishedAt)} onChange={(e) => e.target.value && set('publishedAt', fromLocalInput(e.target.value))} className={cn(inputClass, 'w-auto')} />
            </Field>
          )}
        </Section>

        <Section title="Search engines" description="Leave empty to use the title and short description.">
          <Field id="b-seo-title" label="SEO title" count={edit.seoTitle.length} max={60}>
            <input id="b-seo-title" value={edit.seoTitle} onChange={(e) => set('seoTitle', e.target.value)} placeholder={isGuide ? `${edit.title} Guide` : edit.title} className={inputClass} maxLength={120} />
          </Field>
          <Field id="b-seo-desc" label="SEO description" count={edit.seoDescription.length} max={160}>
            <textarea id="b-seo-desc" rows={2} value={edit.seoDescription} onChange={(e) => set('seoDescription', e.target.value)} placeholder={edit.description} className={inputClass} maxLength={320} />
          </Field>
        </Section>

        {!isNew && !isGuide && (
          <div className="flex justify-end">
            <button type="button" onClick={remove} disabled={saving} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 dark:hover:bg-red-950/40">
              <Trash2 className="h-4 w-4" aria-hidden /> Delete article
            </button>
          </div>
        )}
      </div>

      <SaveBar dirty={dirty} saving={saving} onSave={save} onReset={() => setEdit(saved)} error={error} savedAt={savedAt} />
    </div>
  );
}
