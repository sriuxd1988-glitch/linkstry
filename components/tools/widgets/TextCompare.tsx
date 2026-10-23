'use client';

import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Check, Copy, Download, Eraser, FileUp, Equal } from 'lucide-react';
import { compareTexts, MODE_LIMITS, unifiedPatch, type DiffMode, type Segment, type SideCell } from '@/lib/text-diff';
import { cn } from '@/lib/utils';
import type { WidgetProps } from './index';

const MODES: { value: DiffMode; label: string }[] = [
  { value: 'line', label: 'Lines' },
  { value: 'word', label: 'Words' },
  { value: 'char', label: 'Characters' },
];

const SEGMENT_CLASS: Record<Segment['type'], string> = {
  same: '',
  added: 'bg-green-200/70 text-green-900 dark:bg-green-800/50 dark:text-green-100',
  removed: 'bg-red-200/70 text-red-900 line-through decoration-red-500/60 dark:bg-red-800/50 dark:text-red-100',
};

const ROW_CLASS: Record<SideCell['type'], string> = {
  same: '',
  added: 'bg-green-50 dark:bg-green-950/40',
  removed: 'bg-red-50 dark:bg-red-950/40',
  changed: 'bg-amber-50/70 dark:bg-amber-950/30',
  empty: 'bg-muted/40',
};

const textareaClass =
  'w-full min-h-[220px] p-3 border border-input bg-background rounded-lg font-mono text-sm resize-y focus:ring-2 focus:ring-ring focus:border-transparent';

function countLabel(s: string) {
  const lines = s ? s.split('\n').length : 0;
  return `${lines.toLocaleString()} line${lines === 1 ? '' : 's'} · ${s.length.toLocaleString()} chars`;
}

export default function TextCompare({ example }: WidgetProps) {
  const [original, setOriginal] = useState('');
  const [changed, setChanged] = useState('');
  const [mode, setMode] = useState<DiffMode>('line');
  const [view, setView] = useState<'split' | 'inline'>('split');
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(false);
  const [copied, setCopied] = useState(false);
  const fileRefs = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)];

  useEffect(() => {
    if (!example) return;
    const e = example.input as { original?: string; changed?: string; mode?: DiffMode; ignoreCase?: boolean; ignoreWhitespace?: boolean };
    setOriginal(e.original ?? '');
    setChanged(e.changed ?? '');
    setMode(e.mode ?? 'line');
    setIgnoreCase(Boolean(e.ignoreCase));
    setIgnoreWhitespace(Boolean(e.ignoreWhitespace));
  }, [example]);

  // Compare as you type, without blocking typing on large inputs
  const a = useDeferredValue(original);
  const b = useDeferredValue(changed);
  const tooLarge = a.length + b.length > MODE_LIMITS[mode];
  const result = useMemo(
    () => (a || b) && !tooLarge ? compareTexts(a, b, { mode, ignoreCase, ignoreWhitespace }) : null,
    [a, b, mode, ignoreCase, ignoreWhitespace, tooLarge]
  );
  const split = mode === 'line' && view === 'split';

  const openFile = (side: 0 | 1, file: File | undefined) => {
    if (!file) return;
    file.text().then((t) => (side === 0 ? setOriginal(t) : setChanged(t)));
  };

  const patch = () => unifiedPatch(original, changed);
  const copyPatch = async () => {
    await navigator.clipboard.writeText(patch());
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  const downloadPatch = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([patch()], { type: 'text/x-diff' }));
    a.download = 'changes.diff';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const editor = (side: 0 | 1, label: string, value: string, set: (v: string) => void) => (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label htmlFor={`compare-${side}`} className="text-sm font-medium">
          {label} <span className="font-normal text-muted-foreground">({countLabel(value)})</span>
        </label>
        <button type="button" onClick={() => fileRefs[side].current?.click()} className="flex items-center gap-1 rounded-md border border-input px-2 py-1 text-xs hover:bg-accent">
          <FileUp className="h-3.5 w-3.5" /> Open file
        </button>
        <input ref={fileRefs[side]} type="file" accept="text/*,.txt,.md,.csv,.json,.xml,.html,.css,.js,.ts,.py,.sql,.yml,.yaml,.log,.diff" className="hidden" onChange={(e) => openFile(side, e.target.files?.[0])} />
      </div>
      <textarea
        id={`compare-${side}`}
        value={value}
        onChange={(e) => set(e.target.value)}
        className={textareaClass}
        spellCheck={false}
        placeholder={side === 0 ? 'Paste the original text…' : 'Paste the changed text…'}
      />
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {editor(0, 'Original text', original, setOriginal)}
        {editor(1, 'Changed text', changed, setChanged)}
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-lg border border-input p-3 text-sm">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Compare by</span>
          <div className="inline-flex rounded-lg border border-input p-0.5" role="group" aria-label="Compare by">
            {MODES.map((m) => (
              <button
                key={m.value}
                type="button"
                aria-pressed={mode === m.value}
                onClick={() => setMode(m.value)}
                className={cn('rounded-md px-2.5 py-1', mode === m.value ? 'bg-primary text-primary-foreground' : 'hover:bg-accent')}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
        {mode === 'line' && (
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">View</span>
            <div className="inline-flex rounded-lg border border-input p-0.5" role="group" aria-label="View">
              {(['split', 'inline'] as const).map((v) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={cn('rounded-md px-2.5 py-1', view === v ? 'bg-primary text-primary-foreground' : 'hover:bg-accent')}>
                  {v === 'split' ? 'Side by side' : 'Inline'}
                </button>
              ))}
            </div>
          </div>
        )}
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={ignoreCase} onChange={(e) => setIgnoreCase(e.target.checked)} /> Ignore case
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={ignoreWhitespace} onChange={(e) => setIgnoreWhitespace(e.target.checked)} /> Ignore extra spaces
        </label>
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={() => {
              setOriginal(changed);
              setChanged(original);
            }}
            className="flex items-center gap-1.5 rounded-lg border border-input px-3 py-1.5 hover:bg-accent"
          >
            <ArrowLeftRight className="h-4 w-4" /> Swap
          </button>
          <button
            type="button"
            onClick={() => {
              setOriginal('');
              setChanged('');
            }}
            className="flex items-center gap-1.5 rounded-lg border border-input px-3 py-1.5 hover:bg-accent"
          >
            <Eraser className="h-4 w-4" /> Clear
          </button>
        </div>
      </div>

      {tooLarge && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
          These texts are too long to compare by {mode === 'char' ? 'character' : 'word'} in the browser (limit {MODE_LIMITS[mode].toLocaleString()} characters). Compare by lines instead.
        </p>
      )}

      {result && (
        <section aria-label="Differences" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <dl className={cn("grid w-full grid-cols-2 gap-2 sm:grid-cols-3 lg:w-auto lg:flex-1", mode === "line" ? "lg:grid-cols-5" : "lg:grid-cols-4")}>
              {[
                ['Added', result.stats.added, 'text-green-700 dark:text-green-400'],
                ['Removed', result.stats.removed, 'text-red-600 dark:text-red-400'],
                ...(mode === 'line' ? [['Changed', result.stats.changed, 'text-amber-600 dark:text-amber-400'] as const] : []),
                ['Unchanged', result.stats.unchanged, ''],
                ['Similarity', `${result.stats.similarity}%`, ''],
              ].map(([label, value, color]) => (
                <div key={String(label)} className="rounded-lg border border-input bg-muted/50 p-3">
                  <dt className="text-xs text-muted-foreground">
                    {label}
                    {typeof value === 'number' ? ` ${result.stats.unit}` : ''}
                  </dt>
                  <dd className={cn('text-lg font-semibold tabular-nums', color)}>{typeof value === 'number' ? value.toLocaleString() : value}</dd>
                </div>
              ))}
            </dl>
            <div className="flex gap-2">
              <button type="button" onClick={copyPatch} className="flex items-center gap-1.5 rounded-lg border border-input px-3 py-2 text-sm hover:bg-accent" title="Copy as a unified diff (patch)">
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? 'Copied' : 'Copy diff'}
              </button>
              <button type="button" onClick={downloadPatch} className="flex items-center gap-1.5 rounded-lg border border-input px-3 py-2 text-sm hover:bg-accent">
                <Download className="h-4 w-4" /> .diff
              </button>
            </div>
          </div>

          {result.identical ? (
            <p className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-4 font-medium text-green-800 dark:border-green-900 dark:bg-green-950/40 dark:text-green-300">
              <Equal className="h-5 w-5" /> The texts are identical{ignoreCase || ignoreWhitespace ? ' (with the differences you chose to ignore)' : ''}.
            </p>
          ) : split ? (
            <div className="max-h-[640px] overflow-auto rounded-lg border border-input">
              <table className="w-full table-fixed border-collapse font-mono text-[13px] leading-relaxed">
                <colgroup>
                  <col className="w-10" />
                  <col />
                  <col className="w-10" />
                  <col />
                </colgroup>
                <thead className="sticky top-0 z-10 bg-muted text-left font-sans text-xs text-muted-foreground">
                  <tr>
                    <th colSpan={2} className="px-3 py-2 font-medium">
                      Original
                    </th>
                    <th colSpan={2} className="border-l border-input px-3 py-2 font-medium">
                      Changed
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((row, i) => (
                    <tr key={i} className="align-top">
                      {([row.left, row.right] as const).map((cell, side) => (
                        <Cell key={side} cell={cell} border={side === 1} />
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <pre className="max-h-[640px] overflow-auto whitespace-pre-wrap break-words rounded-lg border border-input p-4 font-mono text-[13px] leading-relaxed">
              {result.segments.map((s, i) => (
                <span key={i} className={SEGMENT_CLASS[s.type]}>
                  {s.text}
                </span>
              ))}
            </pre>
          )}
        </section>
      )}
    </div>
  );
}

function Cell({ cell, border }: { cell: SideCell; border: boolean }) {
  return (
    <>
      <td className={cn('select-none px-2 text-right text-xs text-muted-foreground', border && 'border-l border-input', ROW_CLASS[cell.type])}>{cell.line ?? ''}</td>
      <td className={cn('whitespace-pre-wrap break-words px-2', ROW_CLASS[cell.type])}>
        {cell.segments.map((s, i) => (
          <span key={i} className={cell.type === 'changed' ? SEGMENT_CLASS[s.type] : ''}>
            {s.text}
          </span>
        ))}
        {cell.type !== 'empty' && cell.segments.every((s) => !s.text) && ' '}
      </td>
    </>
  );
}
