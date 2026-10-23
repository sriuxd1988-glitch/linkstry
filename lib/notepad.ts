/**
 * Online Notepad logic: notes kept in the browser, search and sorting, text statistics and
 * find & replace. Pure functions so they can be unit-tested.
 */

export interface Note {
  id: string;
  title: string;
  content: string;
  created: number;
  updated: number;
}

export type NoteSort = 'updated' | 'created' | 'title';

export function newNote(now = Date.now(), content = '', title = ''): Note {
  return { id: `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`, title, content, created: now, updated: now };
}

/** The title to show: the note's own title, or its first non-empty line */
export function displayTitle(note: Pick<Note, 'title' | 'content'>): string {
  if (note.title.trim()) return note.title.trim();
  const first = note.content.split('\n').find((l) => l.trim());
  return first ? first.trim().slice(0, 60) : 'Untitled note';
}

export function previewOf(note: Pick<Note, 'title' | 'content'>): string {
  const lines = note.content.split('\n').map((l) => l.trim()).filter(Boolean);
  // Without a title the first line is already the heading, so the preview starts after it
  const rest = note.title.trim() ? lines : lines.slice(1);
  return rest.join(' ').slice(0, 90);
}

export function searchNotes(notes: Note[], query: string): Note[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return notes;
  return notes.filter((n) => {
    const hay = `${n.title}\n${n.content}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

export function sortNotes(notes: Note[], by: NoteSort): Note[] {
  const list = [...notes];
  if (by === 'title') return list.sort((a, b) => displayTitle(a).localeCompare(displayTitle(b), undefined, { sensitivity: 'base', numeric: true }));
  return list.sort((a, b) => b[by] - a[by]);
}

export interface TextStats {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  lines: number;
  line: number;
  column: number;
}

/** Counts plus the cursor's line and column (1-based), like a desktop editor's status bar */
export function textStats(text: string, cursor = 0): TextStats {
  const before = text.slice(0, cursor);
  const lastBreak = before.lastIndexOf('\n');
  return {
    words: text.trim() ? text.trim().split(/\s+/).length : 0,
    characters: [...text].length,
    charactersNoSpaces: [...text.replace(/\s/g, '')].length,
    lines: text ? text.split('\n').length : 1,
    line: before.split('\n').length,
    column: [...before.slice(lastBreak + 1)].length + 1,
  };
}

export interface FindOptions {
  matchCase: boolean;
  wholeWord: boolean;
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function pattern(query: string, o: FindOptions): RegExp | null {
  if (!query) return null;
  const body = escapeRegex(query);
  // \b only works next to word characters, so whole-word matching uses look-arounds instead
  return new RegExp(o.wholeWord ? `(?<![\\p{L}\\p{N}_])${body}(?![\\p{L}\\p{N}_])` : body, `gu${o.matchCase ? '' : 'i'}`);
}

/** Start positions of every match */
export function findAll(text: string, query: string, o: FindOptions): number[] {
  const re = pattern(query, o);
  if (!re) return [];
  return [...text.matchAll(re)].map((m) => m.index!);
}

/** The match to jump to from the cursor, wrapping around at the end (or start, going backwards) */
export function nextMatch(matches: number[], from: number, backwards = false): number {
  if (!matches.length) return -1;
  if (backwards) {
    for (let i = matches.length - 1; i >= 0; i--) if (matches[i] < from) return i;
    return matches.length - 1;
  }
  const i = matches.findIndex((m) => m >= from);
  return i === -1 ? 0 : i;
}

export function replaceAll(text: string, query: string, replacement: string, o: FindOptions): { text: string; count: number } {
  const re = pattern(query, o);
  if (!re) return { text, count: 0 };
  let count = 0;
  // A function keeps "$1" or "$&" in the replacement literal
  const out = text.replace(re, () => {
    count++;
    return replacement;
  });
  return { text: out, count };
}

/** Date and time like Windows Notepad's F5: "10:30 22/10/2026", in the visitor's own format */
export function dateTimeStamp(d = new Date(), locale?: string): string {
  return `${d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })} ${d.toLocaleDateString(locale)}`;
}

/** A safe file name from a note title */
export function fileNameFor(note: Pick<Note, 'title' | 'content'>, ext = 'txt'): string {
  const base = displayTitle(note)
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return `${base || 'note'}.${ext}`;
}

/** Makes file names unique inside one ZIP: "a.txt", "a (2).txt" */
export function uniqueNames(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((n) => {
    const key = n.toLowerCase();
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    return count === 1 ? n : n.replace(/(\.[^.]+)?$/, (ext) => ` (${count})${ext}`);
  });
}

export const SPECIAL_CHARACTERS: { group: string; chars: string }[] = [
  { group: 'Punctuation', chars: '–—…‘’“”«»•·¶§†‡¡¿' },
  { group: 'Symbols', chars: '©®™°±×÷≈≠≤≥∞√∑π‰№' },
  { group: 'Currency', chars: '€£¥₹₩₽₺¢₿' },
  { group: 'Arrows', chars: '←→↑↓↔⇐⇒⇔↩↪' },
  { group: 'Fractions & powers', chars: '½⅓⅔¼¾⅛¹²³ⁿ' },
  { group: 'Ticks & shapes', chars: '✓✔✗✘★☆●○■□▲►◆♥' },
];

export const QUICK_EMOJIS = '😀😂😊😍🤔😎😢😡👍👎🙏👏💪🎉🔥✨❤️💡✅❌⚠️📌📎📅⏰🚀';
