'use client';

import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { cleanInvisible, findInvisible, INVISIBLE_CHARS } from '@/lib/invisible';
import { cn } from '@/lib/utils';
import type { WidgetProps } from './index';

const field = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:border-transparent focus:ring-2 focus:ring-ring';

function useCopied() {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied((c) => (c === id ? null : c)), 1500);
  };
  return { copied, copy };
}

export default function InvisibleCharacter({ example }: WidgetProps) {
  const { copied, copy } = useCopied();
  const [selected, setSelected] = useState(INVISIBLE_CHARS[0].char);
  const [count, setCount] = useState(1);
  const [check, setCheck] = useState('');

  useEffect(() => {
    if (typeof example?.input.check === 'string') {
      // Examples are written with \uXXXX escapes so the hidden characters stay visible in the catalog
      setCheck(example.input.check.replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))));
    }
  }, [example]);

  const found = findInvisible(check);
  const current = INVISIBLE_CHARS.find((c) => c.char === selected)!;
  const safeCount = Math.max(1, Math.min(1000, count || 1));

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div className="flex flex-col gap-4 rounded-xl border border-input p-4 sm:flex-row sm:items-end">
          <label className="flex-1 space-y-1 text-sm">
            <span className="font-medium">Character</span>
            <select value={selected} onChange={(e) => setSelected(e.target.value)} className={field}>
              {INVISIBLE_CHARS.map((c) => (
                <option key={c.code} value={c.char}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-sm sm:w-32">
            <span className="font-medium">How many</span>
            <input type="number" min={1} max={1000} value={count} onChange={(e) => setCount(Number(e.target.value))} className={field} />
          </label>
          <button
            type="button"
            onClick={() => copy('main', selected.repeat(safeCount))}
            className="flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 font-medium text-primary-foreground hover:bg-primary-hover"
          >
            {copied === 'main' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied === 'main' ? 'Copied!' : `Copy ${safeCount > 1 ? `${safeCount} characters` : 'character'}`}
          </button>
        </div>
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{current.name}:</span> {current.useFor}
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">All invisible characters</h2>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {INVISIBLE_CHARS.map((c) => (
            <li key={c.code} className="flex items-start gap-3 rounded-lg border border-input p-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  {c.name} <span className="font-mono text-xs text-muted-foreground">{c.code}</span>
                </p>
                <p className="text-xs text-muted-foreground">{c.useFor}</p>
                <p className="mt-1 text-xs">
                  Width:{' '}
                  {c.visibleWidth ? 'takes up space' : 'zero (no space at all)'} · Between brackets: [<span className="bg-primary/20">{c.char}</span>]
                </p>
              </div>
              <button
                type="button"
                onClick={() => copy(c.code, c.char)}
                className={cn('flex shrink-0 items-center gap-1 rounded-md border border-input px-2.5 py-1.5 text-sm hover:bg-accent', copied === c.code && 'border-primary text-primary')}
                aria-label={`Copy ${c.name}`}
              >
                {copied === c.code ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied === c.code ? 'Copied' : 'Copy'}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Find hidden characters in text</h2>
        <p className="text-sm text-muted-foreground">Paste text to see invisible characters that may be causing problems - for example a password that will not match or code that will not run.</p>
        <textarea value={check} onChange={(e) => setCheck(e.target.value)} rows={4} className={field} placeholder="Paste text here" aria-label="Text to check" />
        {check && (
          <div className="space-y-3 rounded-xl border border-input p-4" role="status">
            {found.length ? (
              <>
                <p className="font-medium">
                  Found {found.length} invisible character{found.length === 1 ? '' : 's'}
                </p>
                <p className="break-all rounded-md bg-muted/50 p-3 font-mono text-sm">
                  {Array.from(check).map((ch, i) => {
                    const hit = found.find((f) => f.index === i);
                    return hit ? (
                      <mark key={i} className="rounded bg-amber-300 px-0.5 text-xs text-black dark:bg-amber-500" title={hit.name}>
                        {hit.code}
                      </mark>
                    ) : (
                      <span key={i}>{ch}</span>
                    );
                  })}
                </p>
                <button
                  type="button"
                  onClick={() => copy('clean', cleanInvisible(check))}
                  className="flex items-center gap-1.5 rounded-lg border border-input px-3 py-1.5 text-sm hover:bg-accent"
                >
                  {copied === 'clean' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied === 'clean' ? 'Copied' : 'Copy cleaned text'}
                </button>
              </>
            ) : (
              <p className="text-sm">No invisible characters found - only normal letters, spaces and line breaks.</p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
