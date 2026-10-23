import { z } from 'zod';
import { defineProcessor, ProcessorMap, ToolError, text, bool, table, MAX_TEXT } from '../define';
import { hexToRgb, rgbToHex, rgbToHsl, NAMED_COLORS, nearestColorName, type RGB } from '@/lib/color';

/**
 * Code & data converters and formatters. Libraries are imported lazily so each
 * tool page only downloads what it uses.
 */

const lines = (s: string) => s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
const indentOption = z.coerce.number().int().min(0).max(8).optional().default(2);
const bytes = (s: string) => new TextEncoder().encode(s).length;
const kb = (n: number) => (n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`);

function savings(before: string, after: string) {
  const a = bytes(before), b = bytes(after);
  return { 'Original size': kb(a), 'New size': kb(b), Saved: a ? `${Math.round((1 - b / a) * 100)}%` : '0%' };
}

// ---------- JSON helpers ----------

/** Lines around an error position with a ^ pointer under the column */
export function errorSnippet(source: string, line: number, column: number): string {
  const all = source.split('\n');
  const from = Math.max(1, line - 2);
  const width = String(line + 1).length;
  const out: string[] = [];
  for (let n = from; n <= Math.min(all.length, line + 1); n++) {
    out.push(`${String(n).padStart(width)} | ${all[n - 1]}`);
    if (n === line) out.push(`${' '.repeat(width)} | ${' '.repeat(Math.max(0, column - 1))}^`);
  }
  return out.join('\n');
}

/** Spot the usual reasons hand-written JSON fails */
export function jsonHint(s: string): string | undefined {
  if (/,\s*[}\]]/.test(s)) return 'There is a trailing comma before a closing } or ] - JSON does not allow it.';
  if (/(^|[{\[,:]\s*)'[^']*'/.test(s)) return 'Strings must use double quotes ("text"), not single quotes.';
  // "//" after whitespace or punctuation, not inside URLs like https://
  if (/(^|[\s,{\[\]}])\/\/|\/\*[\s\S]*?\*\//.test(s)) return 'JSON does not allow comments (// or /* */).';
  if (/[{,]\s*[A-Za-z_$][\w$]*\s*:/.test(s)) return 'Object keys must be in double quotes, e.g. {"name": 1}.';
  if (/\b(undefined|NaN|Infinity)\b/.test(s)) return 'undefined, NaN and Infinity are not valid JSON values - use null or a number.';
  return undefined;
}

/**
 * Offset where strict JSON parsing fails. Newer JavaScript engines leave the
 * position out of some error messages, so this small scanner finds it instead.
 */
export function findJsonErrorOffset(s: string): number {
  let i = 0;
  const fail = (): never => {
    throw i;
  };
  const ws = () => {
    while (i < s.length && ' \t\n\r'.includes(s[i])) i++;
  };
  const literal = (word: string) => (s.startsWith(word, i) ? (i += word.length) : fail());
  const string = () => {
    i++; // opening quote
    while (i < s.length && s[i] !== '"') {
      if (s[i] === '\\') {
        i++;
        if (s[i] === 'u') {
          if (!/^[0-9a-fA-F]{4}$/.test(s.slice(i + 1, i + 5))) fail();
          i += 4;
        } else if (!'"\\/bfnrt'.includes(s[i])) fail();
      } else if (s.charCodeAt(i) < 0x20) fail();
      i++;
    }
    if (s[i] !== '"') fail();
    i++;
  };
  const number = () => {
    const m = s.slice(i).match(/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/);
    if (!m) fail();
    i += m![0].length;
  };
  const value = (): void => {
    ws();
    const c = s[i];
    if (c === '{') {
      i++;
      ws();
      if (s[i] === '}') return void i++;
      for (;;) {
        ws();
        if (s[i] !== '"') fail();
        string();
        ws();
        if (s[i] !== ':') fail();
        i++;
        value();
        ws();
        if (s[i] === ',') i++;
        else if (s[i] === '}') return void i++;
        else fail();
      }
    }
    if (c === '[') {
      i++;
      ws();
      if (s[i] === ']') return void i++;
      for (;;) {
        value();
        ws();
        if (s[i] === ',') i++;
        else if (s[i] === ']') return void i++;
        else fail();
      }
    }
    if (c === '"') return string();
    if (c === 't') return void literal('true');
    if (c === 'f') return void literal('false');
    if (c === 'n') return void literal('null');
    if (c === '-' || (c >= '0' && c <= '9')) return number();
    fail();
  };
  try {
    value();
    ws();
    if (i < s.length) fail();
    return -1;
  } catch (pos) {
    return typeof pos === 'number' ? Math.min(pos, s.length) : -1;
  }
}

export class JsonParseError extends ToolError {
  constructor(message: string, public line?: number, public column?: number, public snippet?: string, public hint?: string) {
    super(message, 'INVALID_JSON');
  }
}

export function parseJson(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch (e) {
    const raw = (e as Error).message;
    const reason = raw
      .replace(/ in JSON at position \d+.*$/, '')
      .replace(/^JSON\.parse: /, '')
      // Newer engines quote a chunk of the input; the snippet below shows it better
      .replace(/, ".*" is not valid JSON$/s, '');
    const offset = raw.match(/position (\d+)/)?.[1] ?? findJsonErrorOffset(s);
    const pos = Number(offset) >= 0 ? offset : undefined;
    const hint = jsonHint(s);
    if (pos !== undefined) {
      const before = s.slice(0, Number(pos));
      const line = before.split('\n').length;
      const column = Number(pos) - before.lastIndexOf('\n');
      const snippet = errorSnippet(s, line, column);
      throw new JsonParseError(`Invalid JSON at line ${line}, column ${column}: ${reason}${hint ? `\nHint: ${hint}` : ''}\n\n${snippet}`, line, column, snippet, hint);
    }
    throw new JsonParseError(`Invalid JSON: ${reason}${hint ? `\nHint: ${hint}` : ''}`, undefined, undefined, undefined, hint);
  }
}

export function jsonStats(value: unknown) {
  let keys = 0, arrays = 0, maxDepth = 0;
  const walk = (v: unknown, depth: number) => {
    maxDepth = Math.max(maxDepth, depth);
    if (Array.isArray(v)) {
      arrays++;
      v.forEach((x) => walk(x, depth + 1));
    } else if (v !== null && typeof v === 'object') {
      const entries = Object.entries(v);
      keys += entries.length;
      entries.forEach(([, x]) => walk(x, depth + 1));
    }
  };
  walk(value, 0);
  const type = Array.isArray(value) ? `Array (${value.length} items)` : value === null ? 'null' : typeof value === 'object' ? `Object (${Object.keys(value as object).length} keys)` : typeof value;
  return { 'Top level': type, 'Total keys': keys, Arrays: arrays, 'Nesting depth': maxDepth };
}

const sortKeysDeep = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(sortKeysDeep)
    : v && typeof v === 'object'
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, sortKeysDeep(x)]))
      : v;

const escapeUnicode = (s: string) => s.replace(/[\u007f-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

function formatJson(o: { text: string; indent: string; sortKeys: boolean; escapeNonAscii: boolean }) {
  let data = parseJson(o.text);
  if (o.sortKeys) data = sortKeysDeep(data);
  let out = JSON.stringify(data, null, o.indent === 'tab' ? '\t' : Number(o.indent));
  if (o.escapeNonAscii) out = escapeUnicode(out);
  return { result: out, stats: { ...jsonStats(data), ...savings(o.text, out) } };
}

function validateJson(s: string) {
  try {
    const data = parseJson(s);
    return { result: '✓ Valid JSON', valid: true, stats: { Status: '✓ Valid', ...jsonStats(data) } };
  } catch (e) {
    // Invalid input is a result here, not a tool failure
    const err = e as JsonParseError;
    return {
      result: err.message,
      valid: false,
      stats: { Status: '✗ Invalid', ...(err.line ? { Line: err.line, Column: err.column! } : {}), ...(err.hint ? { 'Likely cause': err.hint } : {}) },
    };
  }
}

/** Flatten nested objects to dot-notation keys for CSV columns */
export function flatten(value: unknown, mode: 'flatten' | 'json', prefix = '', out: Record<string, unknown> = {}): Record<string, unknown> {
  if (value !== null && typeof value === 'object' && !Array.isArray(value) && mode === 'flatten') {
    for (const [k, v] of Object.entries(value)) flatten(v, mode, prefix ? `${prefix}.${k}` : k, out);
  } else if (prefix === '' && value !== null && typeof value === 'object' && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value)) out[k] = v !== null && typeof v === 'object' ? JSON.stringify(v) : v;
  } else if (Array.isArray(value) && (mode === 'json' || value.some((v) => v !== null && typeof v === 'object'))) {
    out[prefix] = JSON.stringify(value);
  } else if (Array.isArray(value)) {
    out[prefix] = value.join('; ');
  } else {
    out[prefix] = value;
  }
  return out;
}

/** {"address.city": "x"} -> {address: {city: "x"}} */
export function unflatten(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, any> = {};
  for (const [key, value] of Object.entries(row)) {
    const parts = key.split('.');
    let node = out;
    parts.forEach((part, i) => {
      if (i === parts.length - 1) node[part] = value;
      else node = node[part] = node[part] !== null && typeof node[part] === 'object' ? node[part] : {};
    });
  }
  return out;
}

function previewTable(rows: Record<string, unknown>[] | unknown[][], fields?: string[]) {
  const shown = rows.slice(0, 10);
  if (!shown.length) return undefined;
  if (Array.isArray(shown[0])) {
    const width = Math.max(...(shown as unknown[][]).map((r) => r.length));
    return table(Array.from({ length: width }, (_, i) => `Column ${i + 1}`), (shown as unknown[][]).map((r) => Array.from({ length: width }, (_, i) => String(r[i] ?? ''))));
  }
  const cols = fields ?? [...new Set((shown as Record<string, unknown>[]).flatMap((r) => Object.keys(r)))];
  return table(cols, (shown as Record<string, unknown>[]).map((r) => cols.map((c) => (r[c] !== null && typeof r[c] === 'object' ? JSON.stringify(r[c]) : String(r[c] ?? '')))));
}

// ---------- Minifiers ----------

// The browser bundle exposes js-beautify's CommonJS exports under `default`
async function loadBeautify() {
  const mod = (await import('js-beautify')) as typeof import('js-beautify') & { default?: typeof import('js-beautify') };
  return mod.default ?? mod;
}

export function minifyCss(css: string, keepLicense = false): string {
  // Odd indexes are string literals, which are kept verbatim
  const parts = css.split(/("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/g);
  return parts
    .map((part, i) =>
      i % 2 === 1
        ? part
        : part
            .replace(/\/\*[\s\S]*?\*\//g, (c) => (keepLicense && c.startsWith('/*!') ? c : ''))
            .replace(/\s+/g, ' ')
            .replace(/\s*([{};,>])\s*/g, '$1')
            .replace(/:\s+/g, ':')
    )
    .join('')
    // Space before a declaration's colon; the lookahead skips selectors such as "a :hover {"
    .replace(/([{;][-\w]+)\s+:(?=[^{};]*[;}])/g, '$1:')
    .replace(/;}/g, '}')
    .trim();
}

async function minifyJs(code: string, opts: { mangle: boolean; comments: boolean }) {
  const { minify } = await import('terser');
  try {
    const output = await minify(code, { mangle: opts.mangle, compress: { passes: 2 }, format: { comments: opts.comments ? 'some' : false } });
    return output.code ?? '';
  } catch (e: any) {
    const where = e?.line ? ` at line ${e.line}, column ${(e.col ?? 0) + 1}` : '';
    const snippet = e?.line ? `\n\n${errorSnippet(code, e.line, (e.col ?? 0) + 1)}` : '';
    throw new ToolError(`JavaScript syntax error${where}: ${e?.message ?? e}${snippet}`, 'JS_SYNTAX_ERROR');
  }
}

async function minifyHtml(html: string, opts: { removeComments: boolean; minifyInline: boolean }) {
  // Split out raw-text blocks so their whitespace is preserved
  const parts = html.split(/(<(pre|textarea|script|style)\b[\s\S]*?<\/\2>)/gi);
  let out = '';
  for (let i = 0; i < parts.length; i++) {
    // split() with two capture groups yields [text, block, tagName, text, ...]
    if (i % 3 === 2) continue;
    if (i % 3 === 1) {
      let block = parts[i];
      const tag = parts[i + 1].toLowerCase();
      if (opts.minifyInline && tag === 'style') {
        block = block.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/i, (_, a, css, b) => a + minifyCss(css) + b);
      } else if (opts.minifyInline && tag === 'script' && !/\bsrc=/i.test(block) && !/type=["'](?!text\/javascript|module)/i.test(block)) {
        const m = block.match(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/i)!;
        if (m[2].trim()) block = m[1] + (await minifyJs(m[2], { mangle: true, comments: false })) + m[3];
      }
      out += block;
    } else {
      let chunk = parts[i];
      // Keep IE conditional comments
      if (opts.removeComments) chunk = chunk.replace(/<!--(?!\[if)[\s\S]*?-->/g, '');
      out += chunk.replace(/\s+/g, ' ').replace(/>\s+</g, '><');
    }
  }
  return out.trim();
}

// ---------- Colours ----------

// Named colours and nearest-name lookup live in lib/color (shared with the colour widgets)
export { nearestColorName } from '@/lib/color';

interface RGBA extends RGB {
  a: number;
}

export function parseRgba(s: string): RGBA {
  const named = NAMED_COLORS[s.trim().toLowerCase()];
  if (named) return { ...hexToRgb(named)!, a: 1 };
  const nums = s.match(/-?\d+(\.\d+)?%?/g);
  if (!nums || nums.length < 3) throw new ToolError(`"${s}" is not an RGB colour (expected e.g. rgb(255, 128, 0) or 255, 128, 0)`, 'INVALID_RGB');
  const [r, g, b] = nums.slice(0, 3).map((n) => (n.endsWith('%') ? (parseFloat(n) / 100) * 255 : parseFloat(n)));
  if ([r, g, b].some((v) => v < 0 || v > 255)) throw new ToolError(`"${s}": colour values must be between 0 and 255`, 'INVALID_RGB');
  let a = 1;
  if (nums[3] !== undefined) {
    a = nums[3].endsWith('%') ? parseFloat(nums[3]) / 100 : parseFloat(nums[3]);
    if (a < 0 || a > 1) throw new ToolError(`"${s}": alpha must be between 0 and 1 (or 0%-100%)`, 'INVALID_RGB');
  }
  return { r: Math.round(r), g: Math.round(g), b: Math.round(b), a };
}

export function parseHexa(s: string): RGBA | null {
  let h = s.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3,4}$/i.test(h)) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(h)) return null;
  return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: h.length === 8 ? +(parseInt(h.slice(6, 8), 16) / 255).toFixed(3) : 1 };
}

function toHexa(c: RGBA, shorthand: boolean, lowercase: boolean): string {
  let hex = rgbToHex(c).slice(1) + (c.a < 1 ? Math.round(c.a * 255).toString(16).padStart(2, '0').toUpperCase() : '');
  // #RRGGBB -> #RGB when every pair is a doubled digit
  if (shorthand && /^(.)\1(.)\2(.)\3((.)\5)?$/i.test(hex)) hex = hex.split('').filter((_, i) => i % 2 === 0).join('');
  return '#' + (lowercase ? hex.toLowerCase() : hex);
}

// ---------- Timestamps ----------

function parseTimestamp(input: string, unit: 'auto' | 's' | 'ms'): Date {
  const t = input.trim();
  if (/^-?\d+(\.\d+)?$/.test(t)) {
    const n = Number(t);
    // Auto: values above 1e11 are milliseconds (1e11 seconds is the year 5138)
    const ms = unit === 'ms' || (unit === 'auto' && Math.abs(n) >= 1e11) ? n : n * 1000;
    return new Date(ms);
  }
  return new Date(t);
}

function relative(date: Date, now = Date.now()): string {
  const diff = date.getTime() - now;
  const abs = Math.abs(diff);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31536000000],
    ['month', 2592000000],
    ['day', 86400000],
    ['hour', 3600000],
    ['minute', 60000],
    ['second', 1000],
  ];
  const [unit, size] = units.find(([, s]) => abs >= s) ?? ['second', 1000];
  return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(Math.round(diff / size), unit);
}

/** ISO 8601 week number (UTC) */
export function isoWeek(d: Date): number {
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

// ---------- Processors ----------

// ---------- JSON Schema ----------

type Schema = Record<string, any>;

const FORMATS: [string, RegExp][] = [
  ['date-time', /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/],
  ['date', /^\d{4}-\d{2}-\d{2}$/],
  ['time', /^\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/],
  ['email', /^[^\s@]+@[^\s@]+\.[^\s@]+$/],
  ['uuid', /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i],
  ['uri', /^[a-z][a-z0-9+.-]*:\/\/\S+$/i],
  ['ipv4', /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/],
];

/** Infers a JSON Schema from an example value */
export function inferSchema(value: unknown, opts: { formats: boolean; examples: boolean; strict: boolean }): Schema {
  if (value === null) return { type: 'null' };
  if (Array.isArray(value)) {
    const items = value.map((v) => inferSchema(v, opts));
    return { type: 'array', ...(items.length ? { items: items.reduce((a, b) => mergeSchemas(a, b)) } : {}) };
  }
  switch (typeof value) {
    case 'boolean':
      return { type: 'boolean', ...(opts.examples ? { examples: [value] } : {}) };
    case 'number':
      return { type: Number.isInteger(value) ? 'integer' : 'number', ...(opts.examples ? { examples: [value] } : {}) };
    case 'string': {
      const format = opts.formats ? FORMATS.find(([, re]) => re.test(value))?.[0] : undefined;
      return { type: 'string', ...(format ? { format } : {}), ...(opts.examples ? { examples: [value.length > 80 ? `${value.slice(0, 77)}...` : value] } : {}) };
    }
    case 'object': {
      const entries = Object.entries(value as Record<string, unknown>);
      return {
        type: 'object',
        properties: Object.fromEntries(entries.map(([k, v]) => [k, inferSchema(v, opts)])),
        required: entries.map(([k]) => k),
        ...(opts.strict ? { additionalProperties: false } : {}),
      };
    }
    default:
      return {};
  }
}

/** Combines two schemas: objects keep every property (required only if in both); different types become a union */
export function mergeSchemas(a: Schema, b: Schema): Schema {
  if (JSON.stringify(a) === JSON.stringify(b)) return a;
  const ta = a.type;
  const tb = b.type;
  if (ta === tb && ta === 'object') {
    const keys = [...new Set([...Object.keys(a.properties ?? {}), ...Object.keys(b.properties ?? {})])];
    const properties = Object.fromEntries(keys.map((k) => [k, a.properties?.[k] && b.properties?.[k] ? mergeSchemas(a.properties[k], b.properties[k]) : (a.properties?.[k] ?? b.properties?.[k])]));
    const required = (a.required ?? []).filter((k: string) => (b.required ?? []).includes(k));
    return { ...a, properties, required };
  }
  if (ta === tb && ta === 'array') {
    if (a.items && b.items) return { ...a, items: mergeSchemas(a.items, b.items) };
    return { ...a, ...(a.items || b.items ? { items: a.items ?? b.items } : {}) };
  }
  if (ta === tb) {
    const examples = [...new Set([...(a.examples ?? []), ...(b.examples ?? [])])].slice(0, 3);
    const out: Schema = { ...a, ...(examples.length ? { examples } : {}) };
    if (a.format !== b.format) delete out.format;
    return out;
  }
  // An integer and a number together are just numbers
  if ([ta, tb].every((t) => t === 'integer' || t === 'number')) return { type: 'number' };
  const types = [...new Set([...[ta].flat(), ...[tb].flat()])].filter(Boolean);
  if (types.length === 2 && types.includes('null')) {
    const other = ta === 'null' ? b : a;
    return { ...other, type: [other.type, 'null'] };
  }
  return { type: types };
}

/** Removes `required` arrays (when not wanted) and empty ones, recursively */
function tidySchema(s: Schema, requiredMode: 'all' | 'none'): Schema {
  const out: Schema = { ...s };
  if (out.properties) out.properties = Object.fromEntries(Object.entries(out.properties).map(([k, v]) => [k, tidySchema(v as Schema, requiredMode)]));
  if (out.items) out.items = tidySchema(out.items, requiredMode);
  if (out.required && (requiredMode === 'none' || !out.required.length)) delete out.required;
  return out;
}

// ---------- JSON to text ----------

const humanKey = (k: string) => {
  const words = k.replace(/[_-]+/g, ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2').trim().toLowerCase();
  return words ? words[0].toUpperCase() + words.slice(1) : k;
};

function scalarText(v: unknown): string {
  return v === null ? '(empty)' : typeof v === 'string' ? v : String(v);
}

/** Readable outline of a JSON value */
export function jsonToReadable(value: unknown, opts: { humanize: boolean }, depth = 0): string[] {
  const pad = '  '.repeat(depth);
  const key = (k: string) => (opts.humanize ? humanKey(k) : k);
  if (Array.isArray(value)) {
    if (!value.length) return [`${pad}(no items)`];
    return value.flatMap((v, i) => {
      if (v !== null && typeof v === 'object') return [`${pad}${i + 1}.`, ...jsonToReadable(v, opts, depth + 1)];
      return [`${pad}• ${scalarText(v)}`];
    });
  }
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => {
      if (v !== null && typeof v === 'object') return [`${pad}${key(k)}:`, ...jsonToReadable(v, opts, depth + 1)];
      return [`${pad}${key(k)}: ${scalarText(v)}`];
    });
  }
  return [`${pad}${scalarText(value)}`];
}

/** Every leaf value with its path, like users[0].name = "Ada" */
export function jsonPaths(value: unknown, prefix = ''): [string, unknown][] {
  if (Array.isArray(value)) return value.length ? value.flatMap((v, i) => jsonPaths(v, `${prefix}[${i}]`)) : [[prefix || '(root)', []]];
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value);
    if (!entries.length) return [[prefix || '(root)', {}]];
    return entries.flatMap(([k, v]) => jsonPaths(v, /^[A-Za-z_$][\w$]*$/.test(k) ? (prefix ? `${prefix}.${k}` : k) : `${prefix}[${JSON.stringify(k)}]`));
  }
  return [[prefix || '(root)', value]];
}

// ---------- JavaScript deobfuscation ----------

/** Undoes common obfuscation tricks; returns the code and what was changed */
export function deobfuscateJs(code: string, opts: { strings: boolean; numbers: boolean; arrays: boolean; booleans: boolean; properties: boolean }) {
  let out = code;
  const counts = { 'Escaped strings decoded': 0, 'Hex numbers converted': 0, 'String array lookups inlined': 0, 'Booleans restored': 0, 'Bracket properties simplified': 0 };

  if (opts.strings) {
    // \x41 and \u0041 escapes inside string literals become the characters themselves (quotes and backslashes stay escaped)
    out = out.replace(/(["'])((?:\\.|(?!\1)[^\\\n])*)\1/g, (m, q: string, body: string) => {
      if (!/\\(x[0-9a-f]{2}|u[0-9a-f]{4}|u\{[0-9a-f]+\})/i.test(body)) return m;
      counts['Escaped strings decoded']++;
      const decoded = body.replace(/\\x([0-9a-f]{2})|\\u\{([0-9a-f]+)\}|\\u([0-9a-f]{4})/gi, (_e, x, cp, u) => {
        const ch = String.fromCodePoint(parseInt(x ?? cp ?? u, 16));
        return ch === q || ch === '\\' ? `\\${ch}` : ch === '\n' ? '\\n' : ch === '\r' ? '\\r' : ch;
      });
      return q + decoded + q;
    });
  }
  if (opts.arrays) {
    // var _0x1a2b = ['log', 'Hello']; ... _0x1a2b[0] / _0x1a2b[0x1]
    const decl = /(?:var|let|const)\s+([A-Za-z_$][\w$]*)\s*=\s*\[((?:\s*(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')\s*,?)*)\]\s*;?/g;
    for (const m of [...out.matchAll(decl)]) {
      const name = m[1];
      const items = [...m[2].matchAll(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g)].map((x) => x[0]);
      if (!items.length) continue;
      const use = new RegExp(`${name.replace(/\$/g, '\\$')}\\[(0x[0-9a-f]+|\\d+)\\]`, 'gi');
      out = out.replace(use, (whole, idx: string) => {
        const i = Number(idx);
        if (!(i in items)) return whole;
        counts['String array lookups inlined']++;
        return items[i];
      });
    }
  }
  if (opts.numbers) {
    out = out.replace(/(?<![\w$."'])0x([0-9a-f]+)\b/gi, (_m, h: string) => {
      counts['Hex numbers converted']++;
      return String(parseInt(h, 16));
    });
  }
  if (opts.booleans) {
    out = out.replace(/(?<![\w$)\]])!0\b/g, () => (counts['Booleans restored']++, 'true')).replace(/(?<![\w$)\]])!1\b/g, () => (counts['Booleans restored']++, 'false')).replace(/\bvoid 0\b/g, () => (counts['Booleans restored']++, 'undefined'));
  }
  if (opts.properties) {
    // obj['log'] -> obj.log (only for valid, non-reserved identifiers)
    const reserved = new Set(['break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'default', 'delete', 'do', 'else', 'export', 'extends', 'finally', 'for', 'function', 'if', 'import', 'in', 'instanceof', 'new', 'return', 'super', 'switch', 'this', 'throw', 'try', 'typeof', 'var', 'void', 'while', 'with', 'yield', 'let', 'static', 'enum', 'await']);
    out = out.replace(/([\w$)\]])\[(["'])([A-Za-z_$][\w$]*)\2\]/g, (m, before: string, _q, prop: string) => {
      if (reserved.has(prop)) return m;
      counts['Bracket properties simplified']++;
      return `${before}.${prop}`;
    });
  }
  return { code: out, counts };
}

const jsonInput = z.object({
  text: text('Enter JSON'),
  indent: z.enum(['2', '4', 'tab', '0']).optional().default('2'),
  sortKeys: bool(false),
  escapeNonAscii: bool(false),
});

export const processors: ProcessorMap = {
  'json-beautifier-validator': defineProcessor(
    jsonInput.extend({ operation: z.enum(['beautify', 'validate', 'minify']).optional().default('beautify') }),
    (o) => (o.operation === 'validate' ? validateJson(o.text) : formatJson({ ...o, indent: o.operation === 'minify' ? '0' : o.indent }))
  ),
  'json-beautifier': defineProcessor(jsonInput, formatJson),
  'json-schema-generator': defineProcessor(
    z.object({
      text: text('Paste an example JSON document'),
      draft: z.enum(['2020-12', 'draft-07']).optional().default('2020-12'),
      required: z.enum(['all', 'none']).optional().default('all'),
      strict: bool(false),
      formats: bool(true),
      examples: bool(false),
      title: z.string().max(200).optional().default(''),
    }),
    (o) => {
      const data = parseJson(o.text);
      const inferred = tidySchema(inferSchema(data, { formats: o.formats, examples: o.examples, strict: o.strict }), o.required);
      const schema = {
        $schema: o.draft === '2020-12' ? 'https://json-schema.org/draft/2020-12/schema' : 'http://json-schema.org/draft-07/schema#',
        ...(o.title ? { title: o.title } : {}),
        ...inferred,
      };
      const out = JSON.stringify(schema, null, 2);
      let props = 0;
      const walk = (s: Schema) => {
        if (s.properties) {
          props += Object.keys(s.properties).length;
          Object.values(s.properties).forEach((v) => walk(v as Schema));
        }
        if (s.items) walk(s.items);
      };
      walk(schema);
      return { result: out, extension: 'schema.json', stats: { 'Root type': String(inferred.type ?? 'any'), Properties: props, ...jsonStats(data) } };
    }
  ),

  'json-to-text': defineProcessor(
    z.object({
      text: text('Paste JSON'),
      format: z.enum(['readable', 'paths', 'values']).optional().default('readable'),
      humanize: bool(true),
    }),
    (o) => {
      const data = parseJson(o.text);
      let out: string;
      if (o.format === 'readable') out = jsonToReadable(data, { humanize: o.humanize }).join('\n');
      else {
        const paths = jsonPaths(data);
        out = o.format === 'paths' ? paths.map(([p, v]) => `${p} = ${JSON.stringify(v)}`).join('\n') : paths.map(([, v]) => scalarText(v)).join('\n');
      }
      return { result: out, stats: { Lines: out.split('\n').length, Values: jsonPaths(data).length } };
    }
  ),

  'js-deobfuscator': defineProcessor(
    z.object({
      text: text('Paste obfuscated JavaScript'),
      strings: bool(true),
      arrays: bool(true),
      numbers: bool(true),
      booleans: bool(true),
      properties: bool(true),
      indent: z.coerce.number().int().min(1).max(8).optional().default(2),
    }),
    async (o) => {
      const { code, counts } = deobfuscateJs(o.text, o);
      const { js } = await loadBeautify();
      const pretty = js(code, { indent_size: o.indent, preserve_newlines: true, max_preserve_newlines: 2, space_in_empty_paren: false });
      const changed = Object.values(counts).reduce((a, b) => a + b, 0);
      return {
        result: pretty,
        extension: 'js',
        stats: Object.fromEntries(Object.entries(counts).filter(([, n]) => n)) as Record<string, number>,
        ...(changed ? {} : { note: 'No obfuscation patterns were found, so the code was only re-formatted. Heavily protected code (with self-defending functions or encrypted strings) needs a dedicated deobfuscator.' }),
      };
    }
  ),

  'json-validator': defineProcessor(z.object({ text: text('Enter JSON') }), ({ text: s }) => validateJson(s)),

  'markdown-to-html': defineProcessor(
    z.object({ text: text('Enter some Markdown'), gfm: bool(true), breaks: bool(false), fullDocument: bool(false) }),
    async (o) => {
      const { marked } = await import('marked');
      const body = await marked.parse(o.text, { gfm: o.gfm, breaks: o.breaks });
      const title = o.text.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? 'Document';
      const html = o.fullDocument
        ? `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${title.replace(/</g, '&lt;')}</title>\n<style>\nbody { font-family: system-ui, sans-serif; max-width: 46rem; margin: 2rem auto; padding: 0 1rem; line-height: 1.6; color: #1f2937; }\npre, code { background: #f3f4f6; border-radius: 4px; }\npre { padding: 1rem; overflow: auto; }\ntable { border-collapse: collapse; }\nth, td { border: 1px solid #d1d5db; padding: 0.4rem 0.8rem; }\nimg { max-width: 100%; }\n</style>\n</head>\n<body>\n${body}</body>\n</html>\n`
        : body;
      return {
        result: html,
        html: o.fullDocument ? html : body,
        stats: {
          Headings: (o.text.match(/^#{1,6}\s/gm) ?? []).length,
          Links: (body.match(/<a\s/g) ?? []).length,
          Images: (body.match(/<img\s/g) ?? []).length,
          Words: (o.text.replace(/[#*_`>\[\]()!-]/g, ' ').match(/\S+/g) ?? []).length,
        },
      };
    }
  ),

  'html-to-markdown': defineProcessor(
    z.object({
      text: text('Enter some HTML'),
      headingStyle: z.enum(['atx', 'setext']).optional().default('atx'),
      bulletListMarker: z.enum(['-', '*', '+']).optional().default('-'),
      codeBlockStyle: z.enum(['fenced', 'indented']).optional().default('fenced'),
      linkStyle: z.enum(['inlined', 'referenced']).optional().default('inlined'),
      gfm: bool(true),
    }),
    async (o) => {
      const { default: TurndownService } = await import('turndown');
      const service = new TurndownService({ headingStyle: o.headingStyle, bulletListMarker: o.bulletListMarker, codeBlockStyle: o.codeBlockStyle, linkStyle: o.linkStyle });
      service.remove(['script', 'style', 'noscript']);
      if (o.gfm) {
        const { gfm } = await import('turndown-plugin-gfm');
        service.use(gfm);
      }
      const md = service.turndown(o.text);
      return { result: md, stats: { Lines: md.split('\n').length, ...savings(o.text, md) } };
    }
  ),

  'csv-to-json': defineProcessor(
    z.object({
      text: text('Enter CSV data'),
      header: bool(true),
      delimiter: z.enum(['auto', ',', ';', '\t', '|']).optional().default('auto'),
      dynamicTyping: bool(true),
      output: z.enum(['objects', 'arrays', 'keyed']).optional().default('objects'),
      nest: bool(false),
      indent: indentOption,
    }),
    async (o) => {
      const Papa = (await import('papaparse')).default;
      const useHeader = o.header && o.output !== 'arrays';
      const parsed = Papa.parse<any>(o.text.trim(), {
        header: useHeader,
        delimiter: o.delimiter === 'auto' ? '' : o.delimiter,
        dynamicTyping: o.dynamicTyping,
        skipEmptyLines: true,
        transformHeader: (h) => h.trim(),
      });
      const fatal = parsed.errors.find((e) => e.type !== 'Delimiter');
      if (fatal) throw new ToolError(`CSV error on row ${(fatal.row ?? 0) + 1}: ${fatal.message}`, 'INVALID_CSV');
      let rows: any[] = parsed.data;
      if (useHeader && o.nest) rows = rows.map(unflatten);
      let output: unknown = rows;
      if (o.output === 'keyed') {
        if (!useHeader) throw new ToolError('"Keyed by first column" needs a header row', 'NEEDS_HEADER');
        const key = parsed.meta.fields?.[0] ?? '';
        output = Object.fromEntries(rows.map((r) => {
          const { [key]: id, ...rest } = r;
          return [String(id), rest];
        }));
      }
      const cols = useHeader ? parsed.meta.fields?.length ?? 0 : Math.max(0, ...rows.map((r: unknown[]) => r.length));
      return {
        result: JSON.stringify(output, null, o.indent),
        stats: { Rows: rows.length, Columns: cols, Delimiter: JSON.stringify(parsed.meta.delimiter).slice(1, -1).replace('\\t', 'Tab') },
        table: previewTable(parsed.data, useHeader ? parsed.meta.fields : undefined),
      };
    }
  ),

  'json-to-csv': defineProcessor(
    z.object({
      text: text('Enter a JSON array'),
      delimiter: z.enum([',', ';', '\t', '|']).optional().default(','),
      header: bool(true),
      nested: z.enum(['flatten', 'json']).optional().default('flatten'),
      excel: bool(false),
    }),
    async (o) => {
      const data = parseJson(o.text);
      const rows = Array.isArray(data) ? data : [data];
      if (!rows.length) throw new ToolError('The JSON array is empty', 'EMPTY');
      const flat: Record<string, unknown>[] = rows.map((row) => (row !== null && typeof row === 'object' && !Array.isArray(row) ? flatten(row, o.nested) : { value: Array.isArray(row) ? JSON.stringify(row) : row }));
      const columns = [...new Set(flat.flatMap((r) => Object.keys(r)))];
      const Papa = (await import('papaparse')).default;
      let csv = Papa.unparse({ fields: columns, data: flat.map((r) => columns.map((c) => r[c] ?? '')) }, { delimiter: o.delimiter, header: o.header, newline: '\r\n' });
      // Excel detects UTF-8 (accents, emoji) only with a byte-order mark
      if (o.excel) csv = '\uFEFF' + csv;
      return { result: csv, stats: { Rows: flat.length, Columns: columns.length }, table: previewTable(flat, columns) };
    }
  ),

  'json-to-xml': defineProcessor(
    z.object({
      text: text('Enter JSON'),
      rootName: z.string().trim().regex(/^[A-Za-z_][\w.-]*$/, 'Root element must be a valid XML name').optional().default('root'),
      itemName: z.string().trim().regex(/^[A-Za-z_][\w.-]*$/, 'Item element must be a valid XML name').optional().default('item'),
      attributePrefix: z.string().max(5).optional().default('@_'),
      declaration: bool(true),
      indent: indentOption,
    }),
    async (o) => {
      const data = parseJson(o.text);
      const { XMLBuilder } = await import('fast-xml-parser');
      const builder = new XMLBuilder({
        format: o.indent > 0,
        indentBy: ' '.repeat(o.indent),
        ignoreAttributes: false,
        attributeNamePrefix: o.attributePrefix,
        suppressEmptyNode: true,
      });
      // Top-level arrays become repeated item elements under the root
      const body = Array.isArray(data) ? { [o.itemName]: data } : data !== null && typeof data === 'object' ? data : { value: data };
      const xml = builder.build({ [o.rootName]: body }).trimEnd();
      return { result: (o.declaration ? '<?xml version="1.0" encoding="UTF-8"?>\n' : '') + xml, stats: jsonStats(data) };
    }
  ),

  'xml-to-json': defineProcessor(
    z.object({
      text: text('Enter XML'),
      keepAttributes: bool(true),
      attributePrefix: z.string().max(5).optional().default('@'),
      parseValues: bool(true),
      removeNamespaces: bool(false),
      indent: indentOption,
    }),
    async (o) => {
      const { XMLParser, XMLValidator } = await import('fast-xml-parser');
      const valid = XMLValidator.validate(o.text);
      if (valid !== true) {
        const { line, col, msg } = valid.err;
        throw new ToolError(`Invalid XML at line ${line}, column ${col}: ${msg}\n\n${errorSnippet(o.text, line, col)}`, 'INVALID_XML');
      }
      const parser = new XMLParser({
        ignoreAttributes: !o.keepAttributes,
        attributeNamePrefix: o.attributePrefix,
        parseTagValue: o.parseValues,
        parseAttributeValue: o.parseValues,
        removeNSPrefix: o.removeNamespaces,
        trimValues: true,
      });
      const data = parser.parse(o.text);
      return { result: JSON.stringify(data, null, o.indent), stats: jsonStats(data) };
    }
  ),

  'html-minifier': defineProcessor(
    z.object({ text: text('Enter some HTML').max(MAX_TEXT), removeComments: bool(true), minifyInline: bool(true) }),
    async (o) => {
      const out = await minifyHtml(o.text, o);
      return { result: out, stats: savings(o.text, out) };
    }
  ),
  'css-minifier': defineProcessor(z.object({ text: text('Enter some CSS'), keepLicense: bool(false) }), (o) => {
    const out = minifyCss(o.text, o.keepLicense);
    return { result: out, stats: savings(o.text, out) };
  }),
  'js-minifier': defineProcessor(z.object({ text: text('Enter some JavaScript'), mangle: bool(true), preserveComments: bool(false) }), async (o) => {
    const out = await minifyJs(o.text, { mangle: o.mangle, comments: o.preserveComments });
    return { result: out, stats: savings(o.text, out) };
  }),

  'html-formatter': defineProcessor(
    z.object({
      text: text('Enter some HTML'),
      indent: z.coerce.number().int().min(1).max(8).optional().default(2),
      wrap: z.coerce.number().int().min(0).max(500).optional().default(0),
      indentInner: bool(true),
      keepBlankLines: bool(true),
    }),
    async (o) => {
      const { html } = await loadBeautify();
      return {
        result: html(o.text, {
          indent_size: o.indent,
          wrap_line_length: o.wrap,
          indent_inner_html: o.indentInner,
          preserve_newlines: o.keepBlankLines,
          max_preserve_newlines: 1,
        }),
      };
    }
  ),
  'css-formatter': defineProcessor(
    z.object({ text: text('Enter some CSS'), indent: z.coerce.number().int().min(1).max(8).optional().default(2), blankLineBetweenRules: bool(true), selectorPerLine: bool(true) }),
    async (o) => {
      const { css } = await loadBeautify();
      return { result: css(o.text, { indent_size: o.indent, newline_between_rules: o.blankLineBetweenRules, selector_separator_newline: o.selectorPerLine }) };
    }
  ),
  'js-formatter': defineProcessor(
    z.object({
      text: text('Enter some JavaScript'),
      indent: z.coerce.number().int().min(1).max(8).optional().default(2),
      braceStyle: z.enum(['collapse', 'expand', 'end-expand']).optional().default('collapse'),
      keepBlankLines: bool(true),
      wrap: z.coerce.number().int().min(0).max(500).optional().default(0),
    }),
    async (o) => {
      const { js } = await loadBeautify();
      return {
        result: js(o.text, {
          indent_size: o.indent,
          brace_style: o.braceStyle,
          preserve_newlines: o.keepBlankLines,
          max_preserve_newlines: 2,
          wrap_line_length: o.wrap,
          space_in_empty_paren: false,
        }),
      };
    }
  ),

  'rgb-to-hex': defineProcessor(
    z.object({ text: text('Enter an RGB colour'), shorthand: bool(false), lowercase: bool(false) }),
    (o) => {
      const colors = lines(o.text).map(parseRgba);
      const hexes = colors.map((c) => toHexa(c, o.shorthand, o.lowercase));
      return {
        result: hexes.join('\n'),
        color: hexes[0],
        table: table(
          ['Input', 'HEX', 'Nearest named colour'],
          colors.map((c, i) => {
            const near = nearestColorName(c);
            return [lines(o.text)[i], hexes[i], near.exact ? `${near.name} (exact)` : `≈ ${near.name}`];
          })
        ),
      };
    }
  ),
  'hex-to-rgb': defineProcessor(z.object({ text: text('Enter a HEX colour') }), ({ text: s }) => {
    const rows = lines(s).map((hex) => {
      const c = parseHexa(hex);
      if (!c) throw new ToolError(`"${hex}" is not a HEX colour (expected e.g. #FF8800, #F80 or #FF880080)`, 'INVALID_HEX');
      const hsl = rgbToHsl(c);
      const alpha = c.a < 1;
      const near = nearestColorName(c);
      return {
        hex: toHexa(c, false, false),
        rgb: alpha ? `rgba(${c.r}, ${c.g}, ${c.b}, ${c.a})` : `rgb(${c.r}, ${c.g}, ${c.b})`,
        modern: `rgb(${c.r} ${c.g} ${c.b}${alpha ? ` / ${Math.round(c.a * 100)}%` : ''})`,
        hsl: alpha ? `hsla(${hsl.h}, ${hsl.s}%, ${hsl.l}%, ${c.a})` : `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`,
        name: near.exact ? `${near.name} (exact)` : `≈ ${near.name}`,
      };
    });
    return {
      result: rows.map((r) => r.rgb).join('\n'),
      color: rows[0].hex,
      table: table(['HEX', 'RGB', 'CSS (modern)', 'HSL', 'Nearest named colour'], rows.map((r) => [r.hex, r.rgb, r.modern, r.hsl, r.name])),
    };
  }),

  'timestamp-converter': defineProcessor(
    z.object({
      text: z.string().optional().default(''),
      unit: z.enum(['auto', 's', 'ms']).optional().default('auto'),
      timeZone: z.string().optional().default('local'),
    }),
    (o) => {
      const date = o.text.trim() ? parseTimestamp(o.text, o.unit) : new Date();
      if (Number.isNaN(date.getTime())) {
        throw new ToolError('Could not read that date. Try a Unix timestamp (1700000000), an ISO date (2024-05-01T14:30:00Z) or "2024-05-01 14:30".', 'INVALID_DATE');
      }
      const zone = o.timeZone === 'local' ? undefined : o.timeZone;
      let zoned: string;
      try {
        zoned = date.toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'long', timeZone: zone });
      } catch {
        throw new ToolError(`Unknown time zone "${o.timeZone}"`, 'INVALID_TZ');
      }
      const dayOfYear = Math.floor((Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86400000) + 1;
      // Excel stores dates as days since 1899-12-30
      const excel = (date.getTime() - Date.UTC(1899, 11, 30)) / 86400000;
      const rows: [string, string][] = [
        ['Unix timestamp (seconds)', String(Math.floor(date.getTime() / 1000))],
        ['Unix timestamp (milliseconds)', String(date.getTime())],
        ['ISO 8601 (UTC)', date.toISOString()],
        ['RFC 2822 / HTTP date', date.toUTCString()],
        [zone ? `In ${zone}` : 'Your local time', zoned],
        ['Relative', relative(date)],
        ['Day of week (UTC)', date.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' })],
        ['ISO week / day of year (UTC)', `Week ${isoWeek(date)}, day ${dayOfYear}`],
        ['Excel serial date', excel.toFixed(5).replace(/\.?0+$/, '')],
      ];
      return { result: rows.map(([k, v]) => `${k}: ${v}`).join('\n'), table: table(['Format', 'Value'], rows) };
    }
  ),
};

// TSV is CSV with tabs: these tools reuse the CSV converters with a tab delimiter preset in the catalog
processors['tsv-to-json'] = processors['csv-to-json'];
processors['json-to-tsv'] = processors['json-to-csv'];
