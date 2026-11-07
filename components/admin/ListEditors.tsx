'use client';

import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { inputClass } from './ui';

function RowButtons({ i, count, label, onMove, onRemove }: { i: number; count: number; label: string; onMove: (i: number, by: number) => void; onRemove: (i: number) => void }) {
  return (
    <div className="flex shrink-0 items-start gap-0.5">
      <button type="button" onClick={() => onMove(i, -1)} disabled={i === 0} aria-label={`Move ${label} ${i + 1} up`} className="rounded-md p-2 text-muted-foreground hover:bg-accent disabled:opacity-30">
        <ArrowUp className="h-4 w-4" />
      </button>
      <button type="button" onClick={() => onMove(i, 1)} disabled={i === count - 1} aria-label={`Move ${label} ${i + 1} down`} className="rounded-md p-2 text-muted-foreground hover:bg-accent disabled:opacity-30">
        <ArrowDown className="h-4 w-4" />
      </button>
      <button type="button" onClick={() => onRemove(i)} aria-label={`Remove ${label} ${i + 1}`} className="rounded-md p-2 text-muted-foreground hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40">
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}

function useListOps<T>(items: T[], onChange: (items: T[]) => void) {
  return {
    update: (i: number, v: T) => onChange(items.map((x, j) => (j === i ? v : x))),
    move: (i: number, by: number) => {
      const next = [...items];
      [next[i], next[i + by]] = [next[i + by], next[i]];
      onChange(next);
    },
    remove: (i: number) => onChange(items.filter((_, j) => j !== i)),
  };
}

function AddButton({ onClick, disabled, children }: { onClick: () => void; disabled: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="inline-flex items-center gap-2 rounded-full border border-dashed border-border px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-40">
      <Plus className="h-4 w-4" aria-hidden /> {children}
    </button>
  );
}

/** A reorderable list of single lines (steps, tips...) */
export function StringListEditor({ items, onChange, label, max = 20, numbered = false, placeholder }: { items: string[]; onChange: (items: string[]) => void; label: string; max?: number; numbered?: boolean; placeholder?: string }) {
  const ops = useListOps(items, onChange);
  return (
    <div className="space-y-2">
      {items.map((item, i) => (
        <div key={i} className="flex items-start gap-2">
          {numbered && <span className="mt-2 w-5 shrink-0 text-right text-sm text-muted-foreground">{i + 1}.</span>}
          <textarea
            value={item}
            onChange={(e) => ops.update(i, e.target.value)}
            rows={Math.min(4, Math.max(1, Math.ceil(item.length / 90)))}
            aria-label={`${label} ${i + 1}`}
            placeholder={placeholder}
            className={cn(inputClass, 'resize-y', !item.trim() && 'border-red-400')}
          />
          <RowButtons i={i} count={items.length} label={label} onMove={ops.move} onRemove={ops.remove} />
        </div>
      ))}
      <AddButton onClick={() => onChange([...items, ''])} disabled={items.length >= max}>
        Add {label.toLowerCase()}
      </AddButton>
    </div>
  );
}

/** A reorderable list of two-part entries (title and text, term and meaning) */
export function PairListEditor<T>({
  items,
  onChange,
  label,
  max,
  get,
  make,
  firstLabel,
  secondLabel,
}: {
  items: T[];
  onChange: (items: T[]) => void;
  label: string;
  max: number;
  get: (item: T) => [string, string];
  make: (a: string, b: string) => T;
  firstLabel: string;
  secondLabel: string;
}) {
  const ops = useListOps(items, onChange);
  return (
    <div className="space-y-3">
      {items.map((item, i) => {
        const [a, b] = get(item);
        return (
          <div key={i} className="flex items-start gap-2 rounded-lg border border-border p-3">
            <div className="flex-1 space-y-2">
              <input value={a} onChange={(e) => ops.update(i, make(e.target.value, b))} placeholder={firstLabel} aria-label={`${label} ${i + 1} ${firstLabel.toLowerCase()}`} className={cn(inputClass, 'font-medium', !a.trim() && 'border-red-400')} />
              <textarea value={b} onChange={(e) => ops.update(i, make(a, e.target.value))} rows={2} placeholder={secondLabel} aria-label={`${label} ${i + 1} ${secondLabel.toLowerCase()}`} className={cn(inputClass, 'resize-y', !b.trim() && 'border-red-400')} />
            </div>
            <RowButtons i={i} count={items.length} label={label} onMove={ops.move} onRemove={ops.remove} />
          </div>
        );
      })}
      <AddButton onClick={() => onChange([...items, make('', '')])} disabled={items.length >= max}>
        Add {label.toLowerCase()}
      </AddButton>
    </div>
  );
}
