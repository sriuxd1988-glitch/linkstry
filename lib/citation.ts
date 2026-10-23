/**
 * Reference formatting for the Citation Generator: APA 7, MLA 9, Chicago 17 (bibliography) and Harvard.
 * A citation is built from segments so it can be copied as rich text (with italics) or plain text.
 */

export type CitationStyle = 'apa' | 'mla' | 'chicago' | 'harvard';
export type SourceType = 'website' | 'journal' | 'book';

export interface Author {
  given: string;
  family: string;
}

export interface Source {
  type: SourceType;
  authors: Author[];
  /** An organisation as author, e.g. "World Health Organization" (used when there are no people) */
  organisation?: string;
  title: string;
  /** Website name, journal name, or (for books) unused */
  container?: string;
  publisher?: string;
  year?: string;
  month?: string;
  day?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  edition?: string;
  doi?: string;
  url?: string;
  /** YYYY-MM-DD */
  accessed?: string;
}

export interface Segment {
  text: string;
  italic?: boolean;
}

export const STYLE_NAMES: Record<CitationStyle, string> = { apa: 'APA 7th', mla: 'MLA 9th', chicago: 'Chicago 17th', harvard: 'Harvard' };

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MLA_MONTHS = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];

const clean = (s?: string) => (s ?? '').trim().replace(/\s+/g, ' ');
const initials = (given: string) =>
  clean(given)
    .split(/[\s.]+/)
    .filter(Boolean)
    .map((part) => part.split('-').map((p) => `${p[0].toUpperCase()}.`).join('-'))
    .join(' ');
/** Ends a piece with a full stop unless it already ends with punctuation */
const stop = (s: string) => (/[.?!]$/.test(s) ? s : `${s}.`);
const ordinal = (n: string) => {
  const v = Number(n);
  if (!Number.isInteger(v)) return n;
  const teen = v % 100 >= 11 && v % 100 <= 13;
  return `${v}${teen ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[v % 10] ?? 'th'}`;
};
const pageRange = (p?: string) => clean(p).replace(/\s*[-–—]\s*/g, '–');
const doiUrl = (doi?: string) => (clean(doi) ? `https://doi.org/${clean(doi).replace(/^(https?:\/\/(dx\.)?doi\.org\/|doi:\s*)/i, '')}` : '');

function monthIndex(m?: string) {
  const v = clean(m);
  if (!v) return -1;
  if (/^\d+$/.test(v)) return Number(v) - 1;
  return MONTHS.findIndex((name) => name.toLowerCase().startsWith(v.toLowerCase().slice(0, 3)));
}

function hasPeople(s: Source) {
  return s.authors.some((a) => clean(a.family) || clean(a.given));
}

/** "Smith, J. A., & Lee, K." */
function apaAuthors(s: Source) {
  const list = s.authors.filter((a) => clean(a.family) || clean(a.given)).map((a) => (clean(a.given) ? `${clean(a.family)}, ${initials(a.given)}` : clean(a.family)));
  if (!list.length) return clean(s.organisation);
  if (list.length === 1) return list[0];
  if (list.length <= 20) return `${list.slice(0, -1).join(', ')}, & ${list[list.length - 1]}`;
  return `${list.slice(0, 19).join(', ')}, . . . ${list[list.length - 1]}`;
}

/** "Smith, John, and Kim Lee" / "Smith, John, et al." */
function mlaAuthors(s: Source) {
  const list = s.authors.filter((a) => clean(a.family) || clean(a.given));
  if (!list.length) return clean(s.organisation);
  const inverted = (a: Author) => (clean(a.given) ? `${clean(a.family)}, ${clean(a.given)}` : clean(a.family));
  if (list.length === 1) return inverted(list[0]);
  if (list.length === 2) return `${inverted(list[0])}, and ${clean(`${list[1].given} ${list[1].family}`)}`;
  return `${inverted(list[0])}, et al.`;
}

/** "Smith, John, Kim Lee, and Ana Ruiz" (up to 10, otherwise the first 7 and "et al.") */
function chicagoAuthors(s: Source) {
  const all = s.authors.filter((a) => clean(a.family) || clean(a.given));
  if (!all.length) return clean(s.organisation);
  const list = all.length > 10 ? all.slice(0, 7) : all;
  const names = list.map((a, i) => (i === 0 ? (clean(a.given) ? `${clean(a.family)}, ${clean(a.given)}` : clean(a.family)) : clean(`${a.given} ${a.family}`)));
  if (all.length > 10) return `${names.join(', ')}, et al.`;
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]}, and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

/** "Smith, J.A., Lee, K. and Ruiz, A." (4 or more: "Smith, J.A. et al.") */
function harvardAuthors(s: Source) {
  const list = s.authors.filter((a) => clean(a.family) || clean(a.given)).map((a) => (clean(a.given) ? `${clean(a.family)}, ${initials(a.given).replace(/ /g, '')}` : clean(a.family)));
  if (!list.length) return clean(s.organisation);
  if (list.length >= 4) return `${list[0]} et al.`;
  if (list.length === 1) return list[0];
  return `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}

function dateParts(s: Source) {
  const m = monthIndex(s.month);
  const d = clean(s.day) ? Number(s.day) : undefined;
  return { y: clean(s.year), m, d };
}

function accessedParts(s: Source) {
  const match = clean(s.accessed).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? { y: match[1], m: Number(match[2]) - 1, d: Number(match[3]) } : null;
}

const join = (parts: (Segment | string | false | undefined | null)[]): Segment[] =>
  parts
    .filter((p): p is Segment | string => Boolean(p))
    .map((p) => (typeof p === 'string' ? { text: p } : p))
    .filter((p) => p.text.length > 0);

function apa(s: Source): Segment[] {
  const authors = apaAuthors(s);
  const { y, m, d } = dateParts(s);
  const date = y ? (s.type === 'website' && m >= 0 ? `${y}, ${MONTHS[m]}${d ? ` ${d}` : ''}` : y) : 'n.d.';
  const link = doiUrl(s.doi) || clean(s.url);
  const title = clean(s.title);
  // Without an author, the title moves to the author position
  const head: Segment[] = authors ? join([`${stop(authors)} (${date}). `]) : [];
  if (s.type === 'journal') {
    return join([
      ...head,
      authors ? `${stop(title)} ` : `${stop(title)} (${date}). `,
      { text: clean(s.container), italic: true },
      clean(s.volume) && ', ',
      { text: clean(s.volume), italic: true },
      clean(s.issue) && `(${clean(s.issue)})`,
      clean(s.pages) && `, ${pageRange(s.pages)}`,
      '.',
      link && ` ${link}`,
    ]);
  }
  if (s.type === 'book') {
    return join([
      ...head,
      { text: title, italic: true },
      clean(s.edition) && ` (${ordinal(clean(s.edition))} ed.)`,
      authors ? '. ' : ` (${date}). `,
      clean(s.publisher) && `${stop(clean(s.publisher))}`,
      link && ` ${link}`,
    ]);
  }
  const site = clean(s.container);
  return join([
    ...head,
    { text: title, italic: true },
    authors ? '. ' : ` (${date}). `,
    // The site name is left out when it is the same as the author
    site && site !== authors && `${stop(site)} `,
    link,
  ]);
}

function mla(s: Source): Segment[] {
  // An organisation that is also the website's name is not repeated as the author
  const authors = s.type === 'website' && !hasPeople(s) && clean(s.organisation) === clean(s.container) ? '' : mlaAuthors(s);
  const { y, m, d } = dateParts(s);
  const date = [d, m >= 0 ? MLA_MONTHS[m] : '', y].filter(Boolean).join(' ');
  const link = doiUrl(s.doi) || clean(s.url).replace(/^https?:\/\//, '');
  const acc = accessedParts(s);
  if (s.type === 'journal') {
    return join([
      authors && `${stop(authors)} `,
      `“${stop(clean(s.title))}” `,
      { text: clean(s.container), italic: true },
      clean(s.volume) && `, vol. ${clean(s.volume)}`,
      clean(s.issue) && `, no. ${clean(s.issue)}`,
      y && `, ${date || y}`,
      clean(s.pages) && `, pp. ${pageRange(s.pages)}`,
      '.',
      link && ` ${stop(link)}`,
    ]);
  }
  if (s.type === 'book') {
    return join([
      authors && `${stop(authors)} `,
      { text: stop(clean(s.title)), italic: true },
      clean(s.edition) && ` ${ordinal(clean(s.edition))} ed.${clean(s.publisher) || y ? ',' : ''}`,
      clean(s.publisher) && ` ${clean(s.publisher)}`,
      y && `${clean(s.publisher) ? ',' : ''} ${y}`,
      '.',
    ]);
  }
  return join([
    authors && `${stop(authors)} `,
    `“${stop(clean(s.title))}” `,
    clean(s.container) && { text: clean(s.container), italic: true },
    clean(s.container) && ', ',
    date && `${date}, `,
    link ? stop(link) : '',
    acc && ` Accessed ${acc.d} ${MLA_MONTHS[acc.m]} ${acc.y}.`,
  ]);
}

function chicago(s: Source): Segment[] {
  const authors = chicagoAuthors(s);
  const { y, m, d } = dateParts(s);
  const link = doiUrl(s.doi) || clean(s.url);
  const acc = accessedParts(s);
  if (s.type === 'journal') {
    return join([
      authors && `${stop(authors)} `,
      `“${stop(clean(s.title))}” `,
      { text: clean(s.container), italic: true },
      clean(s.volume) && ` ${clean(s.volume)}`,
      clean(s.issue) && `, no. ${clean(s.issue)}`,
      y && ` (${m >= 0 ? `${MONTHS[m]} ` : ''}${y})`,
      clean(s.pages) ? `: ${pageRange(s.pages)}.` : '.',
      link && ` ${link}.`,
    ]);
  }
  if (s.type === 'book') {
    return join([
      authors && `${stop(authors)} `,
      { text: stop(clean(s.title)), italic: true },
      clean(s.edition) && ` ${ordinal(clean(s.edition))} ed.`,
      ' ',
      [clean(s.publisher), y].filter(Boolean).join(', '),
      '.',
      link && ` ${link}.`,
    ]);
  }
  const date = y ? `${m >= 0 ? `${MONTHS[m]} ${d ? `${d}, ` : ''}` : ''}${y}` : '';
  return join([
    authors && `${stop(authors)} `,
    `“${stop(clean(s.title))}” `,
    clean(s.container) && `${stop(clean(s.container))} `,
    date ? `${date}. ` : acc ? `Accessed ${MONTHS[acc.m]} ${acc.d}, ${acc.y}. ` : '',
    link && `${link}.`,
  ]);
}

function harvard(s: Source): Segment[] {
  const authors = harvardAuthors(s);
  const { y } = dateParts(s);
  const acc = accessedParts(s);
  const year = y || 'no date';
  const doi = doiUrl(s.doi);
  const url = clean(s.url);
  if (s.type === 'journal') {
    return join([
      authors ? `${authors} (${year}) ` : '',
      `‘${clean(s.title)}’, `,
      { text: clean(s.container), italic: true },
      clean(s.volume) && `, ${clean(s.volume)}`,
      clean(s.issue) && `(${clean(s.issue)})`,
      clean(s.pages) && `, pp. ${pageRange(s.pages)}`,
      !authors && ` (${year})`,
      '.',
      doi ? ` Available at: ${doi}.` : url ? ` Available at: ${url}${acc ? ` (Accessed: ${acc.d} ${MONTHS[acc.m]} ${acc.y})` : ''}.` : '',
    ]);
  }
  if (s.type === 'book') {
    return join([
      authors ? `${authors} (${year}) ` : '',
      { text: clean(s.title), italic: true },
      !authors && ` (${year})`,
      '. ',
      clean(s.edition) && `${ordinal(clean(s.edition))} edn. `,
      clean(s.publisher) && stop(clean(s.publisher)),
    ]);
  }
  return join([
    authors ? `${authors} (${year}) ` : '',
    { text: clean(s.title), italic: true },
    !authors && ` (${year})`,
    '. ',
    url && `Available at: ${url}`,
    url && acc && ` (Accessed: ${acc.d} ${MONTHS[acc.m]} ${acc.y})`,
    url && '.',
  ]);
}

export function formatCitation(source: Source, style: CitationStyle): Segment[] {
  const segments = { apa, mla, chicago, harvard }[style](source);
  // Merge neighbours with the same styling and tidy doubled spaces/punctuation
  const out: Segment[] = [];
  for (const seg of segments) {
    const last = out[out.length - 1];
    if (last && Boolean(last.italic) === Boolean(seg.italic)) last.text += seg.text;
    else out.push({ ...seg });
  }
  for (const seg of out) seg.text = seg.text.replace(/ {2,}/g, ' ').replace(/\.\./g, '.').replace(/\?\./g, '?').replace(/!\./g, '!');
  if (out[0]) out[0].text = out[0].text.trimStart();
  if (out.length) out[out.length - 1].text = out[out.length - 1].text.trimEnd();
  return out.filter((s) => s.text);
}

export const citationText = (segments: Segment[]) => segments.map((s) => s.text).join('');

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const citationHtml = (segments: Segment[]) => segments.map((s) => (s.italic ? `<i>${escapeHtml(s.text)}</i>` : escapeHtml(s.text))).join('');

/** The short in-text form, e.g. (Smith & Lee, 2020) */
export function inTextCitation(s: Source, style: CitationStyle): string {
  const people = s.authors.filter((a) => clean(a.family));
  const fam = people.map((a) => clean(a.family));
  // MLA leaves out an organisation that is also the website, so the title stands in for it
  const orgOmitted = style === 'mla' && s.type === 'website' && clean(s.organisation) === clean(s.container);
  const who = fam.length === 0 ? (!orgOmitted && clean(s.organisation)) || `“${clean(s.title).split(' ').slice(0, 4).join(' ')}”` : fam.length === 1 ? fam[0] : fam.length === 2 ? `${fam[0]} ${style === 'apa' ? '&' : 'and'} ${fam[1]}` : style === 'chicago' && fam.length === 3 ? `${fam[0]}, ${fam[1]}, and ${fam[2]}` : `${fam[0]} et al.`;
  const y = clean(s.year) || (style === 'mla' ? '' : 'n.d.');
  if (style === 'mla') return `(${who}${clean(s.pages) ? ` ${pageRange(s.pages).split('–')[0]}` : ''})`;
  if (style === 'chicago') return `(${who} ${y})`;
  return `(${who}, ${y})`;
}

// ---------- Crossref (DOI lookup) ----------

/** Extracts a DOI from a DOI, a doi.org link or a publisher URL that contains one */
export function parseDoi(input: string): string | null {
  const m = input.trim().match(/10\.\d{4,9}\/[^\s"<>]+/);
  return m ? m[0].replace(/[.,;)\]]+$/, '') : null;
}

interface CrossrefWork {
  type?: string;
  title?: string[];
  author?: { given?: string; family?: string; name?: string }[];
  'container-title'?: string[];
  publisher?: string;
  issued?: { 'date-parts'?: number[][] };
  published?: { 'date-parts'?: number[][] };
  volume?: string;
  issue?: string;
  page?: string;
  DOI?: string;
  URL?: string;
  'edition-number'?: string;
}

/** Converts a Crossref /works response message into a Source */
export function fromCrossref(work: CrossrefWork): Source {
  const parts = work.issued?.['date-parts']?.[0] ?? work.published?.['date-parts']?.[0] ?? [];
  const type: SourceType = /^book/.test(work.type ?? '') || work.type === 'monograph' ? 'book' : work['container-title']?.[0] ? 'journal' : 'website';
  const people = (work.author ?? []).filter((a) => a.family || a.given);
  const org = (work.author ?? []).find((a) => a.name)?.name;
  return {
    type,
    authors: people.map((a) => ({ given: a.given ?? '', family: a.family ?? '' })),
    organisation: people.length ? undefined : org,
    title: (work.title?.[0] ?? '').replace(/<[^>]+>/g, ''),
    container: work['container-title']?.[0] ?? '',
    publisher: work.publisher ?? '',
    year: parts[0] ? String(parts[0]) : '',
    month: parts[1] ? String(parts[1]) : '',
    day: parts[2] ? String(parts[2]) : '',
    volume: work.volume ?? '',
    issue: work.issue ?? '',
    pages: work.page ?? '',
    edition: work['edition-number'] ?? '',
    doi: work.DOI ?? '',
    url: '',
  };
}
