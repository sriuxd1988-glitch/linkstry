'use client';

import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, BookOpen, CornerDownLeft, LayoutGrid, Lightbulb, Search, Wrench, X } from 'lucide-react';
import { groupedResults, normalise, type SearchItem, type SearchKind } from '@/lib/search';
import { useUserTools } from '@/lib/user-tools';
import { cn } from '@/lib/utils';

const GROUP_LABELS: Record<SearchKind, string> = {
  tool: 'Tools',
  category: 'Categories',
  guide: 'Guides',
};
const KIND_ICONS: Record<SearchKind, typeof Wrench> = {
  tool: Wrench,
  category: LayoutGrid,
  guide: BookOpen,
};

type Variant = 'hero' | 'header' | 'sheet';

const STYLES: Record<Variant, { input: string; icon: string; panel: string }> = {
  hero: {
    input: 'h-14 rounded-xl pl-12 pr-24 text-base shadow-sm focus:shadow-lg sm:text-lg',
    icon: 'left-4 h-5 w-5',
    panel: 'inset-x-0 rounded-xl shadow-xl',
  },
  header: {
    input: 'h-9 rounded-lg bg-muted/50 pl-9 pr-16 text-sm focus:bg-background',
    icon: 'left-3 h-4 w-4',
    panel: 'right-0 w-[min(30rem,calc(100vw-2rem))] rounded-xl shadow-xl',
  },
  sheet: {
    input: 'h-12 rounded-lg pl-11 pr-12 text-base',
    icon: 'left-3.5 h-5 w-5',
    panel: 'inset-x-0 rounded-xl shadow-lg',
  },
};

// The header search downloads its index on first use, once per page load
let indexPromise: Promise<SearchItem[]> | null = null;
function loadIndex() {
  indexPromise ??= fetch('/api/search-index')
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .catch((e) => {
      indexPromise = null;
      throw e;
    });
  return indexPromise;
}

interface GlobalSearchProps {
  /** What to search; when left out, the index is downloaded the first time the box is used */
  items?: SearchItem[];
  variant?: Variant;
  popular?: { title: string; href: string }[];
  /** Move keyboard focus into the box on load: 'desktop' skips touch screens, where it would pop up the keyboard */
  autoFocus?: 'desktop' | 'always';
  /** Handle "/" and Ctrl/⌘+K page-wide (the page's main search box only) */
  shortcuts?: boolean;
  /** Called after a result is opened, or on Escape in an empty box */
  onClose?: () => void;
}

export function GlobalSearch({ items: givenItems, variant = 'hero', popular = [], autoFocus, shortcuts = false, onClose }: GlobalSearchProps) {
  const router = useRouter();
  const [items, setItems] = useState<SearchItem[] | null>(givenItems ?? null);
  const [loadFailed, setLoadFailed] = useState(false);
  const styles = STYLES[variant];
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [isMac, setIsMac] = useState(false);

  const { total, groups } = useMemo(() => groupedResults(items ?? [], query), [items, query]);
  const toolCount = items?.filter((i) => i.kind === 'tool').length;

  const ensureItems = () => {
    if (items) return;
    setLoadFailed(false);
    loadIndex().then(setItems, () => setLoadFailed(true));
  };
  const trimmed = query.trim();
  const { favourites, recent } = useUserTools();
  // Before typing, the header search offers the visitor's favourite and recent tools
  const displayGroups = useMemo((): { key: string; label: string; hits: (SearchItem & { score?: number })[] }[] => {
    if (trimmed) return groups.map((g) => ({ key: g.kind, label: GROUP_LABELS[g.kind], hits: g.hits }));
    if (variant === 'hero' || !items) return [];
    const byHref = new Map(items.filter((i) => i.kind === 'tool').map((i) => [i.href, i]));
    const pick = (slugs: string[]) => slugs.map((sl) => byHref.get(`/tools/${sl}`)).filter((i): i is SearchItem => !!i);
    const favs = pick(favourites).slice(0, 6);
    const recents = pick(recent.filter((sl) => !favourites.includes(sl))).slice(0, 6);
    return [
      ...(favs.length ? [{ key: 'favourites', label: 'Your favourites', hits: favs }] : []),
      ...(recents.length ? [{ key: 'recent', label: 'Recently used', hits: recents }] : []),
    ];
  }, [trimmed, groups, variant, items, favourites, recent]);
  const options = useMemo(() => displayGroups.flatMap((g) => g.hits), [displayGroups]);
  const showPanel = open && (trimmed.length > 0 || options.length > 0);

  // Land in the search box, but not on touch screens, where it would pop up the keyboard over the page
  useEffect(() => {
    setIsMac(/Mac|iPhone|iPad/.test(navigator.platform));
    if (!autoFocus) return;
    if (autoFocus === 'desktop') {
      if (!window.matchMedia('(pointer: fine)').matches) return;
      if (document.activeElement && document.activeElement !== document.body) return;
    }
    inputRef.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  // "/" or Ctrl/⌘+K jumps to the search box from anywhere on the page
  useEffect(() => {
    if (!shortcuts) return;
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as Element | null)?.closest?.('input, textarea, select, [contenteditable="true"]');
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shortcuts]);

  // Close when clicking anywhere else
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  useEffect(() => setActive(-1), [query]);

  const go = (href: string) => {
    setOpen(false);
    onClose?.();
    router.push(href);
  };
  const searchAll = () => go(`/tools?q=${encodeURIComponent(trimmed)}`);

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!options.length) return;
      e.preventDefault();
      setOpen(true);
      // Cycles through the results and back to the text box (-1)
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => {
        const next = i + step;
        return next >= options.length ? -1 : next < -1 ? options.length - 1 : next;
      });
    } else if (e.key === 'Escape') {
      if (showPanel) setOpen(false);
      else if (query) setQuery('');
      else onClose?.();
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmed) return;
    const target = active >= 0 && active < options.length ? options[active] : options[0];
    // Enter opens the highlighted (or best) match; with no match, fall back to the full tool search
    if (target && (active >= 0 || (target.score ?? 0) >= 60)) go(target.href);
    else searchAll();
  };

  const optionId = (i: number) => `${listId}-opt-${i}`;
  let index = -1;

  return (
    <div ref={rootRef} data-search={variant} className={cn('w-full text-left', variant === 'hero' && 'mx-auto max-w-2xl')}>
      <div className="relative">
        <form role="search" onSubmit={onSubmit} action="/tools">
          <label htmlFor={`${listId}-input`} className="sr-only">
            Search tools, categories and guides
          </label>
          <div className="relative">
            <Search className={cn('pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted-foreground', styles.icon)} aria-hidden />
            <input
              ref={inputRef}
              id={`${listId}-input`}
              name="q"
              type="text"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value.slice(0, 100));
                setOpen(true);
              }}
              onFocus={() => {
                setOpen(true);
                ensureItems();
              }}
              onMouseEnter={ensureItems}
              onKeyDown={onKeyDown}
              placeholder={variant === 'hero' && toolCount ? `Search ${toolCount} tools… e.g. json, image` : 'Search tools…'}
              role="combobox"
              aria-expanded={showPanel}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={showPanel && active >= 0 && active < options.length ? optionId(active) : undefined}
              aria-keyshortcuts={shortcuts ? '/ Control+K Meta+K' : variant === 'header' ? 'Control+K Meta+K' : undefined}
              className={cn(
                'w-full border border-input bg-background transition-shadow placeholder:text-muted-foreground/80 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-ring',
                styles.input,
              )}
            />
            <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-2">
              {query ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : variant === 'sheet' ? null : (
                <kbd
                  className={cn(
                    'hidden select-none items-center gap-0.5 rounded-md border border-input bg-muted font-sans text-muted-foreground sm:flex',
                    variant === 'header' ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-1 text-xs',
                  )}
                  aria-hidden
                >
                  {isMac ? '⌘' : 'Ctrl'} K
                </kbd>
              )}
            </div>
          </div>
        </form>

        <p className="sr-only" aria-live="polite">
          {showPanel && items ? (total ? `${total} result${total === 1 ? '' : 's'}` : 'No results') : ''}
        </p>

        {showPanel && (
          <div className={cn('absolute top-full z-50 mt-2 overflow-hidden border border-input bg-background', styles.panel)}>
            {!items ? (
              <p className="px-5 py-6 text-center text-sm text-muted-foreground" role="status">
                {loadFailed ? (
                  <>
                    Search is unavailable right now.{' '}
                    <button type="button" onClick={ensureItems} className="font-medium text-primary hover:underline">
                      Try again
                    </button>
                  </>
                ) : (
                  'Loading…'
                )}
              </p>
            ) : options.length ? (
              <ul id={listId} role="listbox" aria-label="Search results" className="max-h-[min(26rem,60vh)] overflow-y-auto py-2">
                {displayGroups.map((group) => (
                  <Fragment key={group.key}>
                    <li role="presentation" className="px-4 pb-1 pt-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      {group.label}
                    </li>
                    {group.hits.map((hit) => {
                      index += 1;
                      const i = index;
                      const Icon = KIND_ICONS[hit.kind];
                      return (
                        <li key={hit.href} id={optionId(i)} role="option" aria-selected={active === i}>
                          <Link
                            href={hit.href}
                            tabIndex={-1}
                            onMouseEnter={() => setActive(i)}
                            onClick={() => {
                              setOpen(false);
                              onClose?.();
                            }}
                            className={cn('mx-2 flex items-center gap-3 rounded-lg px-3 py-2.5', active === i ? 'bg-primary/10' : 'hover:bg-accent')}
                          >
                            <span
                              className={cn(
                                'flex h-8 w-8 shrink-0 items-center justify-center rounded-md',
                                active === i ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
                              )}
                            >
                              <Icon className="h-4 w-4" aria-hidden />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-medium">
                                <Highlight text={hit.title} query={trimmed} />
                              </span>
                              <span className="block truncate text-xs text-muted-foreground">{hit.subtitle}</span>
                            </span>
                            {active === i && <CornerDownLeft className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}
                          </Link>
                        </li>
                      );
                    })}
                  </Fragment>
                ))}
              </ul>
            ) : (
              <div id={listId} role="listbox" aria-label="Search results" className="px-5 py-6 text-center">
                <p className="font-medium">No matches for &ldquo;{trimmed}&rdquo;</p>
                <p className="mt-1 text-sm text-muted-foreground">Try a shorter or different word, like &ldquo;json&rdquo; or &ldquo;image&rdquo;.</p>
                <Link
                  href="/contact?topic=tool-request"
                  onClick={onClose}
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                >
                  <Lightbulb className="h-4 w-4" aria-hidden /> Suggest this as a new tool
                </Link>
              </div>
            )}
            {items && trimmed && options.length > 0 && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={searchAll}
                className="flex w-full items-center justify-between gap-3 border-t border-border bg-muted/40 px-5 py-3 text-sm text-muted-foreground hover:text-foreground"
              >
                <span className="truncate">
                  See all tool results for &ldquo;
                  <span className="font-medium text-foreground">{trimmed}</span>
                  &rdquo;
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
              </button>
            )}
          </div>
        )}
      </div>

      {popular.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm">
          <span className="text-muted-foreground">Popular:</span>
          {popular.map((p) => (
            <Link
              key={p.href}
              href={p.href}
              className="rounded-full border border-input bg-background px-3 py-1 text-foreground/80 hover:border-primary/50 hover:text-primary"
            >
              {p.title}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

/** Bolds the parts of the title that match a query word */
function Highlight({ text, query }: { text: string; query: string }) {
  const terms = normalise(query).split(' ').filter(Boolean);
  if (!terms.length) return <>{text}</>;
  const pattern = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  const parts = text.split(pattern);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="bg-transparent font-semibold text-primary">
            {part}
          </mark>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}
