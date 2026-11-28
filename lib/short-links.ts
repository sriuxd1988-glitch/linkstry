import { randomBytes } from 'crypto';
import { z } from 'zod';

/**
 * URL Shortener rules shared by the API and tests: link and alias validation, reserved words,
 * and the Pro-only options that are locked for now.
 */

// URL-safe codes without look-alike characters (no 0/O, 1/l/I)
const ALPHABET = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 7;

export function newCode(length = CODE_LENGTH) {
  return Array.from(randomBytes(length), (b) => ALPHABET[b % ALPHABET.length]).join('');
}

/** Words that could be mistaken for site pages or used to impersonate us */
const RESERVED = new Set(['admin', 'api', 'login', 'logout', 'signup', 'account', 'settings', 'help', 'support', 'about', 'contact', 'privacy', 'terms', 'blog', 'tools', 'pro', 'pricing', 'billing', 'password', 'verify', 'security', 'linkstry', 'alltools', 'official', 'paypal', 'bank']);

/** Shorteners whose only job is hiding the destination; brand links like youtu.be or amzn.to are fine */
const GENERIC_SHORTENERS = new Set(['bit.ly', 'bitly.com', 'j.mp', 'tinyurl.com', 'goo.gl', 'ow.ly', 'buff.ly', 'is.gd', 'v.gd', 'rebrand.ly', 'cutt.ly', 'shorturl.at', 'rb.gy', 't.ly', 'tiny.cc', 'bl.ink', 'shorte.st', 'adf.ly', 's.id', 'surl.li', 'urlz.fr', 'x.gd', 'tny.im', 'short.io', 'bit.do', 'clck.ru', 'urlshort.dev', 'shorturl.com']);

export const PRO_FEATURES = {
  password: 'Password protection',
  expiresAt: 'Expiration date',
  domain: 'Custom domain',
} as const;

export const aliasSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Custom aliases need at least 3 characters')
  .max(30, 'Custom aliases can be at most 30 characters')
  .regex(/^[a-z0-9][a-z0-9_-]*$/, 'Use only letters, numbers, - and _ (starting with a letter or number)')
  .refine((a) => !RESERVED.has(a), 'That alias is reserved - please choose another');

export const ShortenSchema = z.object({
  url: z.string().trim().min(1, 'Paste a link to shorten').max(4000, 'That link is too long (4,000 characters at most)'),
  alias: z.union([aliasSchema, z.literal('')]).optional(),
});

/** Name of a Pro option the request tried to use, if any (the server refuses these until Pro exists) */
export function proFeatureRequested(body: Record<string, unknown>): string | null {
  for (const [key, label] of Object.entries(PRO_FEATURES)) {
    const v = body[key];
    if (v !== undefined && v !== null && v !== '' && v !== false) return label;
  }
  return null;
}

/**
 * Checks the destination: an http(s) URL with a real-looking host, not one of our own short links
 * and not another generic shortener (chains hide where a link really goes). Returns the cleaned URL.
 */
export function checkDestination(input: string, ownHost: string): { ok: true; url: URL } | { ok: false; error: string } {
  let raw = input.trim();
  if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = `https://${raw}`;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, error: 'That does not look like a web address' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return { ok: false, error: 'Only http:// and https:// links can be shortened' };
  if (url.username || url.password) return { ok: false, error: 'Links with a username or password in them cannot be shortened' };
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  if (!host.includes('.') && !/^\[/.test(url.hostname)) return { ok: false, error: 'Use a full address like example.com/page' };
  if (host === ownHost.toLowerCase().replace(/^www\./, '')) return { ok: false, error: 'This is already one of our links' };
  if (GENERIC_SHORTENERS.has(host)) return { ok: false, error: `Links from ${host} are already short. Shorten the original address instead.` };
  return { ok: true, url };
}
