import { createTwoFilesPatch, diffArrays, diffChars, diffWords, diffWordsWithSpace } from 'diff';

/**
 * Text comparison for the Text Compare tool. Pure functions, unit-tested.
 * Line mode pairs changed lines up for a side-by-side view and highlights the changed words inside them.
 */

export type DiffMode = 'line' | 'word' | 'char';

export interface DiffOptions {
  mode: DiffMode;
  ignoreCase: boolean;
  /** Ignore leading/trailing spaces and treat runs of spaces and tabs as one */
  ignoreWhitespace: boolean;
}

/** A piece of text and how it changed */
export interface Segment {
  text: string;
  type: 'same' | 'added' | 'removed';
}

export interface SideCell {
  /** 1-based line number, or null for a filler cell opposite an added/removed line */
  line: number | null;
  /** The line split into segments, so changed words can be highlighted */
  segments: Segment[];
  type: 'same' | 'added' | 'removed' | 'changed' | 'empty';
}

export interface SideRow {
  left: SideCell;
  right: SideCell;
}

export interface DiffResult {
  /** Inline view: the merged text in order */
  segments: Segment[];
  /** Side-by-side rows (line mode only) */
  rows: SideRow[];
  stats: { added: number; removed: number; changed: number; unchanged: number; similarity: number; unit: string };
  identical: boolean;
}

/** Character limits keep the browser responsive: word and character diffs grow quickly with input size */
export const MODE_LIMITS: Record<DiffMode, number> = { line: 2_000_000, word: 300_000, char: 30_000 };

const splitLines = (s: string) => (s === '' ? [] : s.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n'));

function lineKey(line: string, o: DiffOptions) {
  let k = line;
  if (o.ignoreWhitespace) k = k.trim().replace(/[ \t]+/g, ' ');
  if (o.ignoreCase) k = k.toLowerCase();
  return k;
}

/** Word-level highlight inside a pair of changed lines */
function inlinePair(a: string, b: string, o: DiffOptions): { left: Segment[]; right: Segment[] } {
  const parts = diffWordsWithSpace(a, b, { ignoreCase: o.ignoreCase });
  const left: Segment[] = [];
  const right: Segment[] = [];
  for (const p of parts) {
    if (p.added) right.push({ text: p.value, type: 'added' });
    else if (p.removed) left.push({ text: p.value, type: 'removed' });
    else {
      left.push({ text: p.value, type: 'same' });
      right.push({ text: p.value, type: 'same' });
    }
  }
  return { left, right };
}

function compareLines(a: string, b: string, o: DiffOptions): DiffResult {
  const linesA = splitLines(a);
  const linesB = splitLines(b);
  const changes = diffArrays(
    linesA.map((l) => lineKey(l, o)),
    linesB.map((l) => lineKey(l, o))
  );

  const rows: SideRow[] = [];
  const segments: Segment[] = [];
  let ia = 0;
  let ib = 0;
  let added = 0;
  let removed = 0;
  let changed = 0;
  let unchanged = 0;
  const empty: SideCell = { line: null, segments: [], type: 'empty' };

  for (let i = 0; i < changes.length; i++) {
    const c = changes[i];
    const n = c.count ?? c.value.length;
    if (!c.added && !c.removed) {
      for (let k = 0; k < n; k++) {
        const la = linesA[ia++];
        const lb = linesB[ib++];
        rows.push({ left: { line: ia, segments: [{ text: la, type: 'same' }], type: 'same' }, right: { line: ib, segments: [{ text: lb, type: 'same' }], type: 'same' } });
        segments.push({ text: `${la}\n`, type: 'same' });
      }
      unchanged += n;
      continue;
    }
    // A removal followed by an addition is a block of changed lines: pair them up
    const next = changes[i + 1];
    const removedLines = c.removed ? linesA.slice(ia, ia + n) : [];
    const addedLines = c.added ? linesB.slice(ib, ib + n) : c.removed && next?.added ? linesB.slice(ib, ib + (next.count ?? next.value.length)) : [];
    if (c.removed && next?.added) i++;

    const pairs = Math.max(removedLines.length, addedLines.length);
    for (let k = 0; k < pairs; k++) {
      const la = removedLines[k];
      const lb = addedLines[k];
      if (la !== undefined && lb !== undefined) {
        const { left, right } = inlinePair(la, lb, o);
        rows.push({ left: { line: ++ia, segments: left, type: 'changed' }, right: { line: ++ib, segments: right, type: 'changed' } });
        changed++;
      } else if (la !== undefined) {
        rows.push({ left: { line: ++ia, segments: [{ text: la, type: 'removed' }], type: 'removed' }, right: empty });
        removed++;
      } else {
        rows.push({ left: empty, right: { line: ++ib, segments: [{ text: lb!, type: 'added' }], type: 'added' } });
        added++;
      }
    }
    for (const l of removedLines) segments.push({ text: `${l}\n`, type: 'removed' });
    for (const l of addedLines) segments.push({ text: `${l}\n`, type: 'added' });
  }

  const total = Math.max(linesA.length, linesB.length);
  return {
    segments,
    rows,
    stats: { added, removed, changed, unchanged, similarity: total ? Math.round((unchanged / total) * 1000) / 10 : 100, unit: 'lines' },
    identical: added + removed + changed === 0,
  };
}

function compareInline(a: string, b: string, o: DiffOptions): DiffResult {
  let A = a;
  let B = b;
  if (o.ignoreWhitespace) {
    A = A.replace(/[ \t]+/g, ' ').trim();
    B = B.replace(/[ \t]+/g, ' ').trim();
  }
  const parts = o.mode === 'char' ? diffChars(A, B, { ignoreCase: o.ignoreCase }) : (o.ignoreWhitespace ? diffWords : diffWordsWithSpace)(A, B, { ignoreCase: o.ignoreCase });
  const segments: Segment[] = parts.map((p) => ({ text: p.value, type: p.added ? 'added' : p.removed ? 'removed' : 'same' }));
  // Count words (or characters) rather than diff chunks
  const size = (s: string) => (o.mode === 'char' ? s.length : s.split(/\s+/).filter(Boolean).length);
  let added = 0;
  let removed = 0;
  let unchanged = 0;
  for (const s of segments) {
    if (s.type === 'added') added += size(s.text);
    else if (s.type === 'removed') removed += size(s.text);
    else unchanged += size(s.text);
  }
  const total = Math.max(size(A), size(B));
  return {
    segments,
    rows: [],
    stats: { added, removed, changed: 0, unchanged, similarity: total ? Math.round((Math.min(unchanged, total) / total) * 1000) / 10 : 100, unit: o.mode === 'char' ? 'characters' : 'words' },
    identical: added + removed === 0,
  };
}

export function compareTexts(a: string, b: string, o: DiffOptions): DiffResult {
  return o.mode === 'line' ? compareLines(a, b, o) : compareInline(a, b, o);
}

/** Standard unified diff (patch) text, as produced by `diff -u` or git */
export function unifiedPatch(a: string, b: string, names: [string, string] = ['original.txt', 'changed.txt']): string {
  return createTwoFilesPatch(names[0], names[1], a.endsWith('\n') || !a ? a : `${a}\n`, b.endsWith('\n') || !b ? b : `${b}\n`, '', '', { context: 3 });
}
