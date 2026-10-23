import { z } from 'zod';
import { defineProcessor, ProcessorMap, ToolError, text, optionalText, bool, num, table } from '../define';
import { stripTracking } from '@/lib/url-tools';
import { WORDS } from '@/lib/wordlist';

/**
 * Text and developer utilities. Pure functions - safe in the browser and on the server.
 */

const MAX_OUTPUT = 5 * 1024 * 1024;

const lines = (s: string) => s.split(/\r?\n/);
const list = (s: string) => s.split(/[\s,;]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);

function randomInt(maxExclusive: number): number {
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);
  do globalThis.crypto.getRandomValues(buf);
  while (buf[0] >= limit);
  return buf[0] % maxExclusive;
}

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function graphemes(s: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s), (x) => x.segment);
  }
  return Array.from(s);
}

const WORD_RE = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
const words = (s: string) => s.match(WORD_RE) ?? [];

/** Sort strings naturally (item2 before item10), ignoring case */
const naturalCompare = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

// ---------- Case conversion ----------

function splitIdentifierWords(s: string): string[] {
  return s
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

const capitalize = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();

// Short words that headline style (AP / Chicago) keeps lowercase unless first or last
const MINOR_WORDS = new Set('a an and as at but by for from in into nor of off on onto or per so the to up via vs with yet'.split(' '));

export const CASES: [string, string][] = [
  ['upper', 'UPPERCASE'],
  ['lower', 'lowercase'],
  ['title', 'Title Case'],
  ['headline', 'Headline Case'],
  ['sentence', 'Sentence case'],
  ['camel', 'camelCase'],
  ['pascal', 'PascalCase'],
  ['snake', 'snake_case'],
  ['kebab', 'kebab-case'],
  ['constant', 'CONSTANT_CASE'],
  ['train', 'Train-Case'],
  ['dot', 'dot.case'],
  ['path', 'path/case'],
  ['alternating', 'aLtErNaTiNg'],
  ['inverse', 'iNVERSE'],
];

export function convertCase(s: string, mode: string): string {
  switch (mode) {
    case 'upper':
      return s.toUpperCase();
    case 'lower':
      return s.toLowerCase();
    case 'title':
      return s.toLowerCase().replace(/(^|[\s\-_(["“])(\p{L})/gu, (_, sep, c) => sep + c.toUpperCase());
    case 'headline':
      return lines(s)
        .map((line) => {
          const parts = line.toLowerCase().split(/(\s+)/);
          const wordIdx = parts.map((p, i) => (/\S/.test(p) ? i : -1)).filter((i) => i >= 0);
          const first = wordIdx[0], last = wordIdx[wordIdx.length - 1];
          return parts
            .map((p, i) => {
              if (!/\S/.test(p)) return p;
              const bare = p.replace(/[^\p{L}]/gu, '');
              // Words after a colon start a new phrase, so they are capitalised too
              const afterColon = i > 1 && /:$/.test(parts[i - 2]);
              if (i !== first && i !== last && !afterColon && MINOR_WORDS.has(bare)) return p;
              return p.replace(/\p{L}/u, (c) => c.toUpperCase()).replace(/-(\p{L})/gu, (_, c) => `-${c.toUpperCase()}`);
            })
            .join('');
        })
        .join('\n');
    case 'sentence':
      return s.toLowerCase().replace(/(^\s*|[.!?]\s+|\n\s*)(\p{L})/gu, (_, sep, c) => sep + c.toUpperCase());
    case 'alternating':
      return Array.from(s).map((c, i) => (i % 2 ? c.toUpperCase() : c.toLowerCase())).join('');
    case 'inverse':
      return Array.from(s).map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join('');
  }
  // Identifier styles are applied per line
  return lines(s)
    .map((line) => {
      const w = splitIdentifierWords(line);
      switch (mode) {
        case 'camel':
          return w.map((x, i) => (i ? capitalize(x) : x.toLowerCase())).join('');
        case 'pascal':
          return w.map(capitalize).join('');
        case 'snake':
          return w.map((x) => x.toLowerCase()).join('_');
        case 'kebab':
          return w.map((x) => x.toLowerCase()).join('-');
        case 'constant':
          return w.map((x) => x.toUpperCase()).join('_');
        case 'train':
          return w.map(capitalize).join('-');
        case 'dot':
          return w.map((x) => x.toLowerCase()).join('.');
        case 'path':
          return w.map((x) => x.toLowerCase()).join('/');
        default:
          throw new ToolError(`Unknown case: ${mode}`);
      }
    })
    .join('\n');
}

// ---------- Slugs ----------

const SLUG_STOP_WORDS = new Set('a an and are as at be but by for from in into is it of on or so than that the then this to was were will with'.split(' '));

export function slugify(s: string, separator = '-', opts: { maxLength?: number; removeStopWords?: boolean; keepCase?: boolean } = {}): string {
  let words = s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[æÆ]/g, 'ae')
    .replace(/[øØ]/g, 'o')
    .replace(/&/g, ' and ')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean);
  if (!opts.keepCase) words = words.map((w) => w.toLowerCase());
  // Keep at least one word even if every word is a stop word
  if (opts.removeStopWords && words.some((w) => !SLUG_STOP_WORDS.has(w.toLowerCase()))) words = words.filter((w) => !SLUG_STOP_WORDS.has(w.toLowerCase()));
  let slug = words.join(separator);
  if (opts.maxLength && slug.length > opts.maxLength) {
    // Cut at a word boundary where possible
    const cut = slug.slice(0, opts.maxLength + 1);
    const at = cut.lastIndexOf(separator);
    slug = (at > 0 ? cut.slice(0, at) : slug.slice(0, opts.maxLength)).replace(new RegExp(`${escapeRegExp(separator)}+$`), '');
  }
  return slug;
}

// ---------- Email ----------

const EMAIL_FIND_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

export function validateEmail(email: string): string | null {
  if (email.length > 254) return 'Longer than 254 characters';
  const at = email.lastIndexOf('@');
  if (at < 1) return 'Missing local part or @';
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (local.length > 64) return 'Local part longer than 64 characters';
  if (!/^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/.test(local)) {
    return 'Invalid characters or dots in the local part';
  }
  if (!domain.includes('.')) return 'Domain has no dot';
  const labels = domain.split('.');
  if (labels.some((l) => !/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(l))) return 'Invalid domain name';
  if (!/^[A-Za-z]{2,}$/.test(labels[labels.length - 1])) return 'Invalid top-level domain';
  return null;
}

const POPULAR_DOMAINS = [
  'gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com', 'aol.com', 'live.com', 'msn.com', 'me.com', 'mac.com',
  'protonmail.com', 'proton.me', 'gmx.com', 'gmx.de', 'yandex.com', 'mail.com', 'zoho.com', 'comcast.net', 'yahoo.co.uk', 'hotmail.co.uk',
  'googlemail.com', 'web.de', 'qq.com', '163.com', 'rediffmail.com',
];

// Throwaway inbox services: addresses work but are abandoned quickly
const DISPOSABLE_DOMAINS = new Set(
  ('mailinator.com guerrillamail.com guerrillamail.net 10minutemail.com 10minutemail.net tempmail.com temp-mail.org yopmail.com ' +
    'throwawaymail.com trashmail.com sharklasers.com getnada.com nada.email dispostable.com maildrop.cc mintemail.com fakeinbox.com ' +
    'mohmal.com emailondeck.com tempinbox.com spamgourmet.com mytemp.email tempr.email discard.email burnermail.io moakt.com ' +
    'getairmail.com mailnesia.com mailcatch.com inboxkitten.com tmpmail.org tmail.ws 33mail.com spambox.us trashmail.de').split(' ')
);

const ROLE_ACCOUNTS = new Set(
  'admin administrator info support sales contact help billing abuse postmaster webmaster hostmaster noreply no-reply donotreply marketing office team hr jobs careers enquiries inquiries hello security root'.split(' ')
);

function editDistance(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      // Swapped neighbours (gmial) count as one edit
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
    }
  }
  return dp[a.length][b.length];
}

/** A likely intended domain for a misspelt popular one (gmial.com -> gmail.com) */
export function suggestDomain(domain: string): string | null {
  const d = domain.toLowerCase();
  if (POPULAR_DOMAINS.includes(d)) return null;
  let best: { domain: string; dist: number } | null = null;
  for (const p of POPULAR_DOMAINS) {
    const dist = editDistance(d, p);
    if (dist <= 2 && (!best || dist < best.dist)) best = { domain: p, dist };
  }
  return best?.domain ?? null;
}

// ---------- Readability ----------

function syllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const groups = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '').match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups?.length ?? 1);
}

/** Flesch reading ease: 90+ very easy, 60-70 plain English, below 30 very difficult */
export function fleschReadingEase(wordList: string[], sentenceCount: number): number | null {
  if (wordList.length < 1 || sentenceCount < 1) return null;
  const syl = wordList.reduce((n, w) => n + syllables(w), 0);
  return Math.round((206.835 - 1.015 * (wordList.length / sentenceCount) - 84.6 * (syl / wordList.length)) * 10) / 10;
}

const readingLevel = (score: number) =>
  score >= 90 ? 'Very easy' : score >= 80 ? 'Easy' : score >= 70 ? 'Fairly easy' : score >= 60 ? 'Plain English' : score >= 50 ? 'Fairly difficult' : score >= 30 ? 'Difficult' : 'Very difficult';

const PLATFORM_LIMITS: [string, number][] = [
  ['SEO title tag', 60],
  ['Meta description', 160],
  ['SMS (one message)', 160],
  ['X / Twitter post', 280],
  ['Bluesky post', 300],
  ['Threads post', 500],
  ['Instagram caption', 2200],
  ['LinkedIn post', 3000],
  ['YouTube description', 5000],
];

// ---------- Word density ----------

const STOP_WORDS = new Set(
  'a an and are as at be but by for from has have he her his i if in into is it its me my no not of on or our she so that the their them then there these they this to too us was we were what when which who will with you your'.split(
    ' '
  )
);

// ---------- Palindromes ----------

/** Longest palindromic run of characters, by expanding around each centre */
function longestPalindrome(chars: string[]): string {
  let best = [0, 0];
  for (let c = 0; c < chars.length; c++) {
    for (const [lo0, hi0] of [[c, c], [c, c + 1]]) {
      let lo = lo0, hi = hi0;
      while (lo >= 0 && hi < chars.length && chars[lo] === chars[hi]) {
        lo--;
        hi++;
      }
      if (hi - lo - 1 > best[1] - best[0]) best = [lo + 1, hi];
    }
  }
  return chars.slice(best[0], best[1]).join('');
}

// ---------- SQL ----------

/** Collapse SQL onto one line: drop comments and extra whitespace, but never touch quoted text */
export function minifySql(sql: string): string {
  // No space is needed next to these characters
  const tight = '(),;=<>!';
  let out = '';
  let gap = false;
  const emit = (token: string) => {
    const last = out.at(-1) ?? '';
    // Separate statements with "; " for readability
    if (last === ';') out += ' ';
    else if (gap && out && !tight.includes(last) && !tight.includes(token[0])) out += ' ';
    gap = false;
    out += token;
  };
  let i = 0;
  while (i < sql.length) {
    const c = sql[i];
    if (c === "'" || c === '"' || c === '`') {
      // Doubled quotes ('') are an escaped quote inside the string
      let j = i + 1;
      while (j < sql.length && !(sql[j] === c && sql[j + 1] !== c)) j += sql[j] === c ? 2 : 1;
      emit(sql.slice(i, j + 1));
      i = j + 1;
    } else if (c === '-' && sql[i + 1] === '-') {
      while (i < sql.length && sql[i] !== '\n') i++;
      gap = true;
    } else if (c === '/' && sql[i + 1] === '*') {
      const end = sql.indexOf('*/', i + 2);
      i = end === -1 ? sql.length : end + 2;
      gap = true;
    } else if (/\s/.test(c)) {
      i++;
      gap = true;
    } else {
      emit(c);
      i++;
    }
  }
  return out.trim();
}

// ---------- Processors ----------

const separators = { newline: '\n', comma: ',', space: ' ', tab: '\t', semicolon: ';', pipe: '|', none: '' } as const;
const separatorKey = z.enum(['newline', 'comma', 'space', 'tab', 'semicolon', 'pipe', 'none', 'custom']);
const pickSeparator = (key: z.infer<typeof separatorKey>, custom: string) =>
  key === 'custom' ? custom.replace(/\\n/g, '\n').replace(/\\t/g, '\t') : separators[key];
const outputSeparator = z.enum(['newline', 'comma', 'semicolon']).optional().default('newline');
const joinOutput = (items: string[], sep: 'newline' | 'comma' | 'semicolon') => items.join(sep === 'comma' ? ', ' : sep === 'semicolon' ? '; ' : '\n');

function domainCounts(domains: string[]) {
  const counts = new Map<string, number>();
  domains.forEach((d) => counts.set(d, (counts.get(d) ?? 0) + 1));
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

// ---------- Lorem ipsum ----------

const LOREM_START = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit';
// Words from Cicero's "De finibus bonorum et malorum" (45 BC), the source of the classic placeholder text
const LOREM_WORDS = (
  'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis ' +
  'nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla ' +
  'pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum curabitur pretium tincidunt lacus ' +
  'nulla gravida orci a odio nullam varius turpis et commodo pharetra eros bibendum elit nec luctus magna felis sollicitudin mauris integer dignissim ' +
  'consequat lectus vitae porttitor suspendisse potenti mauris ornare viverra sapien quisque cursus metus aliquam vestibulum maximus nunc tristique ' +
  'senectus netus malesuada fames ac turpis egestas pellentesque habitant morbi accumsan ultrices eget mattis praesent semper feugiat nibh volutpat ' +
  'posuere cubilia curae donec ultricies fermentum augue blandit facilisis mi rutrum'
).split(' ');

export type LoremUnit = 'paragraphs' | 'sentences' | 'words' | 'list';

/** Placeholder text; `rand` returns a whole number below its argument (crypto-random by default) */
export function lorem(opts: { count: number; unit: LoremUnit; startWithLorem: boolean }, rand: (n: number) => number = randomInt): string[] {
  const range = (min: number, max: number) => min + rand(max - min + 1);
  const word = () => LOREM_WORDS[rand(LOREM_WORDS.length)];
  const words = (n: number) => Array.from({ length: n }, word);
  const sentence = () => {
    const w = words(range(6, 16));
    // An occasional comma reads more naturally
    if (w.length > 8) w[range(3, w.length - 4)] += ',';
    const s = w.join(' ');
    return `${s[0].toUpperCase()}${s.slice(1)}.`;
  };
  const paragraph = () => Array.from({ length: range(4, 8) }, sentence).join(' ');

  let out: string[];
  if (opts.unit === 'words') out = [words(opts.count).join(' ')];
  else if (opts.unit === 'sentences') out = [Array.from({ length: opts.count }, sentence).join(' ')];
  else if (opts.unit === 'list') out = Array.from({ length: opts.count }, () => {
    const s = words(range(3, 8)).join(' ');
    return `${s[0].toUpperCase()}${s.slice(1)}`;
  });
  else out = Array.from({ length: opts.count }, paragraph);

  if (opts.startWithLorem && out.length) {
    if (opts.unit === 'words') {
      const all = out[0].split(' ');
      const start = LOREM_START.toLowerCase().replace(',', '').split(' ');
      out[0] = [...start, ...all].slice(0, Math.max(opts.count, 1)).join(' ').replace(/^l/, 'L');
    } else if (opts.unit === 'list') {
      out[0] = 'Lorem ipsum dolor sit amet';
    } else {
      // Replace the first sentence with the famous opening
      out[0] = out[0].replace(/^[^.]*\./, `${LOREM_START}.`);
    }
  }
  return out;
}

// ---------- Subtitles (SRT / WebVTT) ----------

export interface Cue {
  start: number;
  end: number;
  text: string;
  id?: string;
}

const TIME = /(?:(\d{1,2}):)?(\d{1,2}):(\d{2})[.,](\d{1,3})/;

function parseTime(s: string): number {
  const m = s.trim().match(TIME);
  if (!m) throw new ToolError(`"${s.trim()}" is not a subtitle timestamp (expected 00:01:02,500)`, 'INVALID_SUBTITLES');
  return (Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3])) * 1000 + Number(m[4].padEnd(3, '0'));
}

export function formatSubtitleTime(ms: number, sep: ',' | '.'): string {
  const t = Math.max(0, Math.round(ms));
  const pad = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${pad(Math.floor(t / 3600000))}:${pad(Math.floor((t % 3600000) / 60000))}:${pad(Math.floor((t % 60000) / 1000))}${sep}${pad(t % 1000, 3)}`;
}

/** Reads SRT or WebVTT cues; VTT headers, NOTE and STYLE blocks are skipped */
export function parseSubtitles(input: string): Cue[] {
  const blocks = input.replace(/^﻿/, '').replace(/\r\n?/g, '\n').trim().split(/\n{2,}/);
  const cues: Cue[] = [];
  for (const block of blocks) {
    const lines = block.split('\n');
    if (/^WEBVTT/.test(lines[0]) || /^(NOTE|STYLE|REGION)\b/.test(lines[0])) continue;
    const timeLine = lines.findIndex((l) => l.includes('-->'));
    if (timeLine < 0) continue;
    const [a, b] = lines[timeLine].split('-->');
    const id = timeLine > 0 ? lines[timeLine - 1].trim() : undefined;
    cues.push({ start: parseTime(a), end: parseTime(b.trim().split(/\s+/)[0]), text: lines.slice(timeLine + 1).join('\n'), id });
  }
  if (!cues.length) throw new ToolError('No subtitles found - each cue needs a line like 00:00:01,000 --> 00:00:04,000', 'INVALID_SUBTITLES');
  return cues;
}

// ---------- Sorting, random words and hashtags ----------

export type SortOrder = 'az' | 'za' | 'natural' | 'numeric' | 'numeric-desc' | 'length' | 'length-desc' | 'random' | 'reverse';

/** Sorts lines; with a column number, by that column of a delimited line */
export function sortLines(input: string[], o: { order: SortOrder; caseSensitive: boolean; column: number; delimiter: string; ignoreArticles: boolean }): string[] {
  const key = (line: string) => {
    let k = o.column > 0 ? (line.split(o.delimiter)[o.column - 1] ?? '').trim() : line;
    if (o.ignoreArticles) k = k.replace(/^(the|a|an)\s+/i, '');
    return o.caseSensitive ? k : k.toLowerCase();
  };
  const num = (line: string) => {
    const m = key(line).replace(/,/g, '').match(/-?\d+(\.\d+)?/);
    return m ? Number(m[0]) : Number.POSITIVE_INFINITY;
  };
  const lines = [...input];
  switch (o.order) {
    case 'reverse':
      return lines.reverse();
    case 'random':
      return shuffle(lines);
    case 'length':
    case 'length-desc':
      return lines.sort((a, b) => (o.order === 'length' ? 1 : -1) * (key(a).length - key(b).length) || key(a).localeCompare(key(b)));
    case 'numeric':
    case 'numeric-desc':
      return lines.sort((a, b) => {
        const d = num(a) - num(b);
        // Lines without numbers go last either way
        if (!Number.isFinite(d)) return Number.isFinite(num(a)) ? -1 : Number.isFinite(num(b)) ? 1 : 0;
        return o.order === 'numeric' ? d : -d;
      });
    case 'natural':
      return lines.sort((a, b) => key(a).localeCompare(key(b), undefined, { numeric: true, sensitivity: o.caseSensitive ? 'variant' : 'base' }));
    default: {
      // Plain character order (like most code editors), so "10" comes before "9"
      const cmp = (a: string, b: string) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);
      return lines.sort((a, b) => (o.order === 'za' ? -cmp(a, b) : cmp(a, b)));
    }
  }
}

const STOPWORDS = new Set(
  'a an the and or but if of at by for with about against between into through during before after above below to from up down in out on off over under again further then once here there when where why how all any both each few more most other some such no nor not only own same so than too very can will just should now is are was were be been being have has had do does did i me my we our you your he him his she her it its they them their this that these those am'.split(' ')
);

/** Hashtag from a word or phrase, keeping letters and digits in any script */
export function toHashtag(phrase: string, style: 'pascal' | 'camel' | 'lower'): string {
  const words = phrase
    .normalize('NFC')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  if (!words.length) return '';
  const cap = (w: string) => w[0].toLocaleUpperCase() + w.slice(1).toLocaleLowerCase();
  const body = style === 'lower' ? words.join('').toLocaleLowerCase() : words.map((w, i) => (style === 'camel' && i === 0 ? w.toLocaleLowerCase() : cap(w))).join('');
  // A hashtag cannot be only digits
  return /^\d+$/.test(body) ? '' : `#${body}`;
}

export const processors: ProcessorMap = {
  'text-cleaner': defineProcessor(
    z.object({
      text: text(),
      trimLines: bool(true),
      collapseSpaces: bool(true),
      removeEmptyLines: bool(true),
      removeInvisible: bool(true),
      straightQuotes: bool(false),
      normalizeDashes: bool(false),
      removeEmoji: bool(false),
      tabsToSpaces: bool(false),
    }),
    (o) => {
      let s = o.text;
      let invisible = 0;
      if (o.removeInvisible) {
        s = s.replace(/[​-‍⁠﻿­]/g, () => (invisible++, ''));
        // Non-breaking and other unusual spaces become normal spaces
        s = s.replace(/[^\S\r\n\t ]/g, () => (invisible++, ' '));
      }
      if (o.straightQuotes) s = s.replace(/[‘’‚‛′]/g, "'").replace(/[“”„‟″]/g, '"');
      if (o.normalizeDashes) s = s.replace(/[‐‑‒–—―]/g, '-').replace(/…/g, '...');
      if (o.removeEmoji) s = s.replace(/\p{Extended_Pictographic}(️|‍\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*/gu, '');
      if (o.tabsToSpaces) s = s.replace(/\t/g, '    ');
      if (o.collapseSpaces) s = s.replace(/[ \t]{2,}/g, (m) => (m.includes('\t') && !o.tabsToSpaces && !/ /.test(m) ? m : ' '));
      let ls = lines(s);
      const before = ls.length;
      if (o.trimLines) ls = ls.map((l) => l.trim());
      if (o.removeEmptyLines) ls = ls.filter((l) => l.trim() !== '');
      const result = ls.join('\n');
      return {
        result,
        stats: {
          'Characters before': o.text.length,
          'Characters after': result.length,
          ...(o.removeInvisible ? { 'Invisible characters fixed': invisible } : {}),
          ...(o.removeEmptyLines ? { 'Empty lines removed': before - ls.length } : {}),
        },
      };
    }
  ),

  'email-extractor': defineProcessor(
    z.object({
      text: text(),
      unique: bool(true),
      sort: bool(false),
      lowercase: bool(false),
      findObfuscated: bool(false),
      domainFilter: z.string().max(1000).optional().default(''),
      outputSeparator,
    }),
    (o) => {
      let source = o.text;
      if (o.findObfuscated) {
        // "jane [at] example [dot] com", "jane(at)example(dot)com", "jane {at} example . com"
        source = source
          .replace(/\s*[[({<]\s*at\s*[\])}>]\s*/gi, '@')
          .replace(/\s*[[({<]\s*dot\s*[\])}>]\s*/gi, '.');
      }
      let found = (source.match(EMAIL_FIND_RE) ?? []).map((e) => e.replace(/\.+$/, ''));
      if (o.lowercase) found = found.map((e) => e.toLowerCase());
      const filter = list(o.domainFilter).map((d) => d.replace(/^@/, ''));
      if (filter.length) found = found.filter((e) => filter.some((d) => e.toLowerCase().endsWith('@' + d) || e.toLowerCase().endsWith('.' + d)));
      if (o.unique) {
        // Case-insensitive; keeps the first spelling seen
        const seen = new Map<string, string>();
        for (const e of found) if (!seen.has(e.toLowerCase())) seen.set(e.toLowerCase(), e);
        found = [...seen.values()];
      }
      if (o.sort) found.sort(naturalCompare);
      const domains = domainCounts(found.map((e) => e.split('@')[1].toLowerCase()));
      return {
        result: joinOutput(found, o.outputSeparator),
        stats: { 'Emails found': found.length, 'Unique domains': domains.length, ...(domains.length ? { 'Top domain': `${domains[0][0]} (${domains[0][1]})` } : {}) },
        ...(domains.length > 1 ? { table: table(['Domain', 'Emails'], domains) } : {}),
      };
    }
  ),

  'url-extractor': defineProcessor(
    z.object({
      text: text(),
      unique: bool(true),
      sort: bool(false),
      output: z.enum(['urls', 'domains']).optional().default('urls'),
      removeTracking: bool(false),
      domainFilter: z.string().max(1000).optional().default(''),
    }),
    (o) => {
      let found = (o.text.match(/\b(?:https?:\/\/|www\.)[^\s<>"'`]+/gi) ?? []).map((u) =>
        // Drop trailing punctuation that usually ends a sentence, and unbalanced closing brackets
        u.replace(/[.,;:!?]+$/, '').replace(/\)+$/, (m) => (u.includes('(') ? m : ''))
      );
      // HTML pasted with &amp; in links
      found = found.map((u) => u.replace(/&amp;/g, '&'));
      const hostOf = (u: string) => {
        try {
          return new URL(/^www\./i.test(u) ? `https://${u}` : u).hostname.toLowerCase();
        } catch {
          return '';
        }
      };
      const filter = list(o.domainFilter);
      if (filter.length) found = found.filter((u) => filter.some((d) => hostOf(u) === d || hostOf(u).endsWith('.' + d)));
      if (o.removeTracking) found = found.map((u) => (/^www\./i.test(u) ? u : stripTracking(u).url));
      const domains = domainCounts(found.map(hostOf).filter(Boolean));
      let out = o.output === 'domains' ? found.map(hostOf).filter(Boolean) : found;
      if (o.unique) out = Array.from(new Set(out));
      if (o.sort) out.sort(naturalCompare);
      return {
        result: out.join('\n'),
        stats: { 'URLs found': o.output === 'domains' ? found.length : out.length, 'Unique domains': domains.length },
        ...(o.output === 'urls' && domains.length > 1 ? { table: table(['Domain', 'Links'], domains) } : {}),
      };
    }
  ),

  'word-count': defineProcessor(z.object({ text: optionalText() }), ({ text: s }) => {
    const wordList = words(s);
    const sentences = s.split(/[.!?]+(?:\s|$)/).filter((x) => x.trim()).length;
    const paragraphs = s.split(/\n\s*\n/).filter((x) => x.trim()).length;
    const minutes = (wpm: number) => {
      const m = wordList.length / wpm;
      return m < 1 ? `${Math.max(1, Math.round(m * 60))} sec` : `${Math.round(m * 10) / 10} min`;
    };
    const chars = graphemes(s).length;
    const longest = wordList.reduce((a, w) => (graphemes(w).length > graphemes(a).length ? w : a), '');
    const flesch = fleschReadingEase(wordList, sentences);
    const stats = {
      Words: wordList.length,
      Characters: chars,
      'Characters (no spaces)': graphemes(s.replace(/\s/g, '')).length,
      Sentences: sentences,
      Paragraphs: paragraphs,
      Lines: s ? lines(s).length : 0,
      'Unique words': new Set(wordList.map((w) => w.toLowerCase())).size,
      'Reading time': wordList.length ? minutes(238) : '0 sec',
      'Speaking time': wordList.length ? minutes(150) : '0 sec',
      ...(wordList.length
        ? {
            'Average word length': `${(wordList.reduce((n, w) => n + graphemes(w).length, 0) / wordList.length).toFixed(1)} letters`,
            'Words per sentence': sentences ? (wordList.length / sentences).toFixed(1) : '—',
            'Longest word': longest,
          }
        : {}),
      ...(flesch !== null && wordList.length >= 20 ? { 'Readability (Flesch)': `${flesch} - ${readingLevel(flesch)}` } : {}),
    };
    return {
      result: Object.entries(stats).map(([k, v]) => `${k}: ${v}`).join('\n'),
      stats,
      table: table(
        ['Platform', 'Limit', 'Fits?'],
        PLATFORM_LIMITS.map(([name, limit]) => [name, `${limit.toLocaleString('en-US')} chars`, chars <= limit ? `✓ ${(limit - chars).toLocaleString('en-US')} left` : `✗ ${(chars - limit).toLocaleString('en-US')} too many`])
      ),
    };
  }),

  'text-separator': defineProcessor(
    z.object({
      text: text(),
      splitBy: separatorKey.optional().default('newline'),
      splitCustom: z.string().optional().default(''),
      joinWith: separatorKey.optional().default('comma'),
      joinCustom: z.string().optional().default(''),
      trimItems: bool(true),
      removeEmpty: bool(true),
      unique: bool(false),
      sortItems: z.enum(['none', 'asc', 'desc']).optional().default('none'),
      wrap: z.enum(['none', 'single', 'double', 'backtick']).optional().default('none'),
      prefix: z.string().max(200).optional().default(''),
      suffix: z.string().max(200).optional().default(''),
    }),
    (o) => {
      const splitter = pickSeparator(o.splitBy, o.splitCustom);
      let items = splitter === '' ? graphemes(o.text) : o.splitBy === 'space' ? o.text.split(/\s+/) : o.text.split(o.splitBy === 'newline' ? /\r?\n/ : splitter);
      if (o.trimItems) items = items.map((i) => i.trim());
      if (o.removeEmpty) items = items.filter((i) => i !== '');
      const total = items.length;
      if (o.unique) items = Array.from(new Set(items));
      if (o.sortItems !== 'none') items.sort((a, b) => (o.sortItems === 'asc' ? naturalCompare(a, b) : naturalCompare(b, a)));
      const quote = { none: '', single: "'", double: '"', backtick: '`' }[o.wrap];
      // Quotes inside an item are doubled, as SQL and CSV expect
      items = items.map((i) => o.prefix + (quote ? quote + i.split(quote).join(quote + quote) + quote : i) + o.suffix);
      return { result: items.join(pickSeparator(o.joinWith, o.joinCustom)), stats: { Items: items.length, ...(o.unique ? { 'Duplicates removed': total - items.length } : {}) } };
    }
  ),

  'text-to-slug': defineProcessor(
    z.object({
      text: text(),
      separator: z.enum(['-', '_', '.']).optional().default('-'),
      maxLength: z.coerce.number().int().min(0).max(500).optional().default(0),
      removeStopWords: bool(false),
      keepCase: bool(false),
    }),
    (o) => {
      const input = lines(o.text).filter((l) => l.trim());
      const slugs = input.map((l) => slugify(l, o.separator, { maxLength: o.maxLength, removeStopWords: o.removeStopWords, keepCase: o.keepCase }));
      return {
        result: slugs.join('\n'),
        ...(input.length > 1 ? { table: table(['Title', 'Slug', 'Length'], input.map((l, i) => [l.trim(), slugs[i], slugs[i].length])) } : { stats: { Length: `${slugs[0]?.length ?? 0} characters` } }),
      };
    }
  ),

  'duplicate-lines-remover': defineProcessor(
    z.object({
      text: text(),
      ignoreCase: bool(false),
      trim: bool(true),
      removeEmpty: bool(true),
      mode: z.enum(['keep-first', 'unique-only', 'duplicates-only']).optional().default('keep-first'),
      sort: z.enum(['none', 'asc', 'desc']).optional().default('none'),
    }),
    (o) => {
      const input = lines(o.text);
      const counts = new Map<string, { line: string; count: number }>();
      const keyed = input
        .map((line) => (o.trim ? line.trim() : line))
        .filter((v) => !(o.removeEmpty && v === ''))
        .map((v) => {
          const key = o.ignoreCase ? v.toLowerCase() : v;
          const entry = counts.get(key) ?? { line: v, count: 0 };
          entry.count++;
          counts.set(key, entry);
          return key;
        });
      let out: string[];
      if (o.mode === 'unique-only') out = [...counts.values()].filter((e) => e.count === 1).map((e) => e.line);
      else if (o.mode === 'duplicates-only') out = [...counts.values()].filter((e) => e.count > 1).map((e) => e.line);
      else out = [...new Set(keyed)].map((k) => counts.get(k)!.line);
      if (o.sort !== 'none') out.sort((a, b) => (o.sort === 'asc' ? naturalCompare(a, b) : naturalCompare(b, a)));
      const repeated = [...counts.values()].filter((e) => e.count > 1).sort((a, b) => b.count - a.count);
      return {
        result: out.join('\n'),
        stats: { 'Lines before': input.length, 'Lines after': out.length, Removed: input.length - out.length, 'Repeated lines': repeated.length },
        ...(repeated.length ? { table: table(['Repeated line', 'Times'], repeated.slice(0, 500).map((e) => [e.line, e.count])) } : {}),
      };
    }
  ),

  'line-break-remover': defineProcessor(
    z.object({
      text: text(),
      keepParagraphs: bool(false),
      replaceWith: z.enum(['space', 'none', 'custom']).optional().default('space'),
      customReplacement: z.string().max(100).optional().default(''),
      fixHyphenation: bool(true),
    }),
    (o) => {
      const joiner = o.replaceWith === 'space' ? ' ' : o.replaceWith === 'custom' ? o.customReplacement : '';
      const breaks = (o.text.match(/\r?\n/g) ?? []).length;
      const join = (s: string) => {
        let t = s;
        // "exam-\nple" from PDFs becomes "example" (only when the next line continues in lowercase)
        if (o.fixHyphenation) t = t.replace(/(\p{L})-\r?\n\s*(\p{Ll})/gu, '$1$2');
        return t.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).join(joiner);
      };
      const result = o.keepParagraphs ? o.text.split(/\r?\n\s*\r?\n/).map(join).filter(Boolean).join('\n\n') : join(o.text);
      return { result, stats: { 'Line breaks removed': breaks - (result.match(/\n/g) ?? []).length } };
    }
  ),

  'text-replacer': defineProcessor(
    z.object({
      text: text(),
      mode: z.enum(['single', 'batch']).optional().default('single'),
      find: z.string().optional().default(''),
      replace: z.string().optional().default(''),
      rules: z.string().max(100_000).optional().default(''),
      useRegex: bool(false),
      caseSensitive: bool(false),
      wholeWord: bool(false),
    }),
    (o) => {
      const pairs: [string, string][] =
        o.mode === 'batch'
          ? lines(o.rules)
              .filter((l) => l.trim() && !l.trim().startsWith('#'))
              .map((l, i) => {
                const idx = l.indexOf('=>');
                if (idx < 1) throw new ToolError(`Rule ${i + 1}: write "find => replace"`, 'INVALID_RULE');
                return [l.slice(0, idx).trim(), l.slice(idx + 2).trim()];
              })
          : [[o.find, o.replace]];
      if (!pairs.length || pairs.some(([f]) => !f)) throw new ToolError(o.mode === 'batch' ? 'Add at least one rule, e.g. colour => color' : 'Enter the text to find', 'MISSING_FIND');
      let result = o.text;
      let total = 0;
      const perRule: (string | number)[][] = [];
      for (const [find, replacement] of pairs) {
        let pattern = o.useRegex ? find : escapeRegExp(find);
        if (o.wholeWord) pattern = `\\b(?:${pattern})\\b`;
        let re: RegExp;
        try {
          // "m" lets ^ and $ match at every line in regex mode
          re = new RegExp(pattern, `g${o.caseSensitive ? '' : 'i'}u${o.useRegex ? 'm' : ''}`);
        } catch (e) {
          throw new ToolError(`Invalid regular expression "${find}": ${(e as Error).message}`, 'INVALID_REGEX');
        }
        let count = 0;
        // Regex mode allows $1-style group references; plain mode inserts the replacement literally
        result = result.replace(re, (...args) => {
          count++;
          if (!o.useRegex) return replacement;
          const groups = args.slice(1).filter((a) => typeof a === 'string' || a === undefined).slice(0, -1);
          return replacement.replace(/\$(\d+|&)/g, (m, g) => (g === '&' ? args[0] : groups[Number(g) - 1] ?? m));
        });
        total += count;
        perRule.push([find, replacement || '(nothing)', count]);
        if (result.length > MAX_OUTPUT) throw new ToolError('The result would be larger than 5 MB', 'OUTPUT_TOO_LARGE');
      }
      const before = lines(o.text), after = lines(result);
      const changed = before.length === after.length ? before.filter((l, i) => l !== after[i]).length : undefined;
      return {
        result,
        stats: { Replacements: total, ...(changed !== undefined ? { 'Lines changed': changed } : {}) },
        ...(o.mode === 'batch' ? { table: table(['Find', 'Replace with', 'Replacements'], perRule) } : {}),
      };
    }
  ),

  'text-reverser': defineProcessor(
    z.object({ text: text(), mode: z.enum(['characters', 'words', 'lines', 'each-word', 'sentences']).optional().default('characters') }),
    ({ text: s, mode }) => {
      switch (mode) {
        case 'characters':
          return { result: graphemes(s).reverse().join('') };
        case 'words':
          return { result: lines(s).map((l) => l.split(/(\s+)/).reverse().join('')).join('\n') };
        case 'lines':
          return { result: lines(s).reverse().join('\n') };
        case 'sentences':
          return { result: (s.match(/[^.!?]+[.!?]*\s*/g) ?? [s]).map((x) => x.trim()).filter(Boolean).reverse().join(' ') };
        default:
          return { result: s.replace(/[\p{L}\p{N}]+/gu, (w) => graphemes(w).reverse().join('')) };
      }
    }
  ),

  'word-density-counter': defineProcessor(
    z.object({
      text: text(),
      phraseLength: z.coerce.number().int().min(1).max(3).optional().default(1),
      excludeStopWords: bool(true),
      ignoreNumbers: bool(true),
      customStopWords: z.string().max(5000).optional().default(''),
      minLength: num(2),
      limit: num(50),
    }),
    (o) => {
      const all = words(o.text).map((w) => w.toLowerCase());
      const custom = new Set(list(o.customStopWords));
      const counts = new Map<string, number>();
      for (let i = 0; i + o.phraseLength <= all.length; i++) {
        const phrase = all.slice(i, i + o.phraseLength);
        if (o.excludeStopWords && phrase.some((w) => STOP_WORDS.has(w))) continue;
        if (phrase.some((w) => custom.has(w))) continue;
        if (o.ignoreNumbers && phrase.some((w) => /^\d+$/.test(w))) continue;
        if (phrase.some((w) => w.length < o.minLength)) continue;
        const key = phrase.join(' ');
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      const total = Math.max(1, all.length - o.phraseLength + 1);
      // Above ~3% a single keyword starts to read as stuffing
      const high = o.phraseLength === 1 ? 3 : 2;
      const rows = [...counts.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, Math.max(1, Math.min(500, o.limit)))
        .map(([phrase, count]) => {
          const density = (count / total) * 100;
          return [phrase, count, `${density.toFixed(2)}%`, density > high && count > 2 ? '⚠ Very frequent' : '✓'];
        });
      return {
        result: rows.map((r) => r.slice(0, 3).join('\t')).join('\n'),
        table: table(['Keyword', 'Count', 'Density', 'Note'], rows),
        stats: {
          'Total words': all.length,
          'Unique keywords': counts.size,
          ...(rows.length ? { 'Top keyword': `${rows[0][0]} (${rows[0][2]})` } : {}),
        },
      };
    }
  ),

  'palindrome-checker': defineProcessor(
    z.object({ text: text(), ignoreCase: bool(true), ignoreNonAlphanumeric: bool(true), perLine: bool(false) }),
    (o) => {
      const normalise = (s: string) => {
        let n = s.normalize('NFC');
        if (o.ignoreCase) n = n.toLowerCase();
        if (o.ignoreNonAlphanumeric) n = n.replace(/[^\p{L}\p{N}]/gu, '');
        return n;
      };
      const check = (s: string) => {
        const chars = graphemes(normalise(s));
        return chars.length > 0 && chars.join('') === [...chars].reverse().join('');
      };
      if (o.perLine) {
        const rows = lines(o.text).map((l) => l.trim()).filter(Boolean).map((l) => [l, check(l) ? '✓ Palindrome' : '✗ No']);
        const yes = rows.filter((r) => r[1].startsWith('✓')).length;
        return { result: rows.map((r) => `${r[1].startsWith('✓') ? 'Yes' : 'No'}\t${r[0]}`).join('\n'), stats: { Checked: rows.length, Palindromes: yes }, table: table(['Text', 'Result'], rows) };
      }
      const normalized = normalise(o.text);
      const isPalindrome = check(o.text);
      const chars = graphemes(normalized);
      // The expand-around-centre search is O(n²); skip it for very long text
      const inner = !isPalindrome && chars.length <= 5000 ? longestPalindrome(chars) : '';
      return {
        result: isPalindrome ? `Yes - "${o.text.trim()}" is a palindrome.` : `No - "${o.text.trim()}" is not a palindrome.`,
        isPalindrome,
        stats: {
          'Compared text': normalized || '(empty)',
          Palindrome: isPalindrome ? '✓ Yes' : '✗ No',
          ...(inner.length > 2 ? { 'Longest palindrome inside': inner } : {}),
        },
      };
    }
  ),

  'case-converter': defineProcessor(
    z.object({
      text: text(),
      case: z.enum(['all', ...CASES.map(([k]) => k)] as [string, ...string[]]).optional().default('upper'),
    }),
    (o) => {
      if (o.case === 'all') {
        const rows = CASES.map(([k, label]) => [label, convertCase(o.text, k)]);
        return { result: rows.map(([l, v]) => `${l}: ${v}`).join('\n'), table: table(['Style', 'Result'], rows) };
      }
      return { result: convertCase(o.text, o.case) };
    }
  ),

  'shuffle-text-lines': defineProcessor(
    z.object({
      text: text(),
      removeEmpty: bool(true),
      unit: z.enum(['lines', 'words']).optional().default('lines'),
      pick: z.coerce.number().int().min(0).max(100_000).optional().default(0),
      numbered: bool(false),
    }),
    (o) => {
      let items = o.unit === 'words' ? o.text.split(/\s+/) : lines(o.text);
      if (o.removeEmpty || o.unit === 'words') items = items.filter((l) => l.trim() !== '');
      if (!items.length) throw new ToolError('Enter some lines to shuffle', 'MISSING_INPUT');
      let out = shuffle(items);
      if (o.pick) out = out.slice(0, o.pick);
      const result = o.numbered ? out.map((x, i) => `${i + 1}. ${x}`) : out;
      return {
        result: result.join(o.unit === 'words' && !o.numbered ? ' ' : '\n'),
        stats: { Items: items.length, ...(o.pick ? { Picked: out.length } : {}) },
      };
    }
  ),

  'text-repeater': defineProcessor(
    z.object({
      text: text(),
      count: z.coerce.number().int().min(1, 'Repeat at least once').max(100000).optional().default(10),
      separator: separatorKey.optional().default('newline'),
      customSeparator: z.string().optional().default(''),
      startAt: z.coerce.number().int().min(-1_000_000).max(1_000_000).optional().default(1),
    }),
    (o) => {
      const sep = pickSeparator(o.separator, o.customSeparator);
      if ((o.text.length + sep.length + 7) * o.count > MAX_OUTPUT) {
        throw new ToolError('The result would be larger than 5 MB - lower the repeat count', 'OUTPUT_TOO_LARGE');
      }
      // {n} in the text becomes a running number
      const numbered = o.text.includes('{n}');
      const items = numbered ? Array.from({ length: o.count }, (_, i) => o.text.split('{n}').join(String(o.startAt + i))) : Array(o.count).fill(o.text);
      const result = items.join(sep);
      return { result, stats: { Repeats: o.count, Characters: result.length.toLocaleString('en-US'), Size: `${(new TextEncoder().encode(result).length / 1024).toFixed(1)} KB` } };
    }
  ),

  'email-validator': defineProcessor(z.object({ text: text('Enter one or more email addresses') }), ({ text: s }) => {
    // One per line, or separated by commas / semicolons as pasted from an email client
    const entries = s
      .split(/[\r\n,;]+/)
      .map((l) => l.trim().replace(/^.*<([^>]+)>$/, '$1').replace(/^mailto:/i, ''))
      .filter(Boolean);
    const seen = new Set<string>();
    const rows = entries.map((email) => {
      const problem = validateEmail(email);
      const notes: string[] = [];
      const key = email.toLowerCase();
      if (seen.has(key)) notes.push('Duplicate');
      seen.add(key);
      if (!problem) {
        const [localPart, domain] = [email.slice(0, email.lastIndexOf('@')), email.slice(email.lastIndexOf('@') + 1).toLowerCase()];
        const suggestion = suggestDomain(domain);
        if (suggestion) notes.push(`Did you mean ${localPart}@${suggestion}?`);
        if (DISPOSABLE_DOMAINS.has(domain)) notes.push('Disposable (temporary) inbox');
        if (ROLE_ACCOUNTS.has(localPart.toLowerCase())) notes.push('Role address (shared inbox)');
      }
      const result = problem ? '✗ Invalid' : notes.some((n) => !n.startsWith('Duplicate')) ? '⚠ Check' : '✓ Valid';
      return [email, result, [problem, ...notes].filter(Boolean).join('; ') || '—'];
    });
    const count = (prefix: string) => rows.filter((r) => String(r[1]).startsWith(prefix)).length;
    return {
      result: rows.map((r) => `${r[0]}\t${r[1].slice(2)}${r[2] !== '—' ? ` (${r[2]})` : ''}`).join('\n'),
      table: table(['Email', 'Result', 'Notes'], rows),
      stats: { Valid: count('✓'), 'Worth checking': count('⚠'), Invalid: count('✗') },
    };
  }),

  'random-number-generator': defineProcessor(
    z.object({
      min: num(1),
      max: num(100),
      count: z.coerce.number().int().min(1).max(10000).optional().default(1),
      decimals: z.coerce.number().int().min(0).max(10).optional().default(0),
      unique: bool(false),
      sort: bool(false),
      exclude: z.string().max(10_000).optional().default(''),
      separator: z.enum(['newline', 'comma', 'space']).optional().default('newline'),
    }),
    (o) => {
      if (o.min > o.max) throw new ToolError('Minimum must not be greater than maximum', 'INVALID_RANGE');
      const scale = 10 ** o.decimals;
      const lo = Math.ceil(o.min * scale);
      const hi = Math.floor(o.max * scale);
      const span = hi - lo + 1;
      if (span < 1) throw new ToolError('No numbers exist in that range at this precision', 'INVALID_RANGE');
      if (span > 2 ** 32) throw new ToolError('Range is too large', 'INVALID_RANGE');
      const excluded = new Set(
        o.exclude
          .split(/[\s,;]+/)
          .filter(Boolean)
          .map((x) => {
            const n = Number(x);
            if (!Number.isFinite(n)) throw new ToolError(`"${x}" in the excluded list is not a number`, 'INVALID_EXCLUDE');
            return Math.round(n * scale);
          })
          .filter((v) => v >= lo && v <= hi)
      );
      const available = span - excluded.size;
      if (available < 1) throw new ToolError('Every number in the range is excluded', 'INVALID_RANGE');
      if (o.unique && o.count > available) {
        throw new ToolError(`Only ${available} unique values exist in that range`, 'INVALID_RANGE');
      }
      const picked = new Set<number>();
      const out: number[] = [];
      while (out.length < o.count) {
        const v = lo + randomInt(span);
        if (excluded.has(v)) continue;
        if (o.unique) {
          if (picked.has(v)) continue;
          picked.add(v);
        }
        out.push(v);
      }
      if (o.sort) out.sort((a, b) => a - b);
      const values = out.map((v) => v / scale);
      const fmt = (n: number) => n.toFixed(o.decimals);
      const sum = values.reduce((a, b) => a + b, 0);
      return {
        result: values.map(fmt).join({ newline: '\n', comma: ', ', space: ' ' }[o.separator]),
        ...(values.length > 1
          ? { stats: { Count: values.length, Sum: fmt(sum), Average: (sum / values.length).toFixed(Math.max(2, o.decimals)), Lowest: fmt(Math.min(...values)), Highest: fmt(Math.max(...values)) } }
          : {}),
      };
    }
  ),

  'lorem-ipsum-generator': defineProcessor(
    z.object({
      count: z.coerce.number().int().min(1, 'Enter at least 1').max(1000, 'At most 1,000 at a time').optional().default(3),
      unit: z.enum(['paragraphs', 'sentences', 'words', 'list']).optional().default('paragraphs'),
      format: z.enum(['plain', 'html', 'markdown']).optional().default('plain'),
      startWithLorem: bool(true),
    }),
    (o) => {
      if (o.unit === 'paragraphs' && o.count > 200) throw new ToolError('At most 200 paragraphs at a time', 'INVALID_INPUT');
      const blocks = lorem(o);
      const isList = o.unit === 'list';
      let result: string;
      if (o.format === 'html') {
        result = isList ? `<ul>\n${blocks.map((b) => `  <li>${b}</li>`).join('\n')}\n</ul>` : blocks.map((b) => `<p>${b}</p>`).join('\n\n');
      } else if (o.format === 'markdown') {
        result = isList ? blocks.map((b) => `- ${b}`).join('\n') : blocks.join('\n\n');
      } else {
        result = isList ? blocks.map((b) => `• ${b}`).join('\n') : blocks.join('\n\n');
      }
      const plain = blocks.join(' ');
      const words = plain.split(/\s+/).filter(Boolean).length;
      return {
        result,
        extension: o.format === 'html' ? 'html' : o.format === 'markdown' ? 'md' : 'txt',
        stats: {
          [isList ? 'Items' : 'Paragraphs']: isList ? blocks.length : o.unit === 'paragraphs' ? blocks.length : 1,
          ...(isList ? {} : { Sentences: (plain.match(/\./g) ?? []).length }),
          Words: words.toLocaleString('en-US'),
          Characters: result.length.toLocaleString('en-US'),
        },
      };
    }
  ),

  'srt-to-vtt': defineProcessor(
    z.object({ text: text('Paste SRT subtitles'), shift: num(0), keepNumbers: bool(false) }),
    (o) => {
      const cues = parseSubtitles(o.text);
      const body = cues.map((c, i) => `${o.keepNumbers ? `${c.id ?? i + 1}\n` : ''}${formatSubtitleTime(c.start + o.shift, '.')} --> ${formatSubtitleTime(c.end + o.shift, '.')}\n${c.text}`);
      return {
        result: `WEBVTT\n\n${body.join('\n\n')}\n`,
        fileName: 'subtitles.vtt',
        stats: { Cues: cues.length, Duration: formatSubtitleTime(cues.at(-1)!.end + o.shift, '.').slice(0, 8), ...(o.shift ? { 'Shifted by': `${o.shift > 0 ? '+' : ''}${o.shift} ms` } : {}) },
      };
    }
  ),
  'vtt-to-srt': defineProcessor(
    z.object({ text: text('Paste WebVTT subtitles'), shift: num(0), stripTags: bool(true) }),
    (o) => {
      const cues = parseSubtitles(o.text);
      // SRT players understand <b>, <i>, <u> and <font>; VTT voice and class tags are removed
      const clean = (t: string) => (o.stripTags ? t.replace(/<\/?(?:v|c|lang|ruby|rt)(?:[.\s][^>]*)?>/g, '').replace(/<\d{2}:[\d:.]+>/g, '') : t);
      const body = cues.map((c, i) => `${i + 1}\n${formatSubtitleTime(c.start + o.shift, ',')} --> ${formatSubtitleTime(c.end + o.shift, ',')}\n${clean(c.text)}`);
      return {
        result: `${body.join('\n\n')}\n`,
        fileName: 'subtitles.srt',
        stats: { Cues: cues.length, Duration: formatSubtitleTime(cues.at(-1)!.end + o.shift, ',').slice(0, 8), ...(o.shift ? { 'Shifted by': `${o.shift > 0 ? '+' : ''}${o.shift} ms` } : {}) },
      };
    }
  ),

  'text-sorter': defineProcessor(
    z.object({
      text: text('Enter lines to sort'),
      order: z.enum(['az', 'za', 'natural', 'numeric', 'numeric-desc', 'length', 'length-desc', 'random', 'reverse']).optional().default('natural'),
      caseSensitive: bool(false),
      ignoreArticles: bool(false),
      column: z.coerce.number().int().min(0).max(100).optional().default(0),
      delimiter: z.enum(['comma', 'tab', 'space', 'semicolon', 'pipe']).optional().default('comma'),
      unique: bool(false),
      removeEmpty: bool(true),
      trim: bool(true),
    }),
    (o) => {
      let items = lines(o.text);
      if (o.trim) items = items.map((l) => l.trim());
      if (o.removeEmpty) items = items.filter((l) => l !== '');
      const before = items.length;
      if (o.unique) {
        const seen = new Set<string>();
        items = items.filter((l) => {
          const k = o.caseSensitive ? l : l.toLowerCase();
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
      }
      const delimiter = { comma: ',', tab: '\t', space: ' ', semicolon: ';', pipe: '|' }[o.delimiter];
      const sorted = sortLines(items, { ...o, delimiter });
      return {
        result: sorted.join('\n'),
        stats: { Lines: sorted.length, ...(o.unique ? { 'Duplicates removed': before - sorted.length } : {}) },
      };
    }
  ),

  'random-word-generator': defineProcessor(
    z.object({
      count: z.coerce.number().int().min(1).max(500).optional().default(10),
      minLength: z.coerce.number().int().min(1).max(20).optional().default(3),
      maxLength: z.coerce.number().int().min(1).max(20).optional().default(9),
      startsWith: z.string().trim().max(10).optional().default(''),
      contains: z.string().trim().max(10).optional().default(''),
      unique: bool(true),
      capitalize: bool(false),
      separator: z.enum(['newline', 'comma', 'space']).optional().default('newline'),
    }),
    (o) => {
      const starts = o.startsWith.toLowerCase();
      const has = o.contains.toLowerCase();
      const pool = WORDS.filter((w) => w.length >= o.minLength && w.length <= o.maxLength && w.startsWith(starts) && w.includes(has));
      if (!pool.length) throw new ToolError('No words match those filters - try a wider length range or fewer letters', 'NO_MATCH');
      const n = o.unique ? Math.min(o.count, pool.length) : o.count;
      const picked = o.unique ? shuffle(pool).slice(0, n) : Array.from({ length: n }, () => pool[randomInt(pool.length)]);
      const words = o.capitalize ? picked.map((w) => w[0].toUpperCase() + w.slice(1)) : picked;
      return {
        result: words.join({ newline: '\n', comma: ', ', space: ' ' }[o.separator]),
        stats: { Words: words.length, 'Matching words available': pool.length.toLocaleString('en-US') },
        ...(o.unique && o.count > pool.length ? { note: `Only ${pool.length} different words match your filters, so you got all of them.` } : {}),
      };
    }
  ),

  'text-to-hashtags': defineProcessor(
    z.object({
      text: text('Enter words, phrases or a caption'),
      mode: z.enum(['words', 'lines']).optional().default('words'),
      style: z.enum(['pascal', 'camel', 'lower']).optional().default('pascal'),
      removeStopwords: bool(true),
      max: z.coerce.number().int().min(1).max(100).optional().default(30),
      separator: z.enum(['space', 'newline', 'comma']).optional().default('space'),
    }),
    (o) => {
      const sources =
        o.mode === 'lines'
          ? o.text.split(/[\r\n,;]+/).map((l) => l.replace(/^#/, '').trim())
          : o.text.split(/[^\p{L}\p{N}#]+/u).map((w) => w.replace(/^#+/, ''));
      const seen = new Set<string>();
      const tags: string[] = [];
      for (const src of sources) {
        if (!src || (o.mode === 'words' && o.removeStopwords && STOPWORDS.has(src.toLowerCase()))) continue;
        if (o.mode === 'words' && src.length < 2) continue;
        const tag = toHashtag(src, o.style);
        if (!tag || seen.has(tag.toLowerCase())) continue;
        seen.add(tag.toLowerCase());
        tags.push(tag);
      }
      if (!tags.length) throw new ToolError('No hashtags could be made - add some words with letters', 'NO_TAGS');
      const kept = tags.slice(0, o.max);
      const notes: string[] = [];
      if (tags.length > o.max) notes.push(`${tags.length - o.max} more were left out to stay within your limit of ${o.max}.`);
      if (kept.length > 30) notes.push('Instagram allows at most 30 hashtags per post.');
      return {
        result: kept.join({ space: ' ', newline: '\n', comma: ', ' }[o.separator]),
        stats: { Hashtags: kept.length, Characters: kept.join(' ').length },
        ...(notes.length ? { note: notes.join(' ') } : {}),
      };
    }
  ),

  'sql-beautifier': defineProcessor(
    z.object({
      text: text('Enter a SQL query'),
      mode: z.enum(['format', 'minify']).optional().default('format'),
      dialect: z
        .enum(['sql', 'mysql', 'postgresql', 'sqlite', 'mariadb', 'tsql', 'plsql', 'bigquery', 'snowflake'])
        .optional()
        .default('sql'),
      keywordCase: z.enum(['upper', 'lower', 'preserve']).optional().default('upper'),
      indent: z.coerce.number().int().min(1).max(8).optional().default(2),
      linesBetweenQueries: z.coerce.number().int().min(0).max(5).optional().default(1),
    }),
    async (o) => {
      const statements = o.text.split(/;\s*(?=\S)/).filter((s) => s.trim()).length;
      if (o.mode === 'minify') {
        const result = minifySql(o.text);
        return { result, stats: { Statements: statements, 'Original size': `${o.text.length} chars`, 'New size': `${result.length} chars` } };
      }
      const { format } = await import('sql-formatter');
      try {
        const result = format(o.text, { language: o.dialect, keywordCase: o.keywordCase, tabWidth: o.indent, linesBetweenQueries: o.linesBetweenQueries });
        return { result, stats: { Statements: statements, Lines: lines(result).length } };
      } catch (e) {
        const msg = (e as Error).message.split('\n')[0];
        const hint = o.dialect === 'sql' ? ' Choosing your database\'s dialect often fixes this.' : '';
        throw new ToolError(`Could not parse the SQL: ${msg}.${hint}`, 'SQL_PARSE_ERROR');
      }
    }
  ),

  'js-obfuscator': defineProcessor(
    z.object({
      text: text('Enter some JavaScript'),
      preset: z.enum(['low', 'medium', 'high']).optional().default('low'),
      renameGlobals: bool(false),
      selfDefending: bool(false),
      disableConsoleOutput: bool(false),
      domainLock: z.string().max(1000).optional().default(''),
    }),
    async (o) => {
      const { obfuscate } = await loadObfuscator();
      const presets = {
        low: { compact: true, stringArray: true, stringArrayThreshold: 0.75 },
        medium: { compact: true, controlFlowFlattening: true, controlFlowFlatteningThreshold: 0.5, stringArray: true, stringArrayEncoding: ['base64'], stringArrayThreshold: 0.75 },
        high: { compact: true, controlFlowFlattening: true, controlFlowFlatteningThreshold: 1, deadCodeInjection: true, deadCodeInjectionThreshold: 0.4, stringArray: true, stringArrayEncoding: ['rc4'], stringArrayThreshold: 1, splitStrings: true },
      };
      const domains = list(o.domainLock);
      try {
        const result = obfuscate(o.text, {
          ...presets[o.preset],
          renameGlobals: o.renameGlobals,
          selfDefending: o.selfDefending,
          disableConsoleOutput: o.disableConsoleOutput,
          ...(domains.length ? { domainLock: domains } : {}),
        }).getObfuscatedCode();
        return {
          result,
          stats: {
            'Original size': `${(o.text.length / 1024).toFixed(1)} KB`,
            'Obfuscated size': `${(result.length / 1024).toFixed(1)} KB`,
            Growth: `${(result.length / Math.max(1, o.text.length)).toFixed(1)}×`,
          },
        };
      } catch (e) {
        throw new ToolError(`Could not parse the JavaScript: ${(e as Error).message.split('\n')[0]}`, 'JS_PARSE_ERROR');
      }
    }
  ),
};

type Obfuscator = { obfuscate: (code: string, options: object) => { getObfuscatedCode(): string } };

async function loadObfuscator(): Promise<Obfuscator> {
  // The self-contained browser build avoids bundling Node-only dependencies
  const mod: any = await import('javascript-obfuscator/dist/index.browser.js');
  return mod.default ?? mod;
}

// Comma Separator is the Text Separator with a list-to-commas preset (see the catalog)
processors['comma-separator'] = processors['text-separator'];
