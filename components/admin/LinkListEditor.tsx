'use client';

import { useId } from 'react';
import { ArrowDown, ArrowUp, ExternalLink, Plus, Trash2 } from 'lucide-react';
import type { NavLink } from '@/lib/site-config';
import { cn } from '@/lib/utils';
import { inputClass } from './ui';

/**
 * Edits a list of links: label, address and "open in a new tab", with move up/down and remove.
 * `suggestions` fills the address box's dropdown with this site's pages.
 */
export function LinkListEditor({
  links,
  onChange,
  max,
  suggestions,
  addLabel = 'Add link',
}: {
  links: NavLink[];
  onChange: (links: NavLink[]) => void;
  max: number;
  suggestions: { href: string; label: string }[];
  addLabel?: string;
}) {
  const listId = useId();
  const update = (i: number, patch: Partial<NavLink>) => onChange(links.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const move = (i: number, by: number) => {
    const next = [...links];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
  };

  return (
    <div className="space-y-2">
      <datalist id={listId}>
        {suggestions.map((s) => (
          <option key={s.href} value={s.href}>
            {s.label}
          </option>
        ))}
      </datalist>

      {links.length === 0 && <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">No links yet.</p>}

      {links.map((l, i) => (
        <div key={i} className="grid gap-2 rounded-lg border border-border bg-background p-2.5 sm:grid-cols-[1fr_1.4fr_auto] sm:items-center">
          <input
            value={l.label}
            onChange={(e) => update(i, { label: e.target.value })}
            placeholder="Label"
            aria-label={`Link ${i + 1} label`}
            maxLength={40}
            className={cn(inputClass, !l.label.trim() && 'border-red-400')}
          />
          <input
            value={l.href}
            onChange={(e) => {
              // Picking a page from the list also fills an empty label
              const match = suggestions.find((s) => s.href === e.target.value);
              update(i, { href: e.target.value, ...(match && !l.label.trim() ? { label: match.label } : {}) });
            }}
            placeholder="/page or https://..."
            aria-label={`Link ${i + 1} address`}
            list={listId}
            className={cn(inputClass, 'font-mono text-xs', !l.href.trim() && 'border-red-400')}
          />
          <div className="flex items-center justify-end gap-0.5">
            <button
              type="button"
              onClick={() => update(i, { newTab: !l.newTab })}
              aria-pressed={l.newTab}
              title={l.newTab ? 'Opens in a new tab' : 'Opens in the same tab'}
              aria-label={`Open link ${i + 1} in a new tab`}
              className={cn('rounded-md p-2', l.newTab ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-accent')}
            >
              <ExternalLink className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move link ${i + 1} up`} className="rounded-md p-2 text-muted-foreground hover:bg-accent disabled:opacity-30">
              <ArrowUp className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => move(i, 1)} disabled={i === links.length - 1} aria-label={`Move link ${i + 1} down`} className="rounded-md p-2 text-muted-foreground hover:bg-accent disabled:opacity-30">
              <ArrowDown className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => onChange(links.filter((_, j) => j !== i))} aria-label={`Remove link ${i + 1}`} className="rounded-md p-2 text-muted-foreground hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      ))}

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onChange([...links, { label: '', href: '', newTab: false }])}
          disabled={links.length >= max}
          className="inline-flex items-center gap-2 rounded-full border border-dashed border-border px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-40"
        >
          <Plus className="h-4 w-4" aria-hidden /> {addLabel}
        </button>
        <span className="text-xs text-muted-foreground">
          {links.length}/{max}
        </span>
      </div>
    </div>
  );
}
