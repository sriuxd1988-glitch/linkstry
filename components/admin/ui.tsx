'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ImageUp, Loader2, RotateCcw, Trash2 } from 'lucide-react';
import { mediaUrl, type PublicSiteConfig } from '@/lib/site-config';
import { SiteConfigProvider, useSiteConfig } from '@/components/site/SiteConfigProvider';
import type { MediaPurpose } from '@/lib/media';
import { cn } from '@/lib/utils';

/** Building blocks shared by the admin settings pages */

export const inputClass = 'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-ring';

export function PageHeader({ title, description, children }: { title: string; description: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
        <p className="mt-1 max-w-2xl text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  );
}

export function Section({ title, description, children, aside }: { title: string; description?: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
        {aside}
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

export function Field({ id, label, hint, count, max, children }: { id?: string; label: string; hint?: React.ReactNode; count?: number; max?: number; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {max !== undefined && count !== undefined && <span className={cn('text-xs tabular-nums', count > max ? 'text-red-600' : 'text-muted-foreground')}>{count}/{max}</span>}
      </div>
      {children}
      {hint && <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** A segmented choice (2-5 options) */
export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-lg bg-muted p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn('rounded-md px-3 py-1.5 text-sm font-medium transition-colors', value === o.value ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {description && <span className="block text-xs text-muted-foreground">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn('relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors', checked ? 'bg-primary' : 'bg-input')}
      >
        <span className={cn('absolute left-0 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-[22px]' : 'translate-x-0.5')} />
        <span className="sr-only">{label}</span>
      </button>
    </label>
  );
}

/** Uploads one image to the media library and reports its id; the page saves the id with the rest of the form */
export function ImageUpload({
  value,
  onChange,
  purpose,
  accept,
  hint,
  previewClass = 'h-16 w-16',
  emptyLabel = 'Default',
}: {
  value: string | null;
  onChange: (id: string | null) => void;
  purpose: MediaPurpose;
  accept: string;
  hint: string;
  previewClass?: string;
  emptyLabel?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File) => {
    setBusy(true);
    setError(null);
    const body = new FormData();
    body.append('file', file);
    body.append('purpose', purpose);
    try {
      const res = await fetch('/api/admin/media', { method: 'POST', body });
      const data = await res.json().catch(() => ({}));
      if (res.ok) onChange(data.id);
      else setError(data.error || 'Upload failed');
    } catch {
      setError('Upload failed. Check your connection.');
    }
    setBusy(false);
    if (input.current) input.current.value = '';
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-4">
        <div className={cn('flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-border bg-[repeating-conic-gradient(hsl(var(--muted))_0_25%,transparent_0_50%)] bg-[length:16px_16px]', previewClass)}>
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element -- preview of an uploaded file
            <img src={mediaUrl(value)} alt="" className="max-h-full max-w-full object-contain" />
          ) : (
            <span className="px-2 text-center text-xs text-muted-foreground">{emptyLabel}</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => input.current?.click()} disabled={busy} className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-60">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <ImageUp className="h-4 w-4" aria-hidden />}
            {value ? 'Replace' : 'Upload'}
          </button>
          {value && (
            <button type="button" onClick={() => onChange(null)} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground">
              <Trash2 className="h-4 w-4" aria-hidden /> Remove
            </button>
          )}
        </div>
        <input
          ref={input}
          type="file"
          accept={accept}
          className="sr-only"
          tabIndex={-1}
          aria-label={`Upload ${purpose}`}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) upload(file);
          }}
        />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{hint}</p>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * The bar pinned to the bottom of a settings page: shows unsaved changes, Discard and "Save and publish".
 * Warns before leaving the page with unsaved changes.
 */
export function SaveBar({ dirty, saving, onSave, onReset, error, savedAt }: { dirty: boolean; saving: boolean; onSave: () => void; onReset: () => void; error: string | null; savedAt: number | null }) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const justSaved = !dirty && savedAt && Date.now() - savedAt < 6000;
  return (
    <div className="sticky bottom-0 z-20 -mx-4 mt-6 border-t border-border bg-background/95 px-4 py-3 backdrop-blur lg:-mx-8 lg:px-8">
      <div className="flex flex-wrap items-center justify-end gap-3">
        <p className="mr-auto text-sm" role="status">
          {error ? (
            <span className="text-red-600 dark:text-red-400">{error}</span>
          ) : dirty ? (
            <span className="font-medium text-amber-600 dark:text-amber-400">You have unsaved changes</span>
          ) : justSaved ? (
            <span className="inline-flex items-center gap-1.5 text-green-700 dark:text-green-400">
              <CheckCircle2 className="h-4 w-4" aria-hidden /> Saved and live on the site
            </span>
          ) : (
            <span className="text-muted-foreground">All changes saved</span>
          )}
        </p>
        <button type="button" onClick={onReset} disabled={!dirty || saving} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-40">
          <RotateCcw className="h-4 w-4" aria-hidden /> Discard
        </button>
        <button type="button" onClick={onSave} disabled={!dirty || saving} className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-50">
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Save and publish
        </button>
      </div>
    </div>
  );
}

/** Form state with a saved copy, dirty tracking and a save call to /api/admin/site/<section> */
export function useSiteSection<T extends object>(section: string, initial: T) {
  const [saved, setSaved] = useState(initial);
  const [value, setValue] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const dirty = JSON.stringify(saved) !== JSON.stringify(value);

  const set = <K extends keyof T>(key: K, v: T[K]) => {
    setError(null);
    setValue((prev) => ({ ...prev, [key]: v }));
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/site/${section}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setSaved(data[section]);
        setValue(data[section]);
        setSavedAt(Date.now());
      } else setError(data.error || 'Save failed');
    } catch {
      setError('Save failed. Check your connection.');
    }
    setSaving(false);
  };

  const reset = () => {
    setError(null);
    setValue(saved);
  };

  return { value, set, setValue, dirty, saving, error, savedAt, save, reset };
}

/** The parts of useSiteSection() that combineSections needs */
type SectionForm = Pick<ReturnType<typeof useSiteSection>, 'dirty' | 'saving' | 'error' | 'savedAt' | 'save' | 'reset'>;

/** One save bar for a page that edits several settings sections; saves only the ones that changed */
export function combineSections(...forms: SectionForm[]) {
  return {
    dirty: forms.some((f) => f.dirty),
    saving: forms.some((f) => f.saving),
    error: forms.find((f) => f.error)?.error ?? null,
    savedAt: Math.max(0, ...forms.map((f) => f.savedAt ?? 0)) || null,
    save: async () => {
      for (const f of forms) if (f.dirty) await f.save();
    },
    reset: () => forms.forEach((f) => f.reset()),
  };
}

/**
 * Shows real site components (header, footer...) with unsaved settings, so the admin sees exactly what will be
 * published. The preview cannot be clicked or tabbed into.
 */
export function SitePreview({ overrides, label, children, className }: { overrides: Partial<PublicSiteConfig>; label: string; children: React.ReactNode; className?: string }) {
  const current = useSiteConfig();
  return (
    <div className={cn('overflow-hidden rounded-xl border border-border bg-background', className)} aria-label={label} role="img">
      <SiteConfigProvider value={{ ...current, ...overrides }}>
        <div inert className="pointer-events-none select-none">
          {children}
        </div>
      </SiteConfigProvider>
    </div>
  );
}
