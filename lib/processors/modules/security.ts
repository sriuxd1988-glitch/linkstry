import { z } from 'zod';
import { defineProcessor, ProcessorMap, ToolError, text, bool, table, MAX_TEXT } from '../define';
import { md5, toHex } from '../security/hash';
import { WORDS } from '@/lib/wordlist';

/**
 * Security & hashing tools. Everything runs locally - passwords and files are never sent anywhere
 * (the optional breach check sends only the first 5 characters of a SHA-1 hash).
 */

// ---------- Bytes and encodings ----------

const encoder = new TextEncoder();

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** Bytes of a file opened in the browser (passed as a data URL) */
export function dataUrlToBytes(dataUrl: string): Uint8Array {
  const comma = dataUrl.indexOf(',');
  if (!dataUrl.startsWith('data:') || comma === -1) throw new ToolError('Could not read the file', 'INVALID_FILE');
  const bin = atob(dataUrl.slice(comma + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

const formatSize = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(2)} MB` : n >= 1024 ? `${(n / 1024).toFixed(1)} KB` : `${n} bytes`);

// ---------- Hashing ----------

let crcTable: Uint32Array | null = null;

export function crc32(bytes: Uint8Array): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** HMAC-MD5 (RFC 2104); Web Crypto only offers HMAC with the SHA family */
function hmacMd5(key: Uint8Array, message: Uint8Array): Uint8Array {
  let k = key.length > 64 ? hexToBytes(md5(key)) : key;
  const padded = new Uint8Array(64);
  padded.set(k);
  k = padded;
  const inner = new Uint8Array(64 + message.length);
  const outer = new Uint8Array(64 + 16);
  for (let i = 0; i < 64; i++) {
    inner[i] = k[i] ^ 0x36;
    outer[i] = k[i] ^ 0x5c;
  }
  inner.set(message, 64);
  outer.set(hexToBytes(md5(inner)), 64);
  return hexToBytes(md5(outer));
}

export type HashAlgorithm = 'MD5' | 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512' | 'CRC32';

export async function hashBytes(alg: HashAlgorithm, bytes: Uint8Array, key?: Uint8Array): Promise<Uint8Array> {
  if (alg === 'CRC32') {
    const out = new Uint8Array(4);
    new DataView(out.buffer).setUint32(0, crc32(bytes));
    return out;
  }
  if (alg === 'MD5') return key ? hmacMd5(key, bytes) : hexToBytes(md5(bytes));
  const subtle = globalThis.crypto.subtle;
  if (key) {
    const cryptoKey = await subtle.importKey('raw', key as BufferSource, { name: 'HMAC', hash: alg }, false, ['sign']);
    return new Uint8Array(await subtle.sign('HMAC', cryptoKey, bytes as BufferSource));
  }
  return new Uint8Array(await subtle.digest(alg, bytes as BufferSource));
}

type HashFormat = 'hex' | 'HEX' | 'base64';
const formatHash = (bytes: Uint8Array, f: HashFormat) => (f === 'base64' ? toBase64(bytes) : f === 'HEX' ? toHex(bytes).toUpperCase() : toHex(bytes));

const SECURITY_NOTE: Record<HashAlgorithm, string> = {
  MD5: '✗ Broken - checksums only',
  'SHA-1': '✗ Broken - legacy use only',
  'SHA-256': '✓ Secure',
  'SHA-384': '✓ Secure',
  'SHA-512': '✓ Secure',
  CRC32: 'Error detection only',
};

/**
 * Which computed hash an expected value matches. Accepts hex in any case, base64,
 * and prefixes such as "sha256:" or "SHA256=" copied from download pages.
 */
export function matchExpected(expected: string, hashes: { alg: string; bytes: Uint8Array }[]): string | null {
  const value = expected.trim().replace(/^[a-z0-9-]+\s*[:=]\s*/i, '').replace(/\s+/g, '');
  if (!value) return null;
  for (const h of hashes) {
    if (/^[0-9a-f]+$/i.test(value) ? toHex(h.bytes) === value.toLowerCase() : toBase64(h.bytes).replace(/=+$/, '') === value.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '')) return h.alg;
  }
  return null;
}

const hashInput = {
  text: z.string().max(MAX_TEXT).optional().default(''),
  fileData: z.string().optional(),
  fileName: z.string().optional(),
  format: z.enum(['hex', 'HEX', 'base64']).optional().default('hex'),
  expected: z.string().trim().max(500).optional().default(''),
};

function readInput(o: { text: string; fileData?: string; fileName?: string }): { bytes: Uint8Array; label: string } {
  if (o.fileData) {
    const bytes = dataUrlToBytes(o.fileData);
    return { bytes, label: `${o.fileName ?? 'File'} (${formatSize(bytes.length)})` };
  }
  if (!o.text) throw new ToolError('Enter some text or open a file', 'MISSING_INPUT');
  const bytes = encoder.encode(o.text);
  const chars = [...o.text].length;
  return { bytes, label: `${chars.toLocaleString('en-US')} character${chars === 1 ? '' : 's'}${bytes.length !== chars ? ` (${bytes.length.toLocaleString('en-US')} bytes UTF-8)` : ''}` };
}

async function hashTable(o: z.infer<z.ZodObject<typeof hashInput>> & { hmacKey?: string }, algorithms: HashAlgorithm[]) {
  const { bytes, label } = readInput(o);
  const key = o.hmacKey ? encoder.encode(o.hmacKey) : undefined;
  // CRC32 is not a cryptographic hash, so it has no HMAC form
  const algs = key ? algorithms.filter((a) => a !== 'CRC32') : algorithms;
  const hashes = await Promise.all(algs.map(async (alg) => ({ alg, bytes: await hashBytes(alg, bytes, key) })));
  const match = o.expected ? matchExpected(o.expected, hashes) : undefined;
  const name = (alg: string) => (key ? `HMAC-${alg}` : alg);
  return {
    hashes,
    rows: hashes.map((h) => [name(h.alg), formatHash(h.bytes, o.format as HashFormat), SECURITY_NOTE[h.alg as HashAlgorithm]]),
    stats: {
      Input: label,
      ...(key ? { Mode: 'HMAC (keyed hash)' } : {}),
      ...(o.expected ? { 'Checksum check': match ? `✓ Matches ${name(match)}` : '✗ No match - the data differs or the hash is for another file' } : {}),
    },
  };
}

// ---------- Password strength ----------

// Most common leaked passwords (lowercase); a match means the password is guessed instantly
const COMMON_PASSWORDS = new Set(
  (
    '123456 password 123456789 12345678 12345 qwerty 1234567 111111 1234567890 123123 abc123 1234 password1 iloveyou ' +
    '1q2w3e4r 000000 qwerty123 zaq12wsx dragon sunshine princess letmein 654321 monkey 27653 1qaz2wsx 123321 qwertyuiop ' +
    'superman asdfghjkl trustno1 welcome admin admin123 football baseball master shadow michael jennifer hunter ' +
    'starwars passw0rd p@ssw0rd p@ssword qazwsx 696969 mustang access batman login charlie whatever freedom ' +
    'secret hello computer internet test test123 changeme default root toor pass 112233 121212 987654321 ' +
    'killer jordan ashley bailey solo loveme flower hottie pokemon donald summer winter spring autumn'
  ).split(/\s+/)
);

// Words people commonly build passwords from ("Summer2024!", "P@ssword1")
const COMMON_WORDS = new Set(
  (
    'password passwort welcome admin login secret love lover monkey dragon master shadow sunshine princess football ' +
    'baseball soccer hockey summer winter spring autumn fall january february march april may june july august ' +
    'september october november december monday tuesday wednesday thursday friday saturday sunday hello qwerty ' +
    'letmein iloveyou trustno abc test guest user root default changeme company office michael jennifer jessica ' +
    'daniel thomas robert matthew andrew joshua charlie george maggie ginger pepper cookie chocolate banana orange ' +
    'apple purple yellow silver golden diamond tiger lion eagle angel jesus christ freedom america london paris'
  ).split(/\s+/)
);

const LEET: Record<string, string> = { '@': 'a', '4': 'a', '3': 'e', '1': 'i', '!': 'i', '0': 'o', '$': 's', '5': 's', '7': 't' };

/** The common word a password is built on, if any (after undoing l33t swaps and trimming digits/symbols) */
function commonBaseWord(pw: string): string | null {
  const core = pw.toLowerCase().replace(/^[^a-z@$4310!57]+|[^a-z]+$/g, '');
  const unleet = core.replace(/[@4310!$57]/g, (c) => LEET[c]);
  return unleet.length >= 3 && (COMMON_WORDS.has(unleet) || COMMON_PASSWORDS.has(unleet)) ? unleet : null;
}

const SEQUENCES = ['abcdefghijklmnopqrstuvwxyz', '01234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

function hasSequence(pw: string, minRun = 3): boolean {
  const lower = pw.toLowerCase();
  for (const seq of SEQUENCES) {
    for (const s of [seq, [...seq].reverse().join('')]) {
      for (let i = 0; i + minRun <= s.length; i++) {
        if (lower.includes(s.slice(i, i + minRun))) return true;
      }
    }
  }
  return false;
}

/** Years (1950-2039) and dates like 12/05, 1990-04-01 or 25121990 */
const hasDate = (pw: string) => /(19[5-9]\d|20[0-3]\d)/.test(pw) || /\b\d{1,2}[./-]\d{1,2}([./-]\d{2,4})?\b/.test(pw) || /(0[1-9]|[12]\d|3[01])(0[1-9]|1[0-2])\d{2,4}/.test(pw);

function formatDuration(seconds: number): string {
  if (seconds < 1) return 'instantly';
  const units: [string, number][] = [
    ['century', 3153600000],
    ['year', 31536000],
    ['month', 2592000],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
    ['second', 1],
  ];
  if (seconds >= 3153600000 * 1000) return 'more than 100,000 years';
  const [unit, size] = units.find(([, s]) => seconds >= s)!;
  const n = Math.round(seconds / size);
  return `${n.toLocaleString('en-US')} ${unit === 'century' ? (n === 1 ? 'century' : 'centuries') : unit + (n === 1 ? '' : 's')}`;
}

const STRENGTH_LABELS = ['Very weak', 'Weak', 'Fair', 'Strong', 'Very strong'];
export const strengthScore = (entropy: number) => (entropy < 28 ? 0 : entropy < 36 ? 1 : entropy < 60 ? 2 : entropy < 80 ? 3 : 4);

/** Guesses per second for common attack scenarios; time = half the search space / rate */
const ATTACKS: [string, number][] = [
  ['Online, rate-limited (100/hour)', 100 / 3600],
  ['Online, no limit (10/second)', 10],
  ['Offline, slow hash like bcrypt (10k/second)', 1e4],
  ['Offline, fast hash like MD5 (10 billion/second)', 1e10],
];
const crackTime = (entropy: number, rate: number) => formatDuration(2 ** entropy / 2 / rate);

export function analysePassword(pw: string) {
  const checks = {
    'At least 12 characters': pw.length >= 12,
    'Lowercase letters': /[a-z]/.test(pw),
    'Uppercase letters': /[A-Z]/.test(pw),
    Numbers: /\d/.test(pw),
    Symbols: /[^A-Za-z0-9]/.test(pw),
    'Not a common password': !COMMON_PASSWORDS.has(pw.toLowerCase().replace(/[!.]+$/, '')),
    'Not based on a common word': !commonBaseWord(pw),
    'No repeated characters (aaa)': !/(.)\1\1/.test(pw),
    'No sequences (abc, 123, qwerty)': !hasSequence(pw),
    'No years or dates': !hasDate(pw),
  };

  let pool = 0;
  if (checks['Lowercase letters']) pool += 26;
  if (checks['Uppercase letters']) pool += 26;
  if (checks.Numbers) pool += 10;
  if (checks.Symbols) pool += 33;
  if (/[^\x00-\x7F]/.test(pw)) pool += 100;

  let entropy = pw.length * Math.log2(Math.max(pool, 1));
  // Patterns make passwords far easier to guess than their raw length suggests
  if (!checks['No repeated characters (aaa)']) entropy *= 0.75;
  if (!checks['No sequences (abc, 123, qwerty)']) entropy *= 0.75;
  if (!checks['No years or dates']) entropy *= 0.85;
  // A common word is one of a few thousand guesses (~14 bits); each extra character adds about 4 bits
  const base = commonBaseWord(pw);
  if (base) entropy = Math.min(entropy, 14 + Math.max(0, pw.length - base.length) * 4);
  if (!checks['Not a common password']) entropy = Math.min(entropy, 5);
  entropy = Math.round(entropy);

  const score = strengthScore(entropy);
  const tips = [
    pw.length < 12 && `Make it longer - at least 12 characters (16+ is better)`,
    !checks['Not a common password'] && 'Never use a well-known password',
    base && `Avoid building on a common word ("${base}") - swapping letters for symbols does not help`,
    !checks['No sequences (abc, 123, qwerty)'] && 'Avoid sequences like abc, 123 or qwerty',
    !checks['No repeated characters (aaa)'] && 'Avoid repeating the same character',
    !checks['No years or dates'] && 'Avoid years and dates such as birthdays',
    pw.length >= 8 && pool < 60 && 'Mix lowercase, uppercase, numbers and symbols - or use a long passphrase of random words',
  ].filter((t): t is string => Boolean(t));
  return {
    checks,
    entropy,
    score,
    label: STRENGTH_LABELS[score],
    crackTime: crackTime(entropy, 1e10),
    attacks: ATTACKS.map(([name, rate]) => [name, crackTime(entropy, rate)] as [string, string]),
    tips,
  };
}

/**
 * How often a password appears in known data breaches, via Have I Been Pwned's k-anonymity API:
 * only the first 5 characters of the password's SHA-1 hash are sent; matching happens locally.
 */
export async function pwnedCount(pw: string, fetcher: typeof fetch = fetch): Promise<number> {
  const sha1 = toHex(await hashBytes('SHA-1', encoder.encode(pw))).toUpperCase();
  const res = await fetcher(`https://api.pwnedpasswords.com/range/${sha1.slice(0, 5)}`, {
    headers: { 'Add-Padding': 'true' },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new ToolError('The breach check service is unavailable right now', 'HIBP_ERROR');
  const suffix = sha1.slice(5);
  for (const line of (await res.text()).split(/\r?\n/)) {
    const [hashSuffix, count] = line.trim().split(':');
    if (hashSuffix === suffix) return Number(count) || 0;
  }
  return 0;
}

// ---------- Password generator ----------

const CHARSETS = {
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  numbers: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.<>?/~',
};
const SIMILAR = /[Il1|O0o]/g;
const AMBIGUOUS_SYMBOLS = /[{}[\]()/\\'"`~,;:.<>]/g;

/** Unbiased random integer in [0, max) from the cryptographically secure generator */
export function randomIndex(max: number): number {
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  do {
    globalThis.crypto.getRandomValues(buf);
  } while (buf[0] >= limit);
  return buf[0] % max;
}

function randomPassword(length: number, sets: string[]): string {
  const alphabet = sets.join('');
  // Guarantee at least one character from each selected set, then shuffle
  const chars = sets.map((set) => set[randomIndex(set.length)]);
  while (chars.length < length) chars.push(alphabet[randomIndex(alphabet.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.slice(0, length).join('');
}

function passphrase(words: number, separator: string, capitalize: boolean, addNumber: boolean): string {
  const picked = Array.from({ length: words }, () => WORDS[randomIndex(WORDS.length)]);
  const parts = picked.map((w) => (capitalize ? w[0].toUpperCase() + w.slice(1) : w));
  if (addNumber) {
    const i = randomIndex(parts.length);
    parts[i] += String(randomIndex(10));
  }
  return parts.join(separator);
}

// ---------- UUIDs ----------

/** UUID version 7: 48-bit Unix time in ms, then random bits - sorts by creation time (RFC 9562) */
export function uuidv7(ms = Date.now(), counter?: number): string {
  const b = new Uint8Array(16);
  globalThis.crypto.getRandomValues(b);
  for (let i = 0; i < 6; i++) b[i] = Math.floor(ms / 2 ** (8 * (5 - i))) & 0xff;
  if (counter !== undefined) {
    // 12-bit counter in rand_a keeps IDs made in the same millisecond in order
    b[6] = (counter >> 8) & 0x0f;
    b[7] = counter & 0xff;
  }
  b[6] = (b[6] & 0x0f) | 0x70;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = toHex(b);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function inspectUuid(input: string): [string, string][] {
  const hex = input.trim().replace(/^urn:uuid:/i, '').replace(/^\{|\}$/g, '').replace(/-/g, '').toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(hex)) throw new ToolError('That is not a UUID - expected 32 hex digits like 123e4567-e89b-12d3-a456-426614174000', 'INVALID_UUID');
  const canonical = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  if (/^0+$/.test(hex)) return [['UUID', canonical], ['Type', 'Nil UUID (all zeros) - a placeholder meaning "no value"']];
  if (/^f+$/.test(hex)) return [['UUID', canonical], ['Type', 'Max UUID (all ones) - a placeholder']];
  const version = parseInt(hex[12], 16);
  const v = parseInt(hex[16], 16);
  const variant = v < 8 ? 'NCS (legacy)' : v < 12 ? 'RFC 9562 / RFC 4122 (standard)' : v < 14 ? 'Microsoft (legacy GUID)' : 'Reserved';
  const VERSIONS: Record<number, string> = {
    1: 'Version 1 - time and MAC address',
    2: 'Version 2 - DCE security',
    3: 'Version 3 - MD5 hash of a name',
    4: 'Version 4 - random',
    5: 'Version 5 - SHA-1 hash of a name',
    6: 'Version 6 - reordered time',
    7: 'Version 7 - Unix time + random (sortable)',
    8: 'Version 8 - custom',
  };
  const rows: [string, string][] = [
    ['UUID', canonical],
    ['Version', VERSIONS[version] ?? `Unknown (${version})`],
    ['Variant', variant],
  ];
  if (version === 7) {
    const ms = parseInt(hex.slice(0, 12), 16);
    rows.push(['Created', new Date(ms).toISOString()], ['Unix time (ms)', String(ms)]);
  } else if (version === 1 || version === 6) {
    // 100-ns intervals since 15 Oct 1582
    const t = version === 1 ? hex.slice(13, 16) + hex.slice(8, 12) + hex.slice(0, 8) : hex.slice(0, 12) + hex.slice(13, 16);
    const ms = Number(BigInt('0x' + t) / 10000n) - 12219292800000;
    rows.push(['Created', new Date(ms).toISOString()], ['Node (MAC address)', hex.slice(20).match(/../g)!.join(':')]);
  } else if (version === 4) {
    rows.push(['Randomness', '122 random bits - collisions are practically impossible']);
  }
  rows.push(['Uppercase', canonical.toUpperCase()], ['Without hyphens', hex], ['URN', `urn:uuid:${canonical}`]);
  return rows;
}

// ---------- Processors ----------

const formatOption = z.enum(['hex', 'HEX', 'base64']).optional().default('hex');

export const processors: ProcessorMap = {
  'hash-generator': defineProcessor(z.object({ ...hashInput, hmacKey: z.string().max(1000).optional().default('') }), async (o) => {
    const t = await hashTable(o, ['MD5', 'SHA-1', 'SHA-256', 'SHA-384', 'SHA-512', 'CRC32']);
    return {
      result: t.rows.map((r) => `${r[0]}: ${r[1]}`).join('\n'),
      stats: t.stats,
      table: table(['Algorithm', 'Hash', 'Security'], t.rows),
    };
  }),

  'password-strength-test': defineProcessor(
    z.object({ text: text('Enter a password to test').max(1000), checkBreaches: bool(false) }),
    async ({ text: pw, checkBreaches }) => {
      const a = analysePassword(pw);
      let breaches: number | null = null;
      if (checkBreaches) breaches = await pwnedCount(pw);
      // A leaked password is on attackers' lists, whatever its length
      const label = breaches ? STRENGTH_LABELS[0] : a.label;
      const score = breaches ? 0 : a.score;
      return {
        result: `${label} (${score}/4) - about ${a.entropy} bits of entropy. Estimated time to crack offline: ${breaches ? 'instantly (known leaked password)' : a.crackTime}.`,
        stats: {
          Strength: label,
          Score: `${score} / 4`,
          Entropy: `${a.entropy} bits`,
          ...(breaches !== null ? { 'Data breaches': breaches ? `✗ Seen ${breaches.toLocaleString('en-US')} times - do not use it` : '✓ Not found in known breaches' } : {}),
          ...Object.fromEntries(a.attacks.map(([name, time]) => [name, breaches ? 'instantly' : time])),
          ...(a.tips.length ? { 'How to improve': a.tips.join(' · ') } : {}),
        },
        table: table(
          ['Check', 'Result'],
          Object.entries(a.checks).map(([check, ok]) => [check, ok ? '✓ Pass' : '✗ Fail'])
        ),
      };
    }
  ),

  'random-password-generator': defineProcessor(
    z.object({
      mode: z.enum(['random', 'passphrase', 'pin']).optional().default('random'),
      length: z.coerce.number().int().min(4).max(128).optional().default(16),
      count: z.coerce.number().int().min(1).max(50).optional().default(5),
      uppercase: bool(true),
      lowercase: bool(true),
      numbers: bool(true),
      symbols: bool(true),
      excludeSimilar: bool(false),
      excludeAmbiguous: bool(false),
      words: z.coerce.number().int().min(3).max(12).optional().default(6),
      separator: z.enum(['-', ' ', '.', '_', 'none']).optional().default('-'),
      capitalize: bool(false),
      addNumber: bool(false),
      pinLength: z.coerce.number().int().min(4).max(12).optional().default(6),
    }),
    (o) => {
      let passwords: string[];
      let entropy: number;
      if (o.mode === 'passphrase') {
        const sep = o.separator === 'none' ? '' : o.separator;
        passwords = Array.from({ length: o.count }, () => passphrase(o.words, sep, o.capitalize, o.addNumber));
        entropy = o.words * Math.log2(WORDS.length) + (o.addNumber ? Math.log2(10 * o.words) : 0);
      } else if (o.mode === 'pin') {
        passwords = Array.from({ length: o.count }, () => Array.from({ length: o.pinLength }, () => randomIndex(10)).join(''));
        entropy = o.pinLength * Math.log2(10);
      } else {
        const sets = (Object.keys(CHARSETS) as (keyof typeof CHARSETS)[])
          .filter((key) => o[key])
          .map((key) => {
            let set = CHARSETS[key];
            if (o.excludeSimilar) set = set.replace(SIMILAR, '');
            if (o.excludeAmbiguous && key === 'symbols') set = set.replace(AMBIGUOUS_SYMBOLS, '');
            return set;
          })
          .filter(Boolean);
        if (!sets.length) throw new ToolError('Select at least one character type', 'NO_CHARSET');
        passwords = Array.from({ length: o.count }, () => randomPassword(o.length, sets));
        entropy = o.length * Math.log2(sets.join('').length);
      }
      const bits = Math.round(entropy);
      return {
        result: passwords.join('\n'),
        passwords,
        entropyBits: bits,
        stats: {
          Strength: STRENGTH_LABELS[strengthScore(bits)],
          Entropy: `${bits} bits`,
          'Time to crack (offline, fast hash)': crackTime(bits, 1e10),
          ...(o.mode === 'pin' ? { Note: 'PINs are only safe where wrong guesses are limited (phones, bank cards)' } : {}),
          ...(o.mode === 'passphrase' ? { 'Word list': `${WORDS.length.toLocaleString('en-US')} words` } : {}),
        },
      };
    }
  ),

  'md5-generator': defineProcessor(
    z.object({ ...hashInput, format: formatOption, uppercase: bool(false), perLine: bool(false) }),
    async (o) => {
      const format: HashFormat = o.uppercase && o.format === 'hex' ? 'HEX' : o.format;
      const warning = { Security: '⚠ MD5 is broken - fine for checksums, never for passwords' };
      if (o.perLine && !o.fileData) {
        const lines = o.text.split(/\r?\n/).filter((l) => l !== '');
        if (!lines.length) throw new ToolError('Enter some text, one item per line', 'MISSING_INPUT');
        if (lines.length > 10_000) throw new ToolError('Hash at most 10,000 lines at a time', 'TOO_MANY');
        const rows = await Promise.all(lines.map(async (l) => [l, formatHash(await hashBytes('MD5', encoder.encode(l)), format)]));
        return { result: rows.map((r) => r[1]).join('\n'), stats: { Lines: rows.length, ...warning }, table: table(['Text', 'MD5'], rows) };
      }
      const t = await hashTable({ ...o, format }, ['MD5']);
      return { result: String(t.rows[0][1]), stats: { ...t.stats, ...warning } };
    }
  ),

  'sha-generator': defineProcessor(z.object({ ...hashInput, uppercase: bool(false), hmacKey: z.string().max(1000).optional().default('') }), async (o) => {
    const format: HashFormat = o.uppercase && o.format === 'hex' ? 'HEX' : (o.format as HashFormat);
    const t = await hashTable({ ...o, format }, ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512']);
    return {
      result: t.rows.map((r) => `${r[0]}: ${r[1]}`).join('\n'),
      stats: t.stats,
      table: table(['Algorithm', 'Hash', 'Security'], t.rows),
    };
  }),

  'bcrypt-generator': defineProcessor(
    z.object({
      text: text('Enter a password'),
      operation: z.enum(['hash', 'verify']).optional().default('hash'),
      rounds: z.coerce.number().int().min(4, 'Cost must be at least 4').max(14, 'Cost above 14 is too slow to run in a browser').optional().default(10),
      hash: z.string().optional().default(''),
    }),
    async (o) => {
      const bcrypt = (await import('bcryptjs')).default;
      const bytes = encoder.encode(o.text).length;
      // bcrypt only uses the first 72 bytes of a password
      const truncated = bytes > 72 ? { Warning: `⚠ Only the first 72 bytes are used - this password is ${bytes} bytes` } : {};
      const anatomy = (h: string) =>
        table(
          ['Part', 'Value', 'Meaning'],
          [
            ['Algorithm', h.slice(0, 4), `bcrypt version ${h.slice(1, 3)}`],
            ['Cost', h.slice(4, 6), `2^${Number(h.slice(4, 6))} = ${(2 ** Number(h.slice(4, 6))).toLocaleString('en-US')} rounds`],
            ['Salt', h.slice(7, 29), '22 characters (128 bits), random for every hash'],
            ['Hash', h.slice(29), '31 characters (184 bits)'],
          ]
        );
      const started = performance.now();
      if (o.operation === 'verify') {
        const hash = o.hash.trim();
        if (!/^\$2[abxy]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(hash)) {
          throw new ToolError('Enter a valid bcrypt hash (60 characters, starting with $2a$, $2b$ or $2y$) to verify against', 'INVALID_HASH');
        }
        const match = await bcrypt.compare(o.text, hash);
        return {
          result: match ? '✓ Match - the password matches this hash.' : '✗ No match - the password does not match this hash.',
          match,
          stats: { Result: match ? '✓ Match' : '✗ No match', Cost: Number(hash.slice(4, 6)), Time: `${Math.round(performance.now() - started)} ms`, ...truncated },
          table: anatomy(hash),
        };
      }
      const hash = await bcrypt.hash(o.text, o.rounds);
      const ms = Math.round(performance.now() - started);
      return {
        result: hash,
        stats: {
          Cost: o.rounds,
          Time: `${ms} ms`,
          Advice: o.rounds < 10 ? '⚠ Cost below 10 is weak for real passwords' : o.rounds > 12 ? 'Slow logins - make sure your server can keep up' : '✓ Good cost for most apps (aim for 100-500 ms on your server)',
          ...truncated,
        },
        table: anatomy(hash),
      };
    }
  ),

  'uuid-generator': defineProcessor(
    z.object({
      mode: z.enum(['generate', 'inspect']).optional().default('generate'),
      version: z.enum(['v4', 'v7']).optional().default('v4'),
      count: z.coerce.number().int().min(1).max(1000).optional().default(5),
      uppercase: bool(false),
      hyphens: bool(true),
      braces: bool(false),
      uuid: z.string().max(200).optional().default(''),
    }),
    (o) => {
      if (o.mode === 'inspect') {
        if (!o.uuid.trim()) throw new ToolError('Paste a UUID to inspect', 'MISSING_UUID');
        const rows = inspectUuid(o.uuid);
        return { result: rows.map(([k, v]) => `${k}: ${v}`).join('\n'), table: table(['Field', 'Value'], rows) };
      }
      const now = Date.now();
      const start = randomIndex(2048);
      const ids = Array.from({ length: o.count }, (_, i) => {
        let id = o.version === 'v7' ? uuidv7(now, start + i) : globalThis.crypto.randomUUID();
        if (!o.hyphens) id = id.replace(/-/g, '');
        if (o.uppercase) id = id.toUpperCase();
        return o.braces ? `{${id}}` : id;
      });
      return {
        result: ids.join('\n'),
        stats: { Generated: ids.length, Version: o.version === 'v7' ? 'v7 (time-ordered)' : 'v4 (random)' },
      };
    }
  ),
};
