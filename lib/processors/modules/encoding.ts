import { z } from 'zod';
import he from 'he';
import { defineProcessor, ProcessorMap, ToolError, text, bool } from '../define';

/**
 * Encoding, Text & Unicode tools. Pure functions - safe in the browser and on the server.
 */

// ---------- UTF-8 helpers ----------

const utf8Encode = (s: string) => new TextEncoder().encode(s);

function utf8Decode(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new ToolError('The decoded bytes are not valid UTF-8 text', 'INVALID_UTF8');
  }
}

// ---------- Base64 ----------

export function toBase64(s: string, urlSafe = false): string {
  const bytes = utf8Encode(s);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  const b64 = btoa(binary);
  return urlSafe ? b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : b64;
}

export function fromBase64(s: string): string {
  let clean = s.replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) {
    throw new ToolError('Input contains characters that are not valid Base64', 'INVALID_BASE64');
  }
  clean += '='.repeat((4 - (clean.length % 4)) % 4);
  const binary = atob(clean);
  return utf8Decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
}

// ---------- Binary ----------

export function textToBinary(s: string, separator = ' '): string {
  return Array.from(utf8Encode(s), (b) => b.toString(2).padStart(8, '0')).join(separator);
}

export function binaryToText(s: string): string {
  const bits = s.replace(/[^01]/g, '');
  if (!bits.length) throw new ToolError('Input contains no binary digits (0 and 1)', 'INVALID_BINARY');
  if (bits.length % 8 !== 0) {
    throw new ToolError(`Binary length (${bits.length} bits) is not a multiple of 8`, 'INVALID_BINARY');
  }
  const bytes = new Uint8Array(bits.length / 8);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  return utf8Decode(bytes);
}

// ---------- ROT13 ----------

export function rot13(s: string): string {
  return s.replace(/[a-z]/gi, (c) => {
    const base = c <= 'Z' ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
  });
}

// Punycode and look-alike detection live in lib/punycode (shared with the URL tools)
export { punycodeEncodeLabel, punycodeDecodeLabel, domainToAscii, domainToUnicode, mixedScriptLabels } from '@/lib/punycode';
import { domainToAscii, domainToUnicode, mixedScriptLabels } from '@/lib/punycode';

// ---------- Quoted-printable (RFC 2045) ----------

export function quotedPrintableEncode(s: string): string {
  return s
    .split(/\r?\n/)
    .map((line) => {
      let encoded = '';
      const bytes = utf8Encode(line);
      bytes.forEach((b, i) => {
        const isLast = i === bytes.length - 1;
        const literal = (b >= 33 && b <= 126 && b !== 61) || ((b === 32 || b === 9) && !isLast);
        encoded += literal ? String.fromCharCode(b) : '=' + b.toString(16).toUpperCase().padStart(2, '0');
      });
      // Soft line breaks keep lines at most 76 characters, never splitting an =XX escape
      const out: string[] = [];
      while (encoded.length > 76) {
        let cut = 75;
        if (encoded[cut - 1] === '=') cut -= 1;
        else if (encoded[cut - 2] === '=') cut -= 2;
        out.push(encoded.slice(0, cut) + '=');
        encoded = encoded.slice(cut);
      }
      out.push(encoded);
      return out.join('\r\n');
    })
    .join('\r\n');
}

export function quotedPrintableDecode(s: string): string {
  const joined = s.replace(/=\r?\n/g, '');
  const bytes: number[] = [];
  for (let i = 0; i < joined.length; i++) {
    const c = joined[i];
    if (c === '=' && /^[0-9A-Fa-f]{2}$/.test(joined.slice(i + 1, i + 3))) {
      bytes.push(parseInt(joined.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(...utf8Encode(c));
    }
  }
  return utf8Decode(new Uint8Array(bytes));
}

// ---------- Base64 bytes & file detection ----------

/** Decode Base64 (standard, URL-safe or a data: URL) to raw bytes */
export function base64ToBytes(input: string): { bytes: Uint8Array; mime?: string } {
  let s = input.trim();
  let mime: string | undefined;
  const dataUrl = s.match(/^data:([^;,]+)?(?:;[^,]*)?;base64,/i);
  if (dataUrl) {
    mime = dataUrl[1];
    s = s.slice(dataUrl[0].length);
  }
  let clean = s.replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) {
    throw new ToolError('Input contains characters that are not valid Base64', 'INVALID_BASE64');
  }
  if (clean.length % 4 === 1) throw new ToolError('Base64 input has an invalid length - part of it may be missing', 'INVALID_BASE64');
  clean += '='.repeat((4 - (clean.length % 4)) % 4);
  const binary = atob(clean);
  return { bytes: Uint8Array.from(binary, (c) => c.charCodeAt(0)), mime };
}

const SIGNATURES: [number[], string, string][] = [
  [[0x89, 0x50, 0x4e, 0x47], 'image/png', 'PNG image'],
  [[0xff, 0xd8, 0xff], 'image/jpeg', 'JPEG image'],
  [[0x47, 0x49, 0x46, 0x38], 'image/gif', 'GIF image'],
  [[0x52, 0x49, 0x46, 0x46], 'image/webp', 'WebP image'],
  [[0x25, 0x50, 0x44, 0x46], 'application/pdf', 'PDF document'],
  [[0x50, 0x4b, 0x03, 0x04], 'application/zip', 'ZIP archive (or DOCX/XLSX)'],
  [[0x1f, 0x8b], 'application/gzip', 'GZIP archive'],
  [[0x00, 0x00, 0x01, 0x00], 'image/x-icon', 'ICO icon'],
];

export function detectFileType(bytes: Uint8Array): { mime: string; label: string } | null {
  for (const [sig, mime, label] of SIGNATURES) {
    if (sig.every((b, i) => bytes[i] === b)) {
      // RIFF is also used by WAV/AVI; WebP has "WEBP" at offset 8
      if (mime === 'image/webp' && String.fromCharCode(...bytes.slice(8, 12)) !== 'WEBP') continue;
      return { mime, label };
    }
  }
  return null;
}

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(' ');

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

const wrapLines = (s: string, width: number) => (width > 0 ? (s.match(new RegExp(`.{1,${width}}`, 'g')) ?? []).join('\n') : s);

function formatBytes(n: number): string {
  return n < 1024 ? `${n} bytes` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(2)} MB`;
}

/** Decode Base64 to text, or describe binary content (with an image preview where possible) */
function decodeBase64Output(input: string) {
  const { bytes, mime } = base64ToBytes(input);
  // Known file signatures win, even when the first bytes happen to be readable (e.g. "%PDF-1.4")
  const signature = detectFileType(bytes);
  try {
    if (signature) throw new Error('file');
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    // Control characters (other than whitespace) mean it is probably binary after all
    if (!/[\x00-\x08\x0E-\x1F]/.test(text)) {
      return { result: text, stats: { 'Decoded size': formatBytes(bytes.length), Characters: Array.from(text).length } };
    }
  } catch {
    // not UTF-8 text
  }
  const type = signature ?? (mime ? { mime, label: mime } : null);
  const isImage = type?.mime.startsWith('image/');
  return {
    result: `Binary data${type ? ` (${type.label})` : ''}, ${formatBytes(bytes.length)}. First bytes (hex):\n${hex(bytes.slice(0, 64))}`,
    stats: { 'Content type': type?.label ?? 'Unknown binary data', 'Decoded size': formatBytes(bytes.length) },
    images: isImage ? [{ url: `data:${type!.mime};base64,${bytesToBase64(bytes)}`, label: `Decoded ${type!.label}` }] : undefined,
  };
}

// ---------- ROT variants ----------

export function rotate(s: string, variant: 'rot13' | 'rot18' | 'rot47'): string {
  if (variant === 'rot47') {
    return s.replace(/[!-~]/g, (c) => String.fromCharCode(33 + ((c.charCodeAt(0) - 33 + 47) % 94)));
  }
  const letters = rot13(s);
  return variant === 'rot18' ? letters.replace(/\d/g, (d) => String((Number(d) + 5) % 10)) : letters;
}

// ---------- Domains inside URLs and emails ----------

/** Apply a conversion to just the domain part of a URL, email address or bare domain */
function convertHostPart(line: string, convert: (domain: string) => string): string {
  const url = line.match(/^([a-z][a-z0-9+.-]*:\/\/)([^/:?#]+)(.*)$/i);
  if (url) return url[1] + convert(url[2]) + url[3];
  const email = line.match(/^([^@\s]+@)(.+)$/);
  if (email) return email[1] + convert(email[2]);
  return convert(line);
}

// ---------- RFC 2047 encoded words (email headers) ----------

export function encodeHeaderWord(text: string): string {
  // Q-encoding: printable ASCII stays, space becomes _, everything else =XX; keep each word under 75 chars
  const words: string[] = [];
  let current = '';
  for (const ch of Array.from(text)) {
    const encoded =
      ch === ' ' ? '_' : /[A-Za-z0-9!*+\-/]/.test(ch) ? ch : Array.from(utf8Encode(ch), (b) => '=' + b.toString(16).toUpperCase().padStart(2, '0')).join('');
    if (current.length + encoded.length > 63) {
      words.push(current);
      current = '';
    }
    current += encoded;
  }
  words.push(current);
  return words.map((w) => `=?UTF-8?Q?${w}?=`).join('\r\n ');
}

export function decodeHeaderWords(text: string): string {
  // Whitespace between adjacent encoded words is not part of the text
  return text
    .replace(/(\?=)\s+(=\?)/g, '$1$2')
    .replace(/=\?([^?]+)\?([QqBb])\?([^?]*)\?=/g, (_, charset: string, enc: string, data: string) => {
      let bytes: Uint8Array;
      if (enc.toUpperCase() === 'B') {
        bytes = base64ToBytes(data).bytes;
      } else {
        const raw = data.replace(/_/g, ' ');
        const out: number[] = [];
        for (let i = 0; i < raw.length; i++) {
          if (raw[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(raw.slice(i + 1, i + 3))) {
            out.push(parseInt(raw.slice(i + 1, i + 3), 16));
            i += 2;
          } else out.push(raw.charCodeAt(i));
        }
        bytes = new Uint8Array(out);
      }
      try {
        return new TextDecoder(charset.toLowerCase()).decode(bytes);
      } catch {
        throw new ToolError(`Unsupported character set "${charset}"`, 'UNSUPPORTED_CHARSET');
      }
    });
}

// ---------- URL helpers ----------

function decodeUrl(text: string, plusAsSpace: boolean, allLevels: boolean) {
  let current = text;
  let levels = 0;
  for (let i = 0; i < (allLevels ? 5 : 1); i++) {
    if (!/%[0-9A-Fa-f]{2}|\+/.test(current)) break;
    let next: string;
    try {
      next = decodeURIComponent(plusAsSpace ? current.replace(/\+/g, ' ') : current);
    } catch {
      throw new ToolError('Input contains a malformed % escape sequence (a % not followed by two hex digits)', 'INVALID_URL_ENCODING');
    }
    if (next === current) break;
    current = next;
    levels++;
  }
  return { decoded: current, levels };
}

/**
 * Query parameters as a table. The raw (still encoded) query is split on & and = first, and
 * each key/value decoded afterwards - otherwise an encoded "&" inside a value would split it.
 */
function queryTable(raw: string, plusAsSpace: boolean) {
  // A URL that was itself fully encoded (https%3A%2F%2F...) has no literal "?" until decoded once
  let source = raw;
  if (!/\?/.test(source) && /%3F/i.test(source)) {
    try {
      source = decodeURIComponent(source);
    } catch {
      return undefined;
    }
  }
  const q = source.match(/\?([^#\s]*)/)?.[1];
  if (!q) return undefined;
  const decodePart = (part: string) => {
    try {
      return decodeUrl(part, plusAsSpace, true).decoded;
    } catch {
      return part;
    }
  };
  const rows = q.split('&').filter(Boolean).map((pair) => {
    const i = pair.indexOf('=');
    return i < 0 ? [decodePart(pair), ''] : [decodePart(pair.slice(0, i)), decodePart(pair.slice(i + 1))];
  });
  return rows.length ? { headers: ['Parameter', 'Value'], rows } : undefined;
}

function encodeUrl(text: string, mode: 'component' | 'full', spaceAsPlus: boolean, perLine: boolean) {
  const enc = (s: string) => {
    const e = mode === 'full' ? encodeURI(s) : encodeURIComponent(s);
    return spaceAsPlus ? e.replace(/%20/g, '+') : e;
  };
  return perLine ? text.split(/\r?\n/).map(enc).join('\n') : enc(text);
}

// ---------- Characters ----------

function characterTable(text: string) {
  const chars = Array.from(text);
  const rows = chars.slice(0, 200).map((c) => {
    const bytes = utf8Encode(c);
    return [
      c === ' ' ? '(space)' : c === '\n' ? '(new line)' : c === '\t' ? '(tab)' : c,
      'U+' + c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0'),
      Array.from(bytes, (b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' '),
      Array.from(bytes, (b) => b.toString(2).padStart(8, '0')).join(' '),
    ];
  });
  return { headers: ['Character', 'Code point', 'UTF-8 bytes (hex)', 'Binary'], rows };
}

// ---------- Hex, decimal character codes and number bases ----------

/** Text to hex bytes (UTF-8), with an optional prefix per byte */
export function textToHex(s: string, opts: { separator: string; prefix: '' | '0x' | '\\x' | '%'; upper: boolean }): string {
  return Array.from(utf8Encode(s), (b) => {
    const h = b.toString(16).padStart(2, '0');
    return `${opts.prefix}${opts.upper ? h.toUpperCase() : h}`;
  }).join(opts.separator);
}

/** Hex to text. Spaces, colons, commas and 0x, \x or % prefixes are ignored; invalid UTF-8 falls back to Latin-1 */
export function hexToText(s: string): { text: string; encoding: 'UTF-8' | 'Latin-1 (ISO-8859-1)'; bytes: number } {
  const clean = s.replace(/0x|\\x|%/gi, '').replace(/[\s:,;-]/g, '');
  if (!clean) throw new ToolError('Input contains no hex digits', 'INVALID_HEX');
  const bad = clean.match(/[^0-9a-f]/i);
  if (bad) throw new ToolError(`"${bad[0]}" is not a hex digit - only 0-9 and A-F are allowed`, 'INVALID_HEX');
  if (clean.length % 2) throw new ToolError(`Hex needs two digits per byte, but ${clean.length} digits were found - one is missing or extra`, 'INVALID_HEX');
  const bytes = Uint8Array.from({ length: clean.length / 2 }, (_, i) => parseInt(clean.slice(i * 2, i * 2 + 2), 16));
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), encoding: 'UTF-8', bytes: bytes.length };
  } catch {
    return { text: String.fromCharCode(...bytes), encoding: 'Latin-1 (ISO-8859-1)', bytes: bytes.length };
  }
}

/** Text to decimal character codes: Unicode code points (é = 233) or UTF-8 bytes (é = 195 169) */
export function textToCodes(s: string, mode: 'codepoint' | 'utf8', separator: string): string {
  const codes = mode === 'utf8' ? Array.from(utf8Encode(s)) : Array.from(s, (c) => c.codePointAt(0)!);
  return codes.join(separator);
}

/** Decimal character codes to text: read as UTF-8 bytes when they form valid UTF-8, otherwise as Unicode code points */
export function codesToText(s: string): { text: string; read: 'ASCII' | 'UTF-8 bytes' | 'Unicode code points'; count: number } {
  const parts = s.split(/[^\d]+/).filter(Boolean);
  if (!parts.length) throw new ToolError('Enter numbers separated by spaces or commas, e.g. 72 101 108 108 111', 'INVALID_CODES');
  const nums = parts.map(Number);
  const bad = nums.find((n) => n > 0x10ffff || (n >= 0xd800 && n <= 0xdfff));
  if (bad !== undefined) throw new ToolError(`${bad} is not a valid character code (the maximum is 1114111)`, 'INVALID_CODES');
  if (nums.every((n) => n < 128)) return { text: String.fromCharCode(...nums), read: 'ASCII', count: nums.length };
  if (nums.every((n) => n < 256)) {
    try {
      return { text: new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(nums)), read: 'UTF-8 bytes', count: nums.length };
    } catch {
      // not UTF-8: treat as code points (Latin-1 range)
    }
  }
  return { text: String.fromCodePoint(...nums), read: 'Unicode code points', count: nums.length };
}

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';
const PREFIX_BASE: Record<string, number> = { '0x': 16, '0b': 2, '0o': 8 };

/** Parses a whole number in any base from 2 to 36 ("auto" reads 0x, 0b and 0o prefixes), as a BigInt */
export function parseInBase(raw: string, base: number | 'auto'): { value: bigint; base: number } {
  let s = raw.trim().replace(/[\s_]/g, '');
  const negative = s.startsWith('-');
  s = s.replace(/^[-+]/, '');
  const prefix = s.slice(0, 2).toLowerCase();
  let b = base;
  if (PREFIX_BASE[prefix] && (base === 'auto' || base === PREFIX_BASE[prefix])) {
    b = PREFIX_BASE[prefix];
    s = s.slice(2);
  }
  if (b === 'auto') {
    if (/[a-z]/i.test(s)) throw new ToolError(`"${raw.trim()}" contains letters - choose Hexadecimal (or add 0x) to read it as hex`, 'INVALID_NUMBER');
    b = 10;
  }
  if (b === 10) s = s.replace(/,/g, '');
  if (!s) throw new ToolError(`"${raw.trim()}" is not a number`, 'INVALID_NUMBER');
  if (s.includes('.')) throw new ToolError('Only whole numbers are supported (no decimal point)', 'INVALID_NUMBER');
  let value = 0n;
  const big = BigInt(b);
  for (const ch of s.toLowerCase()) {
    const d = DIGITS.indexOf(ch);
    if (d < 0 || d >= b) throw new ToolError(`"${ch}" is not a valid digit in base ${b}${b === 2 ? ' (binary uses only 0 and 1)' : b === 8 ? ' (octal uses 0-7)' : ''}`, 'INVALID_NUMBER');
    value = value * big + BigInt(d);
  }
  return { value: negative ? -value : value, base: b };
}

export function formatInBase(v: bigint, base: number, upper = true): string {
  const out = (v < 0n ? -v : v).toString(base);
  return `${v < 0n ? '-' : ''}${upper ? out.toUpperCase() : out}`;
}

/** Two's complement bit pattern of a negative number in a fixed width */
export function twosComplement(v: bigint, bits: number): bigint {
  const min = -(1n << BigInt(bits - 1));
  const max = (1n << BigInt(bits)) - 1n;
  if (v < min || v > max) throw new ToolError(`${v} does not fit in ${bits} bits`, 'OUT_OF_RANGE');
  return v < 0n ? (1n << BigInt(bits)) + v : v;
}

/** Groups digits from the right: 11010110 -> 1101 0110 */
export const groupDigits = (s: string, size: number) => {
  const sign = s.startsWith('-') ? '-' : '';
  const digits = sign ? s.slice(1) : s;
  const head = digits.length % size;
  const groups = head ? [digits.slice(0, head)] : [];
  for (let i = head; i < digits.length; i += size) groups.push(digits.slice(i, i + size));
  return sign + groups.join(' ');
};

function fitsIn(v: bigint): string {
  for (const bits of [8, 16, 32, 64]) {
    const max = (1n << BigInt(bits)) - 1n;
    const smin = -(1n << BigInt(bits - 1));
    const smax = (1n << BigInt(bits - 1)) - 1n;
    if (v >= 0n && v <= max) return `${bits}-bit${v > smax ? ' (unsigned only)' : ''}`;
    if (v < 0n && v >= smin) return `${bits}-bit signed`;
  }
  return 'More than 64 bits';
}

// ---------- Processors ----------

const result = (value: string) => ({ result: value });
const entityCount = (s: string) => (s.match(/&(#\d+|#x[0-9a-f]+|\w+);/gi) ?? []).length;

const sizeStats = (input: string, output: string) => ({
  'Input size': formatBytes(utf8Encode(input).length),
  'Output size': formatBytes(utf8Encode(output).length),
});

const base64Encode = (o: { text: string; urlSafe: boolean; wrap: number }) => {
  const out = wrapLines(toBase64(o.text, o.urlSafe), o.wrap);
  const ratio = Math.round((utf8Encode(out.replace(/\n/g, '')).length / Math.max(1, utf8Encode(o.text).length)) * 100);
  return { result: out, stats: { ...sizeStats(o.text, out), 'Size change': `${ratio}% of the original` } };
};

const wrapOption = z.coerce.number().int().min(0).max(1000).optional().default(0);
const rotVariant = z.enum(['rot13', 'rot18', 'rot47']).optional().default('rot13');

export const processors: ProcessorMap = {
  // Combined tools (encode or decode)
  'base64-encode-decode': defineProcessor(
    z.object({ text: text(), operation: z.enum(['encode', 'decode']).optional().default('encode'), urlSafe: bool(false), wrap: wrapOption }),
    (o) => (o.operation === 'encode' ? base64Encode(o) : decodeBase64Output(o.text))
  ),
  'url-encoder-decoder': defineProcessor(
    z.object({
      text: text(),
      operation: z.enum(['encode', 'decode']).optional().default('encode'),
      mode: z.enum(['component', 'full']).optional().default('component'),
      spaceAsPlus: bool(false),
      decodeAll: bool(true),
    }),
    (o) => {
      if (o.operation === 'encode') return result(encodeUrl(o.text, o.mode, o.spaceAsPlus, false));
      const { decoded, levels } = decodeUrl(o.text, true, o.decodeAll);
      return { result: decoded, stats: { 'Decoding passes': levels }, table: queryTable(o.text, true) };
    }
  ),

  'html-entity-encode': defineProcessor(
    z.object({ text: text(), mode: z.enum(['special', 'named', 'numeric', 'everything']).optional().default('special') }),
    ({ text, mode }) => {
      const out =
        mode === 'special'
          ? he.escape(text)
          : he.encode(text, { useNamedReferences: mode === 'named', encodeEverything: mode === 'everything', allowUnsafeSymbols: false });
      return { result: out, stats: { 'Entities created': entityCount(out), ...sizeStats(text, out) } };
    }
  ),
  'html-entity-decode': defineProcessor(z.object({ text: text(), repeat: bool(true) }), ({ text, repeat }) => {
    let out = text;
    let passes = 0;
    // Double-encoded text (&amp;lt;) needs more than one pass
    do {
      const next = he.decode(out);
      if (next === out) break;
      out = next;
      passes++;
    } while (repeat && passes < 5 && entityCount(out) > 0);
    return { result: out, stats: { 'Entities decoded': entityCount(text), 'Decoding passes': passes } };
  }),

  'url-encoder': defineProcessor(
    z.object({ text: text(), mode: z.enum(['component', 'full']).optional().default('component'), spaceAsPlus: bool(false), perLine: bool(false) }),
    (o) => {
      const out = encodeUrl(o.text, o.mode, o.spaceAsPlus, o.perLine);
      return { result: out, stats: { 'Characters encoded': (out.match(/%[0-9A-F]{2}/g) ?? []).length + (o.spaceAsPlus ? (o.text.match(/ /g) ?? []).length : 0) } };
    }
  ),
  'url-decoder': defineProcessor(z.object({ text: text(), plusAsSpace: bool(true), decodeAll: bool(true) }), (o) => {
    const { decoded, levels } = decodeUrl(o.text, o.plusAsSpace, o.decodeAll);
    return {
      result: decoded,
      stats: { 'Decoding passes': levels > 1 ? `${levels} (input was encoded ${levels} times)` : levels },
      table: queryTable(o.text, o.plusAsSpace),
    };
  }),

  'text-to-binary': defineProcessor(
    z.object({
      text: text(),
      format: z.enum(['binary', 'hex', 'octal', 'decimal']).optional().default('binary'),
      separator: z.enum(['space', 'none', 'newline']).optional().default('space'),
    }),
    ({ text: input, format, separator }) => {
      const sep = { space: ' ', none: '', newline: '\n' }[separator];
      const bytes = Array.from(utf8Encode(input));
      const out =
        format === 'binary'
          ? textToBinary(input, sep)
          : bytes
              .map((b) => (format === 'hex' ? b.toString(16).toUpperCase().padStart(2, '0') : format === 'octal' ? b.toString(8).padStart(3, '0') : String(b)))
              .join(sep === '' && format === 'decimal' ? ' ' : sep);
      return { result: out, stats: { Characters: Array.from(input).length, 'UTF-8 bytes': bytes.length }, table: characterTable(input) };
    }
  ),
  'binary-to-text': defineProcessor(z.object({ text: text('Enter binary digits') }), ({ text: input }) => {
    const out = binaryToText(input.replace(/0b/gi, ' '));
    return { result: out, stats: { Bytes: utf8Encode(out).length, Characters: Array.from(out).length } };
  }),

  'text-to-hex': defineProcessor(
    z.object({
      text: text(),
      separator: z.enum(['space', 'none', 'newline', 'colon', 'comma']).optional().default('space'),
      prefix: z.enum(['none', '0x', 'backslash', 'percent']).optional().default('none'),
      upper: bool(true),
    }),
    (o) => {
      const sep = { space: ' ', none: '', newline: '\n', colon: ':', comma: ', ' }[o.separator];
      const prefix = ({ none: '', '0x': '0x', backslash: '\\x', percent: '%' } as const)[o.prefix];
      const out = textToHex(o.text, { separator: sep, prefix, upper: o.upper });
      return { result: out, stats: { Characters: Array.from(o.text).length, 'UTF-8 bytes': utf8Encode(o.text).length }, table: characterTable(o.text) };
    }
  ),
  'hex-to-text': defineProcessor(z.object({ text: text('Enter hex bytes, e.g. 48 65 6C 6C 6F') }), ({ text: input }) => {
    const r = hexToText(input);
    return {
      result: r.text,
      stats: { Bytes: r.bytes, Characters: Array.from(r.text).length, 'Read as': r.encoding },
      ...(r.encoding !== 'UTF-8' ? { note: 'These bytes are not valid UTF-8, so they were read as Latin-1 (one character per byte). If the text looks wrong, the hex may be binary data rather than text.' } : {}),
    };
  }),
  'text-to-ascii': defineProcessor(
    z.object({
      text: text(),
      mode: z.enum(['codepoint', 'utf8']).optional().default('codepoint'),
      separator: z.enum(['space', 'comma', 'newline']).optional().default('space'),
    }),
    (o) => {
      const out = textToCodes(o.text, o.mode, { space: ' ', comma: ', ', newline: '\n' }[o.separator]);
      const nonAscii = Array.from(o.text).filter((c) => c.codePointAt(0)! > 127).length;
      return {
        result: out,
        stats: { Characters: Array.from(o.text).length, 'Non-ASCII characters': nonAscii },
        table: {
          headers: ['Character', 'Decimal code', 'Hex', 'UTF-8 bytes'],
          rows: Array.from(o.text)
            .slice(0, 200)
            .map((c) => {
              const cp = c.codePointAt(0)!;
              return [c === ' ' ? '(space)' : c === '\n' ? '(new line)' : c === '\t' ? '(tab)' : c, cp, `0x${cp.toString(16).toUpperCase()}`, Array.from(utf8Encode(c)).join(' ')];
            }),
        },
        ...(nonAscii && o.mode === 'codepoint' ? { note: `${nonAscii} character${nonAscii === 1 ? ' is' : 's are'} outside ASCII (above 127), so ${nonAscii === 1 ? 'its code is a' : 'their codes are'} Unicode code point${nonAscii === 1 ? '' : 's'}. Choose "UTF-8 bytes" to get byte values instead.` } : {}),
      };
    }
  ),
  'ascii-to-text': defineProcessor(z.object({ text: text('Enter character codes, e.g. 72 101 108 108 111') }), ({ text: input }) => {
    const r = codesToText(input);
    return { result: r.text, stats: { Codes: r.count, Characters: Array.from(r.text).length, 'Read as': r.read } };
  }),
  'number-base-converter': defineProcessor(
    z.object({
      text: text('Enter a number'),
      fromBase: z.enum(['auto', '2', '8', '10', '16', 'custom']).optional().default('auto'),
      customFrom: z.coerce.number().int().min(2).max(36).optional().default(36),
      toBase: z.enum(['2', '8', '10', '16', 'custom']).optional().default('2'),
      customTo: z.coerce.number().int().min(2).max(36).optional().default(36),
      width: z.enum(['none', '8', '16', '32', '64']).optional().default('none'),
      group: bool(true),
      upper: bool(true),
    }),
    (o) => {
      const lines = o.text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (lines.length > 1000) throw new ToolError('At most 1,000 numbers at a time', 'TOO_MANY');
      const from = o.fromBase === 'auto' ? 'auto' : o.fromBase === 'custom' ? o.customFrom : Number(o.fromBase);
      const to = o.toBase === 'custom' ? o.customTo : Number(o.toBase);
      const bits = o.width === 'none' ? 0 : Number(o.width);
      const show = (v: bigint, base: number, groupSize = 0) => {
        // Negative numbers in binary/hex/octal use two's complement when a bit width is chosen
        const pattern = bits && v < 0n && base !== 10 ? twosComplement(v, bits) : v;
        let out = formatInBase(pattern, base, o.upper);
        if (bits && base === 2 && pattern >= 0n) out = out.padStart(bits, '0');
        if (bits && base === 16 && pattern >= 0n) out = out.padStart(bits / 4, '0');
        return o.group && groupSize ? groupDigits(out, groupSize) : out;
      };
      const extra = ![2, 8, 10, 16].includes(to);
      const rows: (string | number)[][] = [];
      const results: string[] = [];
      let first: bigint | null = null;
      let firstBase = 10;
      for (const line of lines) {
        const { value, base } = parseInBase(line, from);
        if (bits) twosComplement(value, bits);
        if (first === null) {
          first = value;
          firstBase = base;
        }
        results.push(show(value, to, to === 2 ? 4 : to === 16 ? 2 : 0));
        rows.push([line, show(value, 10, 3).replace(/ /g, ','), show(value, 2, 4), show(value, 8, 3), show(value, 16, 2), ...(extra ? [show(value, to)] : [])]);
      }
      const v = first!;
      const magnitude = v < 0n ? -v : v;
      return {
        result: results.join('\n'),
        table: { headers: ['Input', 'Decimal', 'Binary', 'Octal', 'Hex', ...(extra ? [`Base ${to}`] : [])], rows },
        stats: {
          ...(lines.length > 1 ? { Numbers: lines.length } : {}),
          'Read as': `Base ${firstBase}${firstBase === 2 ? ' (binary)' : firstBase === 8 ? ' (octal)' : firstBase === 10 ? ' (decimal)' : firstBase === 16 ? ' (hex)' : ''}`,
          'Bit length': magnitude.toString(2).length,
          'Fits in': fitsIn(v),
        },
      };
    }
  ),
  'text-to-base64': defineProcessor(z.object({ text: text(), urlSafe: bool(false), wrap: wrapOption }), base64Encode),
  'base64-to-text': defineProcessor(z.object({ text: text('Enter Base64 text') }), ({ text }) => decodeBase64Output(text)),

  'rot13-encoder': defineProcessor(z.object({ text: text(), variant: rotVariant }), ({ text, variant }) => result(rotate(text, variant))),
  'rot13-decoder': defineProcessor(z.object({ text: text(), variant: rotVariant }), ({ text, variant }) => result(rotate(text, variant))),

  'unicode-to-punycode': defineProcessor(z.object({ text: text('Enter a domain, URL or email address') }), ({ text }) => {
    const rows = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((line) => {
      const converted = convertHostPart(line, domainToAscii);
      const mixed = mixedScriptLabels(line);
      return [line, converted, mixed.length ? `⚠ Mixes alphabets in "${mixed.join(', ')}" - possible look-alike domain` : converted === line ? 'Already ASCII' : '✓ Converted'];
    });
    return { result: rows.map((r) => r[1]).join('\n'), table: { headers: ['Input', 'Punycode (ASCII)', 'Note'], rows } };
  }),
  'punycode-to-unicode': defineProcessor(z.object({ text: text('Enter a Punycode domain, URL or email address') }), ({ text }) => {
    const rows = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((line) => {
      const converted = convertHostPart(line, domainToUnicode);
      const mixed = mixedScriptLabels(converted);
      return [line, converted, mixed.length ? `⚠ Mixes alphabets in "${mixed.join(', ')}" - possible look-alike domain` : converted === line ? 'No Punycode found' : '✓ Converted'];
    });
    return { result: rows.map((r) => r[1]).join('\n'), table: { headers: ['Input', 'Unicode', 'Note'], rows } };
  }),

  'quoted-printable-encode': defineProcessor(
    z.object({ text: text(), mode: z.enum(['body', 'header']).optional().default('body') }),
    ({ text, mode }) => {
      const out = mode === 'header' ? encodeHeaderWord(text) : quotedPrintableEncode(text);
      return { result: out, stats: sizeStats(text, out) };
    }
  ),
  'quoted-printable-decode': defineProcessor(z.object({ text: text() }), ({ text }) => {
    // Email headers use "encoded words" (=?UTF-8?Q?...?= or ?B?); bodies use plain quoted-printable
    const hasWords = /=\?[^?]+\?[QqBb]\?[^?]*\?=/.test(text);
    const out = hasWords ? decodeHeaderWords(text) : quotedPrintableDecode(text);
    return { result: out, stats: { Format: hasWords ? 'Email header (RFC 2047 encoded words)' : 'Quoted-printable body (RFC 2045)' } };
  }),
};
