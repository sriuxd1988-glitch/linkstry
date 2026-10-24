'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, ChevronDown, ExternalLink, GripVertical } from 'lucide-react';
import { Field, PageHeader, SaveBar, Toggle, inputClass } from '@/components/admin/ui';
import { cn } from '@/lib/utils';

interface Category {
  id: string;
  name: string;
  description: string;
  status: 'ACTIVE' | 'HIDDEN';
}

export function CategoriesManager({ initial, info }: { initial: Category[]; info: Record<string, { slug: string; tools: number }> }) {
  const router = useRouter();
  const [saved, setSaved] = useState(initial);
  const [list, setList] = useState(initial);
  const [open, setOpen] = useState<string | null>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const dirty = JSON.stringify(saved) !== JSON.stringify(list);

  const update = (id: string, patch: Partial<Category>) => {
    setError(null);
    setList((l) => l.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };
  const moveTo = (from: number, to: number) => {
    if (to < 0 || to >= list.length || from === to) return;
    const next = [...list];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    setList(next);
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/categories', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(list) });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setSaved(list);
        setSavedAt(Date.now());
        router.refresh();
      } else setError(data.error || 'Save failed');
    } catch {
      setError('Save failed. Check your connection.');
    }
    setSaving(false);
  };

  return (
    <div className="max-w-4xl">
      <PageHeader title="Categories" description="The order categories appear in across the site, their names and descriptions, and which ones are shown. Drag a row, or use the arrows." />

      <ol className="space-y-2" aria-label="Categories in order">
        {list.map((c, i) => {
          const expanded = open === c.id;
          return (
            <li
              key={c.id}
              draggable
              onDragStart={(e) => {
                setDragging(i);
                e.dataTransfer.effectAllowed = 'move';
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragging !== null && dragging !== i) {
                  moveTo(dragging, i);
                  setDragging(i);
                }
              }}
              onDragEnd={() => setDragging(null)}
              className={cn('rounded-xl border border-border bg-card', dragging === i && 'opacity-50 ring-2 ring-primary', c.status === 'HIDDEN' && 'bg-muted/40')}
            >
              <div className="flex items-center gap-2 p-3">
                <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-muted-foreground" aria-hidden />
                <span className="w-6 shrink-0 text-right text-sm tabular-nums text-muted-foreground">{i + 1}</span>
                <button type="button" onClick={() => setOpen(expanded ? null : c.id)} aria-expanded={expanded} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                  <span className="min-w-0">
                    <span className={cn('block truncate font-medium', c.status === 'HIDDEN' && 'text-muted-foreground line-through decoration-1')}>{c.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {info[c.id]?.tools ?? 0} published tools{c.status === 'HIDDEN' && ' · hidden'}
                    </span>
                  </span>
                  <ChevronDown className={cn('ml-auto h-4 w-4 shrink-0 text-muted-foreground transition-transform', expanded && 'rotate-180')} aria-hidden />
                </button>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button type="button" onClick={() => moveTo(i, i - 1)} disabled={i === 0} aria-label={`Move ${c.name} up`} className="rounded-md p-2 text-muted-foreground hover:bg-accent disabled:opacity-30">
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => moveTo(i, i + 1)} disabled={i === list.length - 1} aria-label={`Move ${c.name} down`} className="rounded-md p-2 text-muted-foreground hover:bg-accent disabled:opacity-30">
                    <ArrowDown className="h-4 w-4" />
                  </button>
                </div>
              </div>
              {expanded && (
                <div className="space-y-4 border-t border-border p-4">
                  <Field id={`c-name-${c.id}`} label="Name">
                    <input id={`c-name-${c.id}`} value={c.name} onChange={(e) => update(c.id, { name: e.target.value })} className={inputClass} maxLength={120} />
                  </Field>
                  <Field id={`c-desc-${c.id}`} label="Description" hint="Shown on the category page and the categories list.">
                    <textarea id={`c-desc-${c.id}`} rows={2} value={c.description} onChange={(e) => update(c.id, { description: e.target.value })} className={inputClass} maxLength={1000} />
                  </Field>
                  <Toggle
                    checked={c.status === 'ACTIVE'}
                    onChange={(v) => update(c.id, { status: v ? 'ACTIVE' : 'HIDDEN' })}
                    label="Show on the site"
                    description="Hidden categories leave the menus, lists and search. Their tools keep working for anyone with a direct link."
                  />
                  {info[c.id] && (
                    <a href={`/categories/${info[c.id].slug}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
                      View category page <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                    </a>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <SaveBar dirty={dirty} saving={saving} onSave={save} onReset={() => setList(saved)} error={error} savedAt={savedAt} />
    </div>
  );
}
