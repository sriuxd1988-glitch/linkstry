import { ToolError } from '@/lib/processors/define';

/**
 * Punycode (RFC 3492) for internationalised domain names, plus look-alike detection.
 * Shared by the encoding tools and the URL tools; runs in the browser and on the server.
 */

const BASE = 36, TMIN = 1, TMAX = 26, SKEW = 38, DAMP = 700, INITIAL_BIAS = 72, INITIAL_N = 128;

function adapt(delta: number, numPoints: number, firstTime: boolean): number {
  delta = firstTime ? Math.floor(delta / DAMP) : delta >> 1;
  delta += Math.floor(delta / numPoints);
  let k = 0;
  while (delta > ((BASE - TMIN) * TMAX) >> 1) {
    delta = Math.floor(delta / (BASE - TMIN));
    k += BASE;
  }
  return k + Math.floor(((BASE - TMIN + 1) * delta) / (delta + SKEW));
}

const digitToChar = (d: number) => String.fromCharCode(d + 22 + 75 * Number(d < 26));

function charToDigit(c: number): number {
  if (c - 48 < 10) return c - 22;
  if (c - 65 < 26) return c - 65;
  if (c - 97 < 26) return c - 97;
  return BASE;
}

export function punycodeEncodeLabel(input: string): string {
  const codePoints = Array.from(input, (c) => c.codePointAt(0)!);
  let output = codePoints.filter((c) => c < 0x80).map((c) => String.fromCharCode(c)).join('');
  const basicLength = output.length;
  let handled = basicLength;
  if (basicLength) output += '-';

  let n = INITIAL_N, delta = 0, bias = INITIAL_BIAS;
  while (handled < codePoints.length) {
    const m = Math.min(...codePoints.filter((c) => c >= n));
    delta += (m - n) * (handled + 1);
    n = m;
    for (const c of codePoints) {
      if (c < n) delta++;
      if (c === n) {
        let q = delta;
        for (let k = BASE; ; k += BASE) {
          const t = k <= bias ? TMIN : k >= bias + TMAX ? TMAX : k - bias;
          if (q < t) break;
          output += digitToChar(t + ((q - t) % (BASE - t)));
          q = Math.floor((q - t) / (BASE - t));
        }
        output += digitToChar(q);
        bias = adapt(delta, handled + 1, handled === basicLength);
        delta = 0;
        handled++;
      }
    }
    delta++;
    n++;
  }
  return output;
}

export function punycodeDecodeLabel(input: string): string {
  const output: number[] = [];
  let basic = input.lastIndexOf('-');
  if (basic < 0) basic = 0;
  for (let j = 0; j < basic; j++) {
    if (input.charCodeAt(j) >= 0x80) throw new ToolError('Invalid Punycode input', 'INVALID_PUNYCODE');
    output.push(input.charCodeAt(j));
  }

  let n = INITIAL_N, bias = INITIAL_BIAS, i = 0;
  for (let index = basic > 0 ? basic + 1 : 0; index < input.length; ) {
    const oldi = i;
    for (let w = 1, k = BASE; ; k += BASE) {
      if (index >= input.length) throw new ToolError('Invalid Punycode input', 'INVALID_PUNYCODE');
      const digit = charToDigit(input.charCodeAt(index++));
      if (digit >= BASE) throw new ToolError('Invalid Punycode input', 'INVALID_PUNYCODE');
      i += digit * w;
      const t = k <= bias ? TMIN : k >= bias + TMAX ? TMAX : k - bias;
      if (digit < t) break;
      w *= BASE - t;
    }
    bias = adapt(i - oldi, output.length + 1, oldi === 0);
    n += Math.floor(i / (output.length + 1));
    i %= output.length + 1;
    if (n > 0x10ffff) throw new ToolError('Invalid Punycode input', 'INVALID_PUNYCODE');
    output.splice(i++, 0, n);
  }
  return String.fromCodePoint(...output);
}

// Domains are converted label by label; only non-ASCII labels get the xn-- prefix
export const domainToAscii = (domain: string) =>
  domain
    .split(/[.。．｡]/)
    .map((label) => (/[^\x00-\x7F]/.test(label) ? 'xn--' + punycodeEncodeLabel(label.toLowerCase()) : label))
    .join('.');

export const domainToUnicode = (domain: string) =>
  domain
    .split('.')
    .map((label) => (/^xn--/i.test(label) ? punycodeDecodeLabel(label.slice(4).toLowerCase()) : label))
    .join('.');

const SCRIPTS = ['Latin', 'Cyrillic', 'Greek', 'Armenian', 'Hebrew', 'Arabic'] as const;

/** Labels mixing look-alike alphabets (e.g. Latin + Cyrillic) are a classic phishing trick */
export function mixedScriptLabels(domain: string): string[] {
  return domain.split('.').filter((label) => {
    const used = SCRIPTS.filter((script) => new RegExp(`\\p{Script=${script}}`, 'u').test(label));
    return used.length > 1;
  });
}
