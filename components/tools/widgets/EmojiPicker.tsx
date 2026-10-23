'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Search, X } from 'lucide-react';
import { codePoints, EMOJI_CATEGORIES, EMOJIS, searchEmoji, type Emoji } from '@/lib/emoji-data';
import { cn } from '@/lib/utils';
import type { WidgetProps } from './index';

const RECENT_KEY = 'alltools:emoji-recent';
const MAX_RECENT = 24;

export default function EmojiPicker({ example }: WidgetProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('all');
  const [text, setText] = useState('');
  const [selected, setSelected] = useState<Emoji | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
      if (Array.isArray(saved)) setRecent(saved.filter((x) => typeof x === 'string'));
    } catch {
      // nothing saved, or storage blocked
    }
  }, []);

  useEffect(() => {
    if (typeof example?.input.query === 'string') {
      setQuery(example.input.query);
      setCategory('all');
    }
  }, [example]);

  const shown = useMemo(() => searchEmoji(query, category === 'all' ? EMOJIS : EMOJIS.filter((e) => e.category === category)), [query, category]);
  const recentEmoji = recent.map((c) => EMOJIS.find((e) => e.char === c)).filter((e): e is Emoji => Boolean(e));

  const flash = (id: string) => {
    setCopied(id);
    setTimeout(() => setCopied((c) => (c === id ? null : c)), 1200);
  };

  const pick = async (e: Emoji) => {
    setSelected(e);
    setText((t) => t + e.char);
    await navigator.clipboard.writeText(e.char).catch(() => undefined);
    flash(e.char);
    const next = [e.char, ...recent.filter((c) => c !== e.char)].slice(0, MAX_RECENT);
    setRecent(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // storage blocked: recent emoji are simply not remembered
    }
  };

  const grid = (list: Emoji[]) => (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1">
      {list.map((e) => (
        <button
          key={`${e.category}-${e.char}`}
          type="button"
          onClick={() => pick(e)}
          title={e.name}
          aria-label={e.name}
          className={cn('relative flex h-11 items-center justify-center rounded-lg text-2xl hover:bg-accent', selected?.char === e.char && 'bg-primary/10 ring-1 ring-primary')}
        >
          {e.char}
          {copied === e.char && <Check className="absolute right-0.5 top-0.5 h-3 w-3 text-primary" />}
        </button>
      ))}
    </div>
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${EMOJIS.length} emoji - try "heart", "party" or "food"`}
            className="w-full rounded-lg border border-input bg-background py-2.5 pl-9 pr-9 text-sm focus:border-transparent focus:ring-2 focus:ring-ring"
            aria-label="Search emoji"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 hover:bg-accent" aria-label="Clear search">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['all', ...EMOJI_CATEGORIES].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={cn('rounded-full border px-3 py-1 text-xs', category === c ? 'border-primary bg-primary text-primary-foreground' : 'border-input hover:bg-accent')}
            >
              {c === 'all' ? 'All' : c}
            </button>
          ))}
        </div>

        {recentEmoji.length > 0 && !query && category === 'all' && (
          <section className="space-y-2">
            <h3 className="text-sm font-medium text-muted-foreground">Recently used</h3>
            {grid(recentEmoji)}
          </section>
        )}
        <section className="space-y-2">
          <h3 className="text-sm font-medium text-muted-foreground">
            {query ? `${shown.length} result${shown.length === 1 ? '' : 's'}` : category === 'all' ? 'All emoji' : category}
          </h3>
          {shown.length ? grid(shown) : <p className="py-8 text-center text-sm text-muted-foreground">No emoji match &ldquo;{query}&rdquo;. Try a simpler word.</p>}
        </section>
      </div>

      <div className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <div className="space-y-2 rounded-xl border border-input p-4">
          <div className="flex items-center justify-between">
            <label htmlFor="emoji-text" className="text-sm font-medium">
              Your text
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={!text}
                onClick={async () => {
                  await navigator.clipboard.writeText(text);
                  flash('text');
                }}
                className="flex items-center gap-1 rounded-md border border-input px-2.5 py-1 text-sm hover:bg-accent disabled:opacity-50"
              >
                {copied === 'text' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied === 'text' ? 'Copied' : 'Copy'}
              </button>
              <button type="button" disabled={!text} onClick={() => setText('')} className="rounded-md border border-input px-2.5 py-1 text-sm hover:bg-accent disabled:opacity-50">
                Clear
              </button>
            </div>
          </div>
          <textarea id="emoji-text" value={text} onChange={(e) => setText(e.target.value)} rows={3} className="w-full rounded-md border border-input bg-background p-3 text-lg focus:border-transparent focus:ring-2 focus:ring-ring" placeholder="Click emoji to add them here" />
          <p className="text-xs text-muted-foreground">Each emoji you click is also copied on its own, ready to paste.</p>
        </div>

        {selected && (
          <div className="flex gap-4 rounded-xl border border-input p-4">
            <span className="text-6xl leading-none">{selected.char}</span>
            <dl className="min-w-0 space-y-1 text-sm">
              <div>
                <dt className="sr-only">Name</dt>
                <dd className="font-semibold capitalize">{selected.name}</dd>
              </div>
              <div>
                <dt className="inline text-muted-foreground">Code: </dt>
                <dd className="inline font-mono text-xs">{codePoints(selected.char).join(' ')}</dd>
              </div>
              <div>
                <dt className="inline text-muted-foreground">HTML: </dt>
                <dd className="inline break-all font-mono text-xs">{Array.from(selected.char).map((c) => `&#x${c.codePointAt(0)!.toString(16).toUpperCase()};`).join('')}</dd>
              </div>
              <div>
                <dt className="inline text-muted-foreground">Group: </dt>
                <dd className="inline">{selected.category}</dd>
              </div>
            </dl>
          </div>
        )}
      </div>
    </div>
  );
}
