'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Loader2, Plus, Search, Trash2, X } from 'lucide-react';
import {
  citationHtml,
  citationText,
  formatCitation,
  fromCrossref,
  inTextCitation,
  parseDoi,
  STYLE_NAMES,
  type CitationStyle,
  type Source,
  type SourceType,
} from '@/lib/citation';
import { cn } from '@/lib/utils';
import type { WidgetProps } from './index';

const LIST_KEY = 'alltools:bibliography';
const today = () => new Date().toISOString().slice(0, 10);
const EMPTY: Source = { type: 'website', authors: [{ given: '', family: '' }], organisation: '', title: '', container: '', publisher: '', year: '', month: '', day: '', volume: '', issue: '', pages: '', edition: '', doi: '', url: '', accessed: today() };

const field = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:border-transparent focus:ring-2 focus:ring-ring';

/** Copies with italics where the paste target supports formatting (Word, Google Docs), plain text elsewhere */
async function copyRich(html: string, text: string) {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })]);
  } catch {
    await navigator.clipboard.writeText(text);
  }
}

function CopyButton({ html, text, label = 'Copy' }: { html: string; text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await copyRich(html, text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
      className="flex items-center gap-1.5 rounded-lg border border-input px-3 py-1.5 text-sm hover:bg-accent"
    >
      {done ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {done ? 'Copied' : label}
    </button>
  );
}

export default function CitationGenerator({ example }: WidgetProps) {
  const [style, setStyle] = useState<CitationStyle>('apa');
  const [src, setSrc] = useState<Source>(EMPTY);
  const [lookup, setLookup] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [list, setList] = useState<Source[]>([]);

  const set = <K extends keyof Source>(key: K, value: Source[K]) => setSrc((s) => ({ ...s, [key]: value }));

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LIST_KEY) ?? '[]');
      if (Array.isArray(saved)) setList(saved);
    } catch {
      // nothing saved, or storage blocked
    }
  }, []);
  const saveList = (next: Source[]) => {
    setList(next);
    try {
      localStorage.setItem(LIST_KEY, JSON.stringify(next));
    } catch {
      // storage full or blocked: the list still works for this visit
    }
  };

  const findDoi = async (value = lookup) => {
    const doi = parseDoi(value);
    if (!doi) {
      setError('No DOI found. A DOI looks like 10.1038/nature14539 - you can also paste a doi.org link or a journal page address that contains one.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`https://api.crossref.org/works/${encodeURIComponent(doi)}`);
      if (res.status === 404) throw new Error(`Crossref has no record of ${doi}. Check the DOI, or fill in the details by hand.`);
      if (!res.ok) throw new Error('The DOI lookup service did not respond. Try again in a moment, or fill in the details by hand.');
      const found = fromCrossref((await res.json()).message);
      setSrc({ ...EMPTY, ...found, authors: found.authors.length ? found.authors : [{ given: '', family: '' }], accessed: today() });
    } catch (e) {
      setError((e as Error).message === 'Failed to fetch' ? 'Could not reach the DOI lookup service - check your internet connection.' : (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!example) return;
    const input = example.input as { doi?: string; style?: CitationStyle; source?: Partial<Source> };
    if (input.style) setStyle(input.style);
    if (input.source) setSrc({ ...EMPTY, ...input.source, authors: input.source.authors ?? EMPTY.authors });
    if (input.doi) {
      setLookup(input.doi);
      findDoi(input.doi);
    }
    // findDoi only reads its argument here
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [example]);

  const segments = formatCitation(src, style);
  const ready = Boolean(src.title.trim());
  const sorted = [...list].sort((a, b) => citationText(formatCitation(a, style)).localeCompare(citationText(formatCitation(b, style))));
  const listHtml = sorted.map((s) => `<p style="padding-left:2em;text-indent:-2em">${citationHtml(formatCitation(s, style))}</p>`).join('');
  const listText = sorted.map((s) => citationText(formatCitation(s, style))).join('\n\n');

  const typeFields: Record<SourceType, [keyof Source, string, string?][]> = {
    website: [['container', 'Website name', 'BBC News'], ['url', 'URL', 'https://…']],
    journal: [['container', 'Journal name', 'Nature'], ['volume', 'Volume'], ['issue', 'Issue'], ['pages', 'Pages', '101-118'], ['doi', 'DOI', '10.1038/…'], ['url', 'URL (if no DOI)']],
    book: [['publisher', 'Publisher', 'Penguin'], ['edition', 'Edition (number)', '2'], ['doi', 'DOI (optional)'], ['url', 'URL (e-books, optional)']],
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Citation style">
        {(Object.keys(STYLE_NAMES) as CitationStyle[]).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={style === k}
            onClick={() => setStyle(k)}
            className={cn('rounded-full border px-4 py-1.5 text-sm', style === k ? 'border-primary bg-primary text-primary-foreground' : 'border-input hover:bg-accent')}
          >
            {STYLE_NAMES[k]}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          findDoi();
        }}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <input value={lookup} onChange={(e) => setLookup(e.target.value)} placeholder="Paste a DOI or article link to fill in the details automatically" className={cn(field, 'flex-1')} aria-label="DOI or article link" />
        <button type="submit" disabled={busy} className="flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-50">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} Look up DOI
        </button>
      </form>
      {error && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <label className="block space-y-1 text-sm">
            <span className="font-medium">Source type</span>
            <select value={src.type} onChange={(e) => set('type', e.target.value as SourceType)} className={field}>
              <option value="website">Website / web page</option>
              <option value="journal">Journal article</option>
              <option value="book">Book</option>
            </select>
          </label>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Authors</legend>
            {src.authors.map((a, i) => (
              <div key={i} className="flex gap-2">
                <input value={a.given} onChange={(e) => set('authors', src.authors.map((x, k) => (k === i ? { ...x, given: e.target.value } : x)))} placeholder="First name(s)" className={field} aria-label={`Author ${i + 1} first name`} />
                <input value={a.family} onChange={(e) => set('authors', src.authors.map((x, k) => (k === i ? { ...x, family: e.target.value } : x)))} placeholder="Last name" className={field} aria-label={`Author ${i + 1} last name`} />
                <button type="button" onClick={() => set('authors', src.authors.length > 1 ? src.authors.filter((_, k) => k !== i) : [{ given: '', family: '' }])} className="rounded-md p-2 text-muted-foreground hover:bg-accent" aria-label={`Remove author ${i + 1}`}>
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
            <button type="button" onClick={() => set('authors', [...src.authors, { given: '', family: '' }])} className="flex items-center gap-1 text-sm text-primary hover:underline">
              <Plus className="h-4 w-4" /> Add author
            </button>
            <input value={src.organisation ?? ''} onChange={(e) => set('organisation', e.target.value)} placeholder="Or an organisation as author, e.g. World Health Organization" className={field} aria-label="Organisation author" />
          </fieldset>

          <label className="block space-y-1 text-sm">
            <span className="font-medium">{src.type === 'book' ? 'Book title' : src.type === 'journal' ? 'Article title' : 'Page title'}</span>
            <input value={src.title} onChange={(e) => set('title', e.target.value)} className={field} />
          </label>
          <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
            {typeFields[src.type].map(([key, label, placeholder]) => (
              <label key={key} className={cn('space-y-1', ['container', 'url', 'publisher', 'doi'].includes(key) && 'col-span-2 sm:col-span-3')}>
                <span className="font-medium">{label}</span>
                <input value={String(src[key] ?? '')} onChange={(e) => set(key, e.target.value as never)} placeholder={placeholder} className={field} />
              </label>
            ))}
            <label className="space-y-1">
              <span className="font-medium">Year</span>
              <input value={src.year} onChange={(e) => set('year', e.target.value)} inputMode="numeric" placeholder="2024" className={field} />
            </label>
            {src.type !== 'book' && (
              <>
                <label className="space-y-1">
                  <span className="font-medium">Month</span>
                  <input value={src.month} onChange={(e) => set('month', e.target.value)} placeholder="3 or March" className={field} />
                </label>
                <label className="space-y-1">
                  <span className="font-medium">Day</span>
                  <input value={src.day} onChange={(e) => set('day', e.target.value)} inputMode="numeric" className={field} />
                </label>
              </>
            )}
            {src.type === 'website' && (
              <label className="col-span-2 space-y-1">
                <span className="font-medium">Date you accessed it</span>
                <input type="date" value={src.accessed} onChange={(e) => set('accessed', e.target.value)} className={field} />
              </label>
            )}
          </div>
          <button type="button" onClick={() => setSrc({ ...EMPTY, type: src.type, accessed: today() })} className="text-sm text-muted-foreground hover:text-foreground hover:underline">
            Clear the form
          </button>
        </div>

        <div className="space-y-4">
          <section className="space-y-3 rounded-xl border border-input p-4" aria-label="Citation">
            <h3 className="text-sm font-medium text-muted-foreground">{STYLE_NAMES[style]} reference</h3>
            {ready ? (
              <>
                <p className="pl-8 -indent-8 font-serif text-base leading-relaxed" data-testid="citation">
                  {segments.map((s, i) => (s.italic ? <i key={i}>{s.text}</i> : <span key={i}>{s.text}</span>))}
                </p>
                <p className="text-sm">
                  <span className="text-muted-foreground">In-text: </span>
                  <span className="font-serif">{inTextCitation(src, style)}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  <CopyButton html={citationHtml(segments)} text={citationText(segments)} />
                  <button type="button" onClick={() => saveList([...list, src])} className="flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary-hover">
                    <Plus className="h-4 w-4" /> Add to bibliography
                  </button>
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Look up a DOI or fill in at least the title to see the reference.</p>
            )}
          </section>

          {list.length > 0 && (
            <section className="space-y-3 rounded-xl border border-input p-4" aria-label="Bibliography">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">
                  {style === 'mla' ? 'Works Cited' : style === 'chicago' ? 'Bibliography' : 'References'} ({list.length})
                </h3>
                <div className="flex gap-2">
                  <CopyButton html={listHtml} text={listText} label="Copy all" />
                  <button type="button" onClick={() => saveList([])} className="rounded-lg border border-input px-3 py-1.5 text-sm hover:bg-accent">
                    Clear
                  </button>
                </div>
              </div>
              <ol className="space-y-3">
                {sorted.map((s, n) => {
                  const segs = formatCitation(s, style);
                  return (
                    <li key={`${n}-${citationText(segs)}`} className="flex gap-2">
                      <p className="flex-1 pl-8 -indent-8 font-serif text-sm leading-relaxed">
                        {segs.map((x, i) => (x.italic ? <i key={i}>{x.text}</i> : <span key={i}>{x.text}</span>))}
                      </p>
                      <button type="button" onClick={() => saveList(list.filter((x) => x !== s))} className="self-start rounded p-1 text-muted-foreground hover:bg-accent hover:text-destructive" aria-label="Remove from bibliography">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ol>
              <p className="text-xs text-muted-foreground">Sorted alphabetically and saved in this browser only. Switch the style above to reformat every entry.</p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
