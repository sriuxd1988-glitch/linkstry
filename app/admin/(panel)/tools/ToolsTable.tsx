'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, ExternalLink, Loader2, PencilLine, Search, Star, X } from 'lucide-react';
import { PageHeader, inputClass } from '@/components/admin/ui';
import { AccessBadge } from '@/components/tools/AccessBadge';
import { ACCESS_LABEL, ACCESS_LEVELS, type ToolAccess } from '@/lib/tool-access';
import { cn } from '@/lib/utils';

export interface ToolRow {
  id: string;
  slug: string;
  name: string;
  status: 'DRAFT' | 'PUBLISHED' | 'DISABLED' | 'ARCHIVED';
  access: ToolAccess;
  featured: boolean;
  mode: string;
  updatedAt: string;
  edited: boolean;
  category: { id: string; name: string };
}

export const STATUS_LABEL: Record<ToolRow['status'], string> = { PUBLISHED: 'Published', DRAFT: 'Draft', DISABLED: 'Disabled', ARCHIVED: 'Archived' };
export const STATUS_STYLE: Record<ToolRow['status'], string> = {
  PUBLISHED: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
  DRAFT: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-200',
  DISABLED: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
  ARCHIVED: 'bg-muted text-muted-foreground',
};
const STATUSES = Object.keys(STATUS_LABEL) as ToolRow['status'][];
const PER_PAGE = 50;

type Bulk = { action: 'status'; value: ToolRow['status'] } | { action: 'access'; value: ToolAccess } | { action: 'featured'; value: boolean } | { action: 'category'; value: string };

export function ToolsTable({ tools, categories, initialQuery = '' }: { tools: ToolRow[]; categories: { id: string; name: string }[]; initialQuery?: string }) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState<'' | ToolRow['status']>('');
  const [access, setAccess] = useState<'' | ToolAccess>('');
  const [featured, setFeatured] = useState<'' | 'yes' | 'no'>('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tools.filter(
      (t) =>
        (!q || t.name.toLowerCase().includes(q) || t.slug.includes(q)) &&
        (!category || t.category.id === category) &&
        (!status || t.status === status) &&
        (!access || t.access === access) &&
        (!featured || t.featured === (featured === 'yes')),
    );
  }, [tools, query, category, status, access, featured]);

  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const current = Math.min(page, pages);
  const visible = filtered.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  const counts = useMemo(() => Object.fromEntries(STATUSES.map((s) => [s, tools.filter((t) => t.status === s).length])), [tools]);
  const allFilteredSelected = filtered.length > 0 && filtered.every((t) => selected.has(t.id));
  const filtersOn = !!(query || category || status || access || featured);

  const resetPage = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const apply = async (bulk: Bulk) => {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch('/api/admin/tools/bulk', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: [...selected], ...bulk }) });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setMessage({ ok: true, text: `Updated ${data.updated} ${data.updated === 1 ? 'tool' : 'tools'}${data.unchanged ? ` (${data.unchanged} already set)` : ''}. Live on the site.` });
        setSelected(new Set());
        router.refresh();
      } else setMessage({ ok: false, text: data.error || 'Update failed' });
    } catch {
      setMessage({ ok: false, text: 'Update failed. Check your connection.' });
    }
    setBusy(false);
  };

  const selectClass = cn(inputClass, 'w-auto py-1.5');

  return (
    <div className="max-w-7xl">
      <PageHeader title="Tools" description={`${tools.length} tools. Publish, hide, feature, move and choose who can use each one. Click a tool to edit its text, guide, FAQs and SEO.`} />

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        {[['', 'All', tools.length] as const, ...STATUSES.map((s) => [s, STATUS_LABEL[s], counts[s]] as const)].map(([value, label, n]) => (
          <button
            key={label}
            type="button"
            onClick={() => resetPage(setStatus)(value as '' | ToolRow['status'])}
            aria-pressed={status === value}
            className={cn('rounded-full border px-3 py-1 text-sm', status === value ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-accent')}
          >
            {label} <span className="opacity-70">{n}</span>
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input value={query} onChange={(e) => resetPage(setQuery)(e.target.value)} placeholder="Search by name or slug" aria-label="Search tools" className={cn(inputClass, 'pl-9')} />
        </div>
        <select value={category} onChange={(e) => resetPage(setCategory)(e.target.value)} aria-label="Filter by category" className={selectClass}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select value={access} onChange={(e) => resetPage(setAccess)(e.target.value as '' | ToolAccess)} aria-label="Filter by access" className={selectClass}>
          <option value="">Any access</option>
          {ACCESS_LEVELS.map((a) => (
            <option key={a} value={a}>
              {ACCESS_LABEL[a]}
            </option>
          ))}
        </select>
        <select value={featured} onChange={(e) => resetPage(setFeatured)(e.target.value as '' | 'yes' | 'no')} aria-label="Filter by featured" className={selectClass}>
          <option value="">Featured or not</option>
          <option value="yes">Featured</option>
          <option value="no">Not featured</option>
        </select>
        {filtersOn && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('');
              setStatus('');
              setAccess('');
              setFeatured('');
              setPage(1);
            }}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden /> Clear filters
          </button>
        )}
      </div>

      {message && (
        <p role="status" className={cn('mb-4 rounded-lg p-3 text-sm', message.ok ? 'bg-green-50 text-green-800 dark:bg-green-950/40 dark:text-green-300' : 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300')}>
          {message.text}
        </p>
      )}

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="w-10 px-3 py-2.5">
                <input
                  type="checkbox"
                  checked={allFilteredSelected}
                  onChange={() => setSelected(allFilteredSelected ? new Set() : new Set(filtered.map((t) => t.id)))}
                  aria-label={allFilteredSelected ? 'Clear selection' : `Select all ${filtered.length} matching tools`}
                  className="h-4 w-4 accent-[hsl(var(--primary))]"
                />
              </th>
              <th className="px-3 py-2.5 font-medium">Tool</th>
              <th className="px-3 py-2.5 font-medium">Category</th>
              <th className="px-3 py-2.5 font-medium">Status</th>
              <th className="px-3 py-2.5 font-medium">Who can use it</th>
              <th className="px-3 py-2.5 text-center font-medium">Featured</th>
              <th className="px-3 py-2.5 font-medium">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {visible.map((t) => (
              <tr key={t.id} className={cn('hover:bg-muted/30', selected.has(t.id) && 'bg-primary/5')}>
                <td className="px-3 py-2.5">
                  <input type="checkbox" checked={selected.has(t.id)} onChange={() => toggle(t.id)} aria-label={`Select ${t.name}`} className="h-4 w-4 accent-[hsl(var(--primary))]" />
                </td>
                <td className="px-3 py-2.5">
                  <Link href={`/admin/tools/${t.id}`} className="font-medium hover:text-primary">
                    {t.name}
                  </Link>
                  <p className="font-mono text-xs text-muted-foreground">
                    /{t.slug}
                    {t.edited && <span className="ml-2 font-sans" title="Edited in the admin panel">· edited</span>}
                  </p>
                </td>
                <td className="px-3 py-2.5 text-muted-foreground">{t.category.name}</td>
                <td className="px-3 py-2.5">
                  <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', STATUS_STYLE[t.status])}>{STATUS_LABEL[t.status]}</span>
                </td>
                <td className="px-3 py-2.5">{t.access === 'PUBLIC' ? <span className="text-muted-foreground">Everyone</span> : <AccessBadge access={t.access} className="ml-0" />}</td>
                <td className="px-3 py-2.5 text-center">{t.featured ? <Star className="mx-auto h-4 w-4 fill-amber-400 text-amber-400" aria-label="Featured" /> : <span className="sr-only">No</span>}</td>
                <td className="px-3 py-2.5">
                  <div className="flex justify-end gap-1">
                    <Link href={`/admin/tools/${t.id}`} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" aria-label={`Edit ${t.name}`}>
                      <PencilLine className="h-4 w-4" />
                    </Link>
                    {t.status === 'PUBLISHED' && (
                      <a href={`/tools/${t.slug}`} target="_blank" rel="noopener" className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" aria-label={`View ${t.name} on the site`}>
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={7} className="px-3 py-10 text-center text-muted-foreground">
                  No tools match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        <span>
          {filtered.length === tools.length ? `${tools.length} tools` : `${filtered.length} of ${tools.length} tools`}
          {pages > 1 && ` · page ${current} of ${pages}`}
        </span>
        {pages > 1 && (
          <span className="flex gap-2">
            <button type="button" onClick={() => setPage(current - 1)} disabled={current === 1} className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 hover:bg-accent disabled:opacity-40">
              <ChevronLeft className="h-4 w-4" aria-hidden /> Previous
            </button>
            <button type="button" onClick={() => setPage(current + 1)} disabled={current === pages} className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 hover:bg-accent disabled:opacity-40">
              Next <ChevronRight className="h-4 w-4" aria-hidden />
            </button>
          </span>
        )}
      </div>

      {selected.size > 0 && (
        <div className="sticky bottom-0 z-20 -mx-4 mt-4 border-t border-border bg-background/95 px-4 py-3 backdrop-blur lg:-mx-8 lg:px-8" role="region" aria-label="Bulk actions">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-2 text-sm font-medium">
              {selected.size} selected
              <button type="button" onClick={() => setSelected(new Set())} className="ml-2 text-muted-foreground underline hover:text-foreground">
                Clear
              </button>
            </span>
            {busy && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Updating" />}
            <BulkSelect label="Set status" disabled={busy} options={STATUSES.map((s) => [s, STATUS_LABEL[s]])} onPick={(v) => apply({ action: 'status', value: v as ToolRow['status'] })} />
            <BulkSelect label="Who can use it" disabled={busy} options={ACCESS_LEVELS.map((a) => [a, ACCESS_LABEL[a]])} onPick={(v) => apply({ action: 'access', value: v as ToolAccess })} />
            <BulkSelect
              label="Featured"
              disabled={busy}
              options={[
                ['yes', 'Feature'],
                ['no', 'Stop featuring'],
              ]}
              onPick={(v) => apply({ action: 'featured', value: v === 'yes' })}
            />
            <BulkSelect label="Move to category" disabled={busy} options={categories.map((c) => [c.id, c.name])} onPick={(v) => apply({ action: 'category', value: v })} />
          </div>
        </div>
      )}
    </div>
  );
}

/** A dropdown that applies its choice straight away and resets to its label */
function BulkSelect({ label, options, onPick, disabled }: { label: string; options: [string, string][]; onPick: (v: string) => void; disabled: boolean }) {
  return (
    <select
      value=""
      disabled={disabled}
      onChange={(e) => e.target.value && onPick(e.target.value)}
      aria-label={label}
      className="rounded-full border border-input bg-background px-3 py-1.5 text-sm font-medium hover:bg-accent disabled:opacity-50"
    >
      <option value="">{label}…</option>
      {options.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  );
}
