'use client';

import { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Copy, FileUp, Minus, Plus, Search, X } from 'lucide-react';
import { parseJson, jsonStats } from '@/lib/processors/modules/code';
import { cn } from '@/lib/utils';
import type { WidgetProps } from './index';

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

const SAMPLE = '{\n  "store": "Corner Books",\n  "open": true,\n  "rating": 4.7,\n  "address": { "city": "Leeds", "postcode": "LS1 4AP" },\n  "books": [\n    { "title": "Dune", "price": 9.99, "tags": ["sci-fi", "classic"] },\n    { "title": "Emma", "price": 6.5, "tags": [] }\n  ],\n  "manager": null\n}';

/** JSONPath-style path for a child: $.books[0].title or $["odd key"] */
const childPath = (parent: string, key: string | number) =>
  typeof key === 'number' ? `${parent}[${key}]` : /^[A-Za-z_$][\w$]*$/.test(key) ? `${parent}.${key}` : `${parent}[${JSON.stringify(key)}]`;

function matches(value: Json, key: string | number | null, q: string): boolean {
  if (!q) return false;
  if (key !== null && String(key).toLowerCase().includes(q)) return true;
  if (value === null || typeof value !== 'object') return String(value).toLowerCase().includes(q);
  return false;
}

/** Paths of every node that matches, plus all of their ancestors (to auto-expand them) */
function searchPaths(value: Json, q: string, path = '$', key: string | number | null = null, out = new Set<string>()): boolean {
  let hit = matches(value, key, q);
  if (value !== null && typeof value === 'object') {
    const entries = Array.isArray(value) ? value.map((v, i) => [i, v] as const) : Object.entries(value);
    for (const [k, v] of entries) if (searchPaths(v, q, childPath(path, k), k, out)) hit = true;
  }
  if (hit) out.add(path);
  return hit;
}

const typeOf = (v: Json) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
const VALUE_CLASS: Record<string, string> = {
  string: 'text-green-700 dark:text-green-400',
  number: 'text-blue-700 dark:text-blue-400',
  boolean: 'text-purple-700 dark:text-purple-400',
  null: 'text-muted-foreground italic',
};

interface NodeProps {
  name: string | number | null;
  value: Json;
  path: string;
  depth: number;
  expanded: Set<string>;
  toggle: (path: string) => void;
  query: string;
  selected: string;
  select: (path: string, value: Json) => void;
}

const Node = memo(function Node({ name, value, path, depth, expanded, toggle, query, selected, select }: NodeProps) {
  const t = typeOf(value);
  const isContainer = t === 'array' || t === 'object';
  const open = expanded.has(path);
  const entries = isContainer ? (Array.isArray(value) ? value.map((v, i) => [i, v] as const) : Object.entries(value as Record<string, Json>)) : [];
  // Highlight the key and the value separately, depending on which one matched
  const keyHit = Boolean(query) && name !== null && String(name).toLowerCase().includes(query);
  const valueHit = Boolean(query) && !isContainer && String(value).toLowerCase().includes(query);
  const label =
    name === null ? null : (
      <span className={cn(typeof name === 'number' ? 'text-muted-foreground' : 'text-foreground font-medium', keyHit && 'rounded bg-yellow-200 dark:bg-yellow-700/60')}>
        {typeof name === 'number' ? name : `"${name}"`}
        <span className="text-muted-foreground">: </span>
      </span>
    );

  return (
    <li>
      <div
        role="treeitem"
        aria-expanded={isContainer ? open : undefined}
        aria-selected={selected === path}
        tabIndex={-1}
        onClick={() => select(path, value)}
        className={cn('flex cursor-pointer items-start gap-1 rounded px-1 py-0.5 hover:bg-accent', selected === path && 'bg-primary/10')}
        style={{ paddingLeft: depth * 16 + 4 }}
      >
        {isContainer ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggle(path);
            }}
            className="mt-0.5 shrink-0 rounded text-muted-foreground hover:text-foreground"
            aria-label={open ? 'Collapse' : 'Expand'}
          >
            {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
        ) : (
          <span className="w-3.5 shrink-0" />
        )}
        <span className="min-w-0 break-all">
          {label}
          {isContainer ? (
            <span className="text-muted-foreground">
              {t === 'array' ? '[' : '{'}
              {!open && <span className="mx-1 text-xs">{entries.length} {t === 'array' ? (entries.length === 1 ? 'item' : 'items') : entries.length === 1 ? 'key' : 'keys'}</span>}
              {!open && (t === 'array' ? ']' : '}')}
            </span>
          ) : (
            <span className={cn(VALUE_CLASS[t], valueHit && 'rounded bg-yellow-200 dark:bg-yellow-700/60')}>{t === 'string' ? JSON.stringify(value) : String(value)}</span>
          )}
        </span>
      </div>
      {isContainer && open && (
        <>
          <ul role="group">
            {entries.map(([k, v]) => (
              <Node key={String(k)} name={k} value={v} path={childPath(path, k)} depth={depth + 1} expanded={expanded} toggle={toggle} query={query} selected={selected} select={select} />
            ))}
          </ul>
          <div className="px-1 text-muted-foreground" style={{ paddingLeft: depth * 16 + 22 }}>
            {t === 'array' ? ']' : '}'}
          </div>
        </>
      )}
    </li>
  );
});

/** Paths of every container down to `maxDepth` */
function containerPaths(value: Json, maxDepth: number, path = '$', depth = 0, out = new Set<string>()) {
  if (value === null || typeof value !== 'object' || depth > maxDepth) return out;
  out.add(path);
  const entries = Array.isArray(value) ? value.map((v, i) => [i, v] as const) : Object.entries(value);
  // Very wide nodes stay manageable: only the first 200 children are pre-expanded
  for (const [k, v] of entries.slice(0, 200)) containerPaths(v, maxDepth, childPath(path, k), depth + 1, out);
  return out;
}

export default function JsonViewer({ example }: WidgetProps) {
  const [text, setText] = useState(SAMPLE);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<{ path: string; value: Json } | null>(null);
  const [copied, setCopied] = useState<'path' | 'value' | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (example && typeof example.input.json === 'string') setText(example.input.json);
  }, [example]);

  const deferred = useDeferredValue(text);
  const parsed = useMemo(() => {
    if (!deferred.trim()) return { error: '' };
    try {
      return { value: parseJson(deferred) as Json };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [deferred]);

  // Start with the first two levels open
  useEffect(() => {
    if ('value' in parsed) {
      setExpanded(containerPaths(parsed.value!, 1));
      setSelected(null);
    }
  }, [parsed]);

  const q = useDeferredValue(query.trim().toLowerCase());
  const hits = useMemo(() => {
    if (!q || !('value' in parsed)) return null;
    const set = new Set<string>();
    searchPaths(parsed.value!, q, '$', null, set);
    return set;
  }, [q, parsed]);
  // While searching, open the branches that contain matches
  const effectiveExpanded = hits ? new Set([...expanded, ...hits]) : expanded;

  const toggle = (path: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });

  const copy = async (what: 'path' | 'value') => {
    if (!selected) return;
    await navigator.clipboard.writeText(what === 'path' ? selected.path : typeof selected.value === 'string' ? selected.value : JSON.stringify(selected.value, null, 2));
    setCopied(what);
    setTimeout(() => setCopied(null), 1200);
  };

  const stats = 'value' in parsed ? jsonStats(parsed.value) : null;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label htmlFor="json-input" className="text-sm font-medium text-muted-foreground">
            JSON
          </label>
          <div className="flex gap-2">
            <button type="button" onClick={() => fileRef.current?.click()} className="flex items-center gap-1 rounded-md border border-input px-2 py-1 text-xs hover:bg-accent">
              <FileUp className="h-3.5 w-3.5" /> Open file
            </button>
            <button type="button" onClick={() => setText('')} className="flex items-center gap-1 rounded-md border border-input px-2 py-1 text-xs hover:bg-accent">
              <X className="h-3.5 w-3.5" /> Clear
            </button>
          </div>
          <input ref={fileRef} type="file" accept=".json,application/json,text/plain" className="hidden" onChange={(e) => e.target.files?.[0]?.text().then(setText)} />
        </div>
        <textarea
          id="json-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
          className="h-[520px] w-full resize-y rounded-lg border border-input bg-background p-3 font-mono text-sm focus:border-transparent focus:ring-2 focus:ring-ring"
          placeholder="Paste JSON here, or open a .json file"
        />
        {stats && (
          <p className="text-xs text-muted-foreground">
            {Object.entries(stats)
              .map(([k, v]) => `${k}: ${v}`)
              .join(' · ')}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative flex-1 min-w-[180px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search keys and values"
              aria-label="Search keys and values"
              className="w-full rounded-lg border border-input bg-background py-1.5 pl-8 pr-2 text-sm focus:border-transparent focus:ring-2 focus:ring-ring"
            />
          </label>
          <button
            type="button"
            disabled={!('value' in parsed)}
            onClick={() => 'value' in parsed && setExpanded(containerPaths(parsed.value!, 50))}
            className="flex items-center gap-1 rounded-md border border-input px-2 py-1.5 text-xs hover:bg-accent disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" /> Expand all
          </button>
          <button type="button" onClick={() => setExpanded(new Set(['$']))} className="flex items-center gap-1 rounded-md border border-input px-2 py-1.5 text-xs hover:bg-accent">
            <Minus className="h-3.5 w-3.5" /> Collapse all
          </button>
        </div>

        <div className="h-[460px] overflow-auto rounded-lg border border-input p-2 font-mono text-[13px] leading-relaxed">
          {'value' in parsed ? (
            <ul role="tree" aria-label="JSON tree">
              <Node
                name={null}
                value={parsed.value!}
                path="$"
                depth={0}
                expanded={effectiveExpanded}
                toggle={toggle}
                query={q}
                selected={selected?.path ?? ''}
                select={(path, value) => setSelected({ path, value })}
              />
            </ul>
          ) : parsed.error ? (
            <pre className="whitespace-pre-wrap font-mono text-sm text-destructive">{parsed.error}</pre>
          ) : (
            <p className="p-4 font-sans text-sm text-muted-foreground">The tree appears here as you type.</p>
          )}
        </div>
        {hits && <p className="text-xs text-muted-foreground">{hits.size ? 'Matching branches are opened and highlighted.' : 'No matches.'}</p>}

        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-input bg-muted/40 p-2 text-sm">
          <span className="text-xs text-muted-foreground">Selected path</span>
          <code className="min-w-0 flex-1 truncate font-mono text-xs">{selected?.path ?? 'Click any line in the tree'}</code>
          <button type="button" disabled={!selected} onClick={() => copy('path')} className="flex items-center gap-1 rounded-md border border-input bg-background px-2 py-1 text-xs hover:bg-accent disabled:opacity-50">
            {copied === 'path' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} Path
          </button>
          <button type="button" disabled={!selected} onClick={() => copy('value')} className="flex items-center gap-1 rounded-md border border-input bg-background px-2 py-1 text-xs hover:bg-accent disabled:opacity-50">
            {copied === 'value' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} Value
          </button>
        </div>
      </div>
    </div>
  );
}
