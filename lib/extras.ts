/**
 * Batch 1 tools from the multi-toolkit.com comparison: JWT decoding, JSON diff, JSON to TypeScript, secret keys,
 * time zones, colour contrast, schema markup, meta tags, date-time arithmetic and overtime pay.
 * Pure functions with no browser-only APIs (WebCrypto and Intl exist in browsers and Node 20+), so they are tested directly.
 */

// ---------- JWT ----------

export interface DecodedJwt {
  header: Record<string, unknown>;
  payload: Record<string, unknown> | string;
  signature: string;
  signingInput: string;
}

const b64urlToBytes = (s: string): Uint8Array => {
  if (!/^[A-Za-z0-9_-]*={0,2}$/.test(s)) throw new Error('not base64url');
  const b64 = s.replace(/=+$/, '').replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
const bytesToB64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const utf8 = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

/** Splits and decodes a JWT (a pasted "Bearer ..." header works too). Throws a readable message when it isn't one. */
export function decodeJwt(raw: string): DecodedJwt {
  const token = raw.trim().replace(/^Bearer\s+/i, '').replace(/\s+/g, '');
  const parts = token.split('.');
  if (parts.length === 5) throw new Error('This is an encrypted JWT (JWE, 5 parts) - its payload can only be read with the decryption key.');
  if (parts.length !== 3) throw new Error(`A JWT has 3 parts separated by dots; this has ${parts.length}.`);
  let header: Record<string, unknown>;
  try {
    header = JSON.parse(utf8(b64urlToBytes(parts[0])));
  } catch {
    throw new Error('The first part (header) is not valid base64url-encoded JSON.');
  }
  let payload: Record<string, unknown> | string;
  try {
    const text = utf8(b64urlToBytes(parts[1]));
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  } catch {
    throw new Error('The second part (payload) is not valid base64url.');
  }
  return { header, payload, signature: parts[2], signingInput: `${parts[0]}.${parts[1]}` };
}

const HMAC: Record<string, string> = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512' };

/** Checks an HS256/384/512 signature with a shared secret. Returns null for other algorithms. */
export async function verifyHmac(jwt: DecodedJwt, secret: string): Promise<boolean | null> {
  const hash = HMAC[String(jwt.header.alg)];
  if (!hash) return null;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(jwt.signingInput)));
  return bytesToB64url(sig) === jwt.signature.replace(/=+$/, '');
}

/** "in 3 hours", "2 days ago" */
export function relativeTime(fromMs: number, nowMs: number): string {
  const diff = fromMs - nowMs;
  const abs = Math.abs(diff);
  const units: [number, string][] = [
    [86_400_000 * 365, 'year'],
    [86_400_000 * 30, 'month'],
    [86_400_000, 'day'],
    [3_600_000, 'hour'],
    [60_000, 'minute'],
  ];
  const [size, name] = units.find(([s]) => abs >= s) ?? [1000, 'second'];
  const n = Math.max(1, Math.round(abs / size));
  const label = `${n} ${name}${n === 1 ? '' : 's'}`;
  return diff >= 0 ? `in ${label}` : `${label} ago`;
}

// ---------- JSON diff ----------

export type JsonChange = { path: string; kind: 'added' | 'removed' | 'changed' | 'type'; before?: unknown; after?: unknown };

const kindOf = (v: unknown) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
const keyPath = (base: string, key: string) => (/^[A-Za-z_$][\w$]*$/.test(key) ? `${base}.${key}` : `${base}[${JSON.stringify(key)}]`);

/** Every difference between two JSON values, by path ($.a.b[2]). Arrays are compared position by position. */
export function diffJson(a: unknown, b: unknown, path = '$', out: JsonChange[] = []): JsonChange[] {
  const ka = kindOf(a);
  const kb = kindOf(b);
  if (ka !== kb) {
    out.push({ path, kind: 'type', before: a, after: b });
  } else if (ka === 'array') {
    const x = a as unknown[];
    const y = b as unknown[];
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
      const p = `${path}[${i}]`;
      if (i >= x.length) out.push({ path: p, kind: 'added', after: y[i] });
      else if (i >= y.length) out.push({ path: p, kind: 'removed', before: x[i] });
      else diffJson(x[i], y[i], p, out);
    }
  } else if (ka === 'object') {
    const x = a as Record<string, unknown>;
    const y = b as Record<string, unknown>;
    for (const k of Object.keys(x)) {
      if (!(k in y)) out.push({ path: keyPath(path, k), kind: 'removed', before: x[k] });
      else diffJson(x[k], y[k], keyPath(path, k), out);
    }
    for (const k of Object.keys(y)) if (!(k in x)) out.push({ path: keyPath(path, k), kind: 'added', after: y[k] });
  } else if (a !== b) {
    out.push({ path, kind: 'changed', before: a, after: b });
  }
  return out;
}

/** Short one-line preview of a JSON value for a table cell */
export function preview(v: unknown, max = 80): string {
  if (v === undefined) return '';
  const s = JSON.stringify(v);
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

// ---------- JSON to TypeScript ----------

const pascal = (s: string) =>
  s
    .replace(/[^A-Za-z0-9]+(.)?/g, (_, c: string | undefined) => (c ? c.toUpperCase() : ''))
    .replace(/^[a-z]/, (c) => c.toUpperCase())
    .replace(/^(\d)/, '_$1') || 'Item';
const singular = (s: string) => (/ies$/i.test(s) ? s.replace(/ies$/i, 'y') : /(ss|us)$/i.test(s) ? s : s.replace(/s$/i, ''));
const safeKey = (k: string) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k));

export interface TsOptions {
  rootName: string;
  declaration: 'interface' | 'type';
  optionalNulls: boolean;
  readonly: boolean;
  exported: boolean;
}

/** TypeScript declarations for a parsed JSON value. Objects inside arrays are merged; keys missing in some become optional. */
export function jsonToTypeScript(value: unknown, opts: TsOptions): { code: string; count: number } {
  const decls: string[] = [];
  const used = new Set<string>();
  const unique = (name: string) => {
    let n = name;
    let i = 2;
    while (used.has(n)) n = `${name}${i++}`;
    used.add(n);
    return n;
  };

  const typeOf = (v: unknown, nameHint: string): string => {
    if (v === null) return 'null';
    if (Array.isArray(v)) {
      if (!v.length) return 'unknown[]';
      const objects = v.filter((x) => x && typeof x === 'object' && !Array.isArray(x)) as Record<string, unknown>[];
      const others = v.filter((x) => !(x && typeof x === 'object' && !Array.isArray(x)));
      const parts = new Set(others.map((x) => typeOf(x, singular(nameHint))));
      if (objects.length) parts.add(objectType(objects, singular(nameHint)));
      const inner = [...parts].join(' | ');
      return parts.size > 1 ? `(${inner})[]` : `${inner}[]`;
    }
    if (typeof v === 'object') return objectType([v as Record<string, unknown>], nameHint);
    return typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean' ? typeof v : 'unknown';
  };

  const objectType = (samples: Record<string, unknown>[], nameHint: string): string => {
    const name = unique(pascal(nameHint));
    const keys = [...new Set(samples.flatMap((s) => Object.keys(s)))];
    const lines = keys.map((k) => {
      const present = samples.filter((s) => k in s);
      const values = present.map((s) => s[k]);
      const nonNull = values.filter((x) => x !== null);
      const objects = nonNull.filter((x) => x && typeof x === 'object' && !Array.isArray(x)) as Record<string, unknown>[];
      const types = new Set(nonNull.filter((x) => !(x && typeof x === 'object' && !Array.isArray(x))).map((x) => typeOf(x, k)));
      if (objects.length) types.add(objectType(objects, k));
      const hasNull = values.length > nonNull.length;
      const optional = present.length < samples.length || (hasNull && opts.optionalNulls);
      if (hasNull && !opts.optionalNulls) types.add('null');
      const t = [...types].join(' | ') || 'null';
      return `  ${opts.readonly ? 'readonly ' : ''}${safeKey(k)}${optional ? '?' : ''}: ${t};`;
    });
    const exp = opts.exported ? 'export ' : '';
    decls.push(opts.declaration === 'interface' ? `${exp}interface ${name} {\n${lines.join('\n')}\n}` : `${exp}type ${name} = {\n${lines.join('\n')}\n};`);
    return name;
  };

  const root = typeOf(value, opts.rootName);
  const rootName = pascal(opts.rootName);
  // A root array or primitive gets an alias; a root object is already declared under the root name
  if (!(value && typeof value === 'object' && !Array.isArray(value))) decls.push(`${opts.exported ? 'export ' : ''}type ${unique(rootName)} = ${root};`);
  return { code: decls.reverse().join('\n\n'), count: decls.length };
}

// ---------- Secrets ----------

export type SecretFormat = 'hex' | 'base64url' | 'base64' | 'alphanumeric' | 'uuid';
const ALNUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/** A random secret from the platform's secure random generator. `bytes` of randomness (UUIDs are always 122 bits). */
export function randomSecret(format: SecretFormat, bytes: number, random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  if (format === 'uuid') {
    const b = random(16);
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }
  if (format === 'alphanumeric') {
    // Characters for the same entropy: bytes × 8 ÷ log2(62); rejection sampling keeps every character equally likely
    const length = Math.ceil((bytes * 8) / Math.log2(62));
    let out = '';
    while (out.length < length) {
      for (const x of random(length * 2)) {
        if (x < 248 && out.length < length) out += ALNUM[x % 62];
      }
    }
    return out;
  }
  const b = random(bytes);
  if (format === 'hex') return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  const b64 = btoa(String.fromCharCode(...b));
  return format === 'base64' ? b64 : b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export const secretBits = (format: SecretFormat, bytes: number) => (format === 'uuid' ? 122 : format === 'alphanumeric' ? Math.floor(Math.ceil((bytes * 8) / Math.log2(62)) * Math.log2(62)) : bytes * 8);

// ---------- Time zones ----------

/** Cities and abbreviations people type, mapped to IANA zones. Abbreviations are ambiguous, so only common ones are listed. */
export const ZONE_ALIASES: Record<string, string> = {
  utc: 'UTC', gmt: 'UTC', z: 'UTC',
  ist: 'Asia/Kolkata', india: 'Asia/Kolkata', mumbai: 'Asia/Kolkata', delhi: 'Asia/Kolkata', 'new delhi': 'Asia/Kolkata', bangalore: 'Asia/Kolkata', bengaluru: 'Asia/Kolkata', hyderabad: 'Asia/Kolkata', chennai: 'Asia/Kolkata', kolkata: 'Asia/Kolkata', pune: 'Asia/Kolkata',
  est: 'America/New_York', edt: 'America/New_York', et: 'America/New_York', eastern: 'America/New_York', 'new york': 'America/New_York', nyc: 'America/New_York', boston: 'America/New_York', miami: 'America/New_York', washington: 'America/New_York', toronto: 'America/Toronto',
  cst: 'America/Chicago', cdt: 'America/Chicago', central: 'America/Chicago', chicago: 'America/Chicago', dallas: 'America/Chicago', houston: 'America/Chicago',
  mst: 'America/Denver', mdt: 'America/Denver', mountain: 'America/Denver', denver: 'America/Denver', phoenix: 'America/Phoenix',
  pst: 'America/Los_Angeles', pdt: 'America/Los_Angeles', pt: 'America/Los_Angeles', pacific: 'America/Los_Angeles', 'los angeles': 'America/Los_Angeles', la: 'America/Los_Angeles', 'san francisco': 'America/Los_Angeles', seattle: 'America/Los_Angeles', vancouver: 'America/Vancouver',
  bst: 'Europe/London', uk: 'Europe/London', london: 'Europe/London', dublin: 'Europe/Dublin',
  cet: 'Europe/Paris', cest: 'Europe/Paris', paris: 'Europe/Paris', berlin: 'Europe/Berlin', frankfurt: 'Europe/Berlin', amsterdam: 'Europe/Amsterdam', madrid: 'Europe/Madrid', rome: 'Europe/Rome', zurich: 'Europe/Zurich', stockholm: 'Europe/Stockholm', istanbul: 'Europe/Istanbul', moscow: 'Europe/Moscow',
  gst: 'Asia/Dubai', uae: 'Asia/Dubai', dubai: 'Asia/Dubai', 'abu dhabi': 'Asia/Dubai', riyadh: 'Asia/Riyadh', jeddah: 'Asia/Riyadh', saudi: 'Asia/Riyadh', bahrain: 'Asia/Bahrain', manama: 'Asia/Bahrain', doha: 'Asia/Qatar', qatar: 'Asia/Qatar', kuwait: 'Asia/Kuwait', muscat: 'Asia/Muscat', oman: 'Asia/Muscat', cairo: 'Africa/Cairo', tehran: 'Asia/Tehran',
  pkt: 'Asia/Karachi', karachi: 'Asia/Karachi', lahore: 'Asia/Karachi', islamabad: 'Asia/Karachi', dhaka: 'Asia/Dhaka', kathmandu: 'Asia/Kathmandu', colombo: 'Asia/Colombo',
  sgt: 'Asia/Singapore', singapore: 'Asia/Singapore', 'kuala lumpur': 'Asia/Kuala_Lumpur', jakarta: 'Asia/Jakarta', bangkok: 'Asia/Bangkok', manila: 'Asia/Manila', 'hong kong': 'Asia/Hong_Kong', hkt: 'Asia/Hong_Kong', beijing: 'Asia/Shanghai', shanghai: 'Asia/Shanghai', china: 'Asia/Shanghai',
  jst: 'Asia/Tokyo', tokyo: 'Asia/Tokyo', japan: 'Asia/Tokyo', kst: 'Asia/Seoul', seoul: 'Asia/Seoul',
  aest: 'Australia/Sydney', aedt: 'Australia/Sydney', sydney: 'Australia/Sydney', melbourne: 'Australia/Melbourne', brisbane: 'Australia/Brisbane', perth: 'Australia/Perth', nzst: 'Pacific/Auckland', auckland: 'Pacific/Auckland',
  johannesburg: 'Africa/Johannesburg', lagos: 'Africa/Lagos', nairobi: 'Africa/Nairobi', 'sao paulo': 'America/Sao_Paulo', 'mexico city': 'America/Mexico_City', 'buenos aires': 'America/Argentina/Buenos_Aires',
};

const validZone = (z: string) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: z });
    return true;
  } catch {
    return false;
  }
};

/** An IANA zone from a zone name, city or common abbreviation, or null */
export function resolveZone(input: string): string | null {
  const s = input.trim();
  if (!s) return null;
  const alias = ZONE_ALIASES[s.toLowerCase()];
  if (alias) return alias;
  const guess = s.replace(/\s+/g, '_');
  if (validZone(guess)) {
    // Normalise the case the way the browser spells it ("asia/kolkata" -> "Asia/Kolkata")
    return new Intl.DateTimeFormat('en-US', { timeZone: guess }).resolvedOptions().timeZone;
  }
  return null;
}

/** Minutes the zone is ahead of UTC at a given instant */
export function zoneOffsetMinutes(zone: string, utcMs: number): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
      .formatToParts(new Date(utcMs))
      .filter((p) => p.type !== 'literal')
      .map((p) => [p.type, Number(p.value)])
  );
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return Math.round((asUtc - Math.floor(utcMs / 1000) * 1000) / 60000);
}

/** The UTC instant of a wall-clock time ("2026-03-08T02:30") in a zone. Times skipped by a DST change move forward. */
export function wallTimeToUtc(local: string, zone: string): number {
  const m = local.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  if (!m) throw new Error('Enter a date and time');
  const naive = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  let utc = naive - zoneOffsetMinutes(zone, naive) * 60000;
  // A second pass settles times near a DST change
  utc = naive - zoneOffsetMinutes(zone, utc) * 60000;
  return utc;
}

export const formatOffset = (minutes: number) => `UTC${minutes < 0 ? '−' : '+'}${String(Math.floor(Math.abs(minutes) / 60)).padStart(2, '0')}:${String(Math.abs(minutes) % 60).padStart(2, '0')}`;

/** Calendar date (YYYY-MM-DD) of an instant in a zone */
export const dateIn = (zone: string, utcMs: number) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(utcMs));

// ---------- Colour contrast (WCAG 2.2) ----------

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** #rgb, #rrggbb, rgb(…) or a few names to RGB */
export function parseColour(input: string): Rgb | null {
  const s = input.trim().toLowerCase();
  const named: Record<string, string> = { white: '#ffffff', black: '#000000', red: '#ff0000', green: '#008000', blue: '#0000ff', gray: '#808080', grey: '#808080', yellow: '#ffff00', orange: '#ffa500', purple: '#800080', navy: '#000080', teal: '#008080' };
  const hex = (named[s] ?? s).match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (hex) {
    const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join('') : hex[1];
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4), 16) };
  }
  const rgb = s.match(/^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})/);
  if (rgb && [rgb[1], rgb[2], rgb[3]].every((x) => +x <= 255)) return { r: +rgb[1], g: +rgb[2], b: +rgb[3] };
  return null;
}

export const toHex = ({ r, g, b }: Rgb) => `#${[r, g, b].map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')}`.toUpperCase();

export function luminance({ r, g, b }: Rgb) {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrastRatio(a: Rgb, b: Rgb) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** The closest shade of `fg` (same hue, darker or lighter) that reaches `target` against `bg`, or null if none does */
export function nearestPassing(fg: Rgb, bg: Rgb, target: number): Rgb | null {
  if (contrastRatio(fg, bg) >= target) return fg;
  const towards = (end: number) => {
    // Binary search the smallest mix with black/white that passes
    let lo = 0;
    let hi = 1;
    const mix = (t: number): Rgb => ({ r: fg.r + (end - fg.r) * t, g: fg.g + (end - fg.g) * t, b: fg.b + (end - fg.b) * t });
    if (contrastRatio(mix(1), bg) < target) return null;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (contrastRatio(mix(mid), bg) >= target) hi = mid;
      else lo = mid;
    }
    const c = mix(hi);
    const rounded = { r: Math.round(c.r), g: Math.round(c.g), b: Math.round(c.b) };
    // Rounding can land a hair under the target; step once more towards the end colour
    return contrastRatio(rounded, bg) >= target ? rounded : mix(Math.min(1, hi + 0.01));
  };
  const options = [towards(0), towards(255)].filter((c): c is Rgb => !!c);
  if (!options.length) return null;
  const dist = (c: Rgb) => (c.r - fg.r) ** 2 + (c.g - fg.g) ** 2 + (c.b - fg.b) ** 2;
  const best = options.sort((x, y) => dist(x) - dist(y))[0];
  return { r: Math.round(best.r), g: Math.round(best.g), b: Math.round(best.b) };
}

// ---------- HTML helpers for generators ----------

export const escapeAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Rough pixel width of a title in Google results (~600px shown) */
export function titlePixels(s: string): number {
  let w = 0;
  for (const ch of s) w += /[ilIj.,:;'|!]/.test(ch) ? 5 : /[mwMW]/.test(ch) ? 15 : /[A-Z]/.test(ch) ? 12 : /\s/.test(ch) ? 5 : 10;
  return w;
}

// ---------- Date and time ----------

/** "2026-11-13T09:30" as a UTC-based timestamp, treating the wall time as-is (no time zone or DST) */
export function parseWallTime(s: string): number {
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/);
  if (!m) throw new Error('Enter a date and time');
  const ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0));
  if (new Date(ms).getUTCDate() !== +m[3]) throw new Error('That date does not exist');
  return ms;
}

export const formatWallTime = (ms: number) =>
  new Date(ms).toLocaleString('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** Adds calendar months like a person would: 31 Jan + 1 month = 28/29 Feb */
export function addMonths(ms: number, months: number): number {
  const d = new Date(ms);
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1, d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d.getUTCDate(), lastDay));
  return target.getTime();
}

/** Whole years, months, days, hours and minutes from a to b (a <= b) */
export function breakdown(a: number, b: number) {
  let years = new Date(b).getUTCFullYear() - new Date(a).getUTCFullYear();
  if (addMonths(a, years * 12) > b) years--;
  let cursor = addMonths(a, years * 12);
  let months = 0;
  while (addMonths(cursor, 1) <= b) {
    cursor = addMonths(cursor, 1);
    months++;
  }
  let rest = b - cursor;
  const days = Math.floor(rest / 86_400_000);
  rest -= days * 86_400_000;
  const hours = Math.floor(rest / 3_600_000);
  rest -= hours * 3_600_000;
  const minutes = Math.floor(rest / 60_000);
  return { years, months, days, hours, minutes };
}

/** Monday-Friday days from a's date up to (not including) b's date */
export function weekdaysBetween(a: number, b: number): number {
  const day = 86_400_000;
  const start = Math.floor(a / day);
  const end = Math.floor(b / day);
  let count = 0;
  for (let d = start; d < end; d++) {
    const w = new Date(d * day).getUTCDay();
    if (w !== 0 && w !== 6) count++;
  }
  return count;
}

// ---------- Overtime ----------

export interface OvertimeInput {
  rate: number;
  regularHours: number;
  hoursWorked: number;
  multiplier: number;
  /** Hours beyond this (in the same period) are paid at doubleMultiplier; 0 turns it off */
  doubleAfter: number;
  doubleMultiplier: number;
}

export function overtimePay(o: OvertimeInput) {
  const regular = Math.min(o.hoursWorked, o.regularHours);
  const extra = Math.max(0, o.hoursWorked - o.regularHours);
  const doubleHours = o.doubleAfter > o.regularHours ? Math.max(0, o.hoursWorked - o.doubleAfter) : 0;
  const otHours = extra - doubleHours;
  const regularPay = regular * o.rate;
  const otPay = otHours * o.rate * o.multiplier;
  const doublePay = doubleHours * o.rate * o.doubleMultiplier;
  const total = regularPay + otPay + doublePay;
  return { regular, otHours, doubleHours, regularPay, otPay, doublePay, total, effectiveRate: o.hoursWorked ? total / o.hoursWorked : 0 };
}
