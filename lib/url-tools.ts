/**
 * URL helpers shared by the browser-side and server-side URL tools.
 * Pure functions only - safe to import from either side.
 */

/** Query parameters that only track clicks and campaigns; removing them does not change the page */
export const TRACKING_PARAMS = new Set([
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id', 'utm_name', 'utm_reader', 'utm_social', 'utm_brand',
  'gclid', 'gclsrc', 'dclid', 'gbraid', 'wbraid', 'fbclid', 'msclkid', 'yclid', 'twclid', 'ttclid', 'li_fat_id', 'igshid', 'epik',
  'mc_cid', 'mc_eid', '_hsenc', '_hsmi', 'mkt_tok', 'vero_id', 'oly_anon_id', 'oly_enc_id', 'rb_clickid', 's_cid', 'wickedid',
  'ref_src', 'ref_url', 'si', 'spm', 'scm', '_ga', '_gl', 'wt.mc_id', 'ocid', 'cmpid', 'icid', 'trk', 'trkcampaign',
]);

export const isTrackingParam = (name: string) => TRACKING_PARAMS.has(name.toLowerCase()) || /^utm_/i.test(name);

/** The URL without tracking parameters, plus which parameters were removed */
export function stripTracking(input: string): { url: string; removed: string[] } {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return { url: input, removed: [] };
  }
  const removed = [...new Set([...url.searchParams.keys()].filter(isTrackingParam))];
  removed.forEach((k) => url.searchParams.delete(k));
  return { url: url.toString().replace(/\?(#|$)/, '$1'), removed };
}

/** Well-known link shorteners and redirect services */
export const SHORTENERS = new Set([
  'bit.ly', 'bitly.com', 'j.mp', 't.co', 'tinyurl.com', 'goo.gl', 'ow.ly', 'buff.ly', 'is.gd', 'v.gd', 'rebrand.ly', 'cutt.ly',
  'shorturl.at', 'rb.gy', 't.ly', 'tiny.cc', 'bl.ink', 'lnkd.in', 'youtu.be', 'amzn.to', 'a.co', 'fb.me', 'trib.al', 'dlvr.it',
  'shorte.st', 'adf.ly', 's.id', 'qr.ae', 'surl.li', 'urlz.fr', 'x.gd', 'tny.im', 'short.io', 'aka.ms', 'g.co', 'wp.me', 'flic.kr',
  'spoti.fi', 'apple.co', 'pin.it', 'redd.it', 'msft.it', 'ift.tt', 'bit.do', 'clck.ru', 'linktr.ee', 'go.microsoft.com',
]);

export const isShortener = (host: string) => SHORTENERS.has(host.toLowerCase().replace(/^www\./, ''));

/** Plain-English meaning of common HTTP status codes */
const STATUS_TEXT: Record<number, string> = {
  100: 'Continue', 101: 'Switching protocols',
  200: 'OK - the page loaded normally', 201: 'Created', 202: 'Accepted (processing later)', 203: 'Non-authoritative information',
  204: 'No content - success, but the page is empty', 206: 'Partial content',
  300: 'Multiple choices', 301: 'Moved permanently - search engines pass ranking to the new URL', 302: 'Found - temporary redirect',
  303: 'See other - redirect after a form submit', 304: 'Not modified - use the cached copy', 307: 'Temporary redirect (keeps the method)',
  308: 'Permanent redirect (keeps the method)',
  400: 'Bad request - the server could not understand the request', 401: 'Unauthorized - login required', 402: 'Payment required',
  403: 'Forbidden - the server refuses access (sometimes blocks bots)', 404: 'Not found - the page does not exist', 405: 'Method not allowed',
  406: 'Not acceptable', 408: 'Request timeout', 409: 'Conflict', 410: 'Gone - removed permanently', 411: 'Length required',
  413: 'Payload too large', 414: 'URL too long', 415: 'Unsupported media type', 418: 'I\'m a teapot (a joke code)', 421: 'Misdirected request',
  422: 'Unprocessable content', 425: 'Too early', 426: 'Upgrade required', 428: 'Precondition required',
  429: 'Too many requests - rate limited', 431: 'Request headers too large', 451: 'Unavailable for legal reasons',
  500: 'Internal server error - the site has a bug or crashed', 501: 'Not implemented', 502: 'Bad gateway - a proxy got a bad answer from the server behind it',
  503: 'Service unavailable - overloaded or in maintenance', 504: 'Gateway timeout - the server behind a proxy was too slow',
  505: 'HTTP version not supported', 508: 'Loop detected', 520: 'Unknown error (Cloudflare)', 521: 'Web server is down (Cloudflare)',
  522: 'Connection timed out (Cloudflare)', 523: 'Origin unreachable (Cloudflare)', 524: 'A timeout occurred (Cloudflare)',
  525: 'SSL handshake failed (Cloudflare)', 526: 'Invalid SSL certificate (Cloudflare)',
};

export function explainStatus(status: number): string {
  if (STATUS_TEXT[status]) return STATUS_TEXT[status];
  if (status >= 500) return 'Server error';
  if (status >= 400) return 'Client error';
  if (status >= 300) return 'Redirect';
  if (status >= 200) return 'Success';
  return 'Informational';
}

export const statusClass = (status: number) => (status >= 500 ? '5xx' : status >= 400 ? '4xx' : status >= 300 ? '3xx' : status >= 200 ? '2xx' : '1xx');

/** Days between two dates, rounded down; negative when `to` is in the past */
export const daysBetween = (from: Date, to: Date) => Math.floor((to.getTime() - from.getTime()) / 86_400_000);

/** "25 years, 2 months" style age from a start date */
export function humanAge(from: Date, now = new Date()): string {
  let months = (now.getUTCFullYear() - from.getUTCFullYear()) * 12 + (now.getUTCMonth() - from.getUTCMonth());
  if (now.getUTCDate() < from.getUTCDate()) months--;
  if (months < 1) {
    const days = Math.max(0, daysBetween(from, now));
    return `${days} day${days === 1 ? '' : 's'}`;
  }
  const y = Math.floor(months / 12), m = months % 12;
  return [y ? `${y} year${y === 1 ? '' : 's'}` : '', m ? `${m} month${m === 1 ? '' : 's'}` : ''].filter(Boolean).join(', ');
}

/** Find a <meta http-equiv="refresh"> redirect target in an HTML page */
export function metaRefreshTarget(html: string): string | null {
  const tag = html.match(/<meta[^>]+http-equiv\s*=\s*["']?refresh["']?[^>]*>/i)?.[0];
  if (!tag) return null;
  const content = tag.match(/content\s*=\s*("([^"]*)"|'([^']*)')/i);
  const value = content?.[2] ?? content?.[3] ?? '';
  const url = value.match(/url\s*=\s*['"]?([^'"\s>]+)/i)?.[1];
  return url ?? null;
}

/** The <title> of an HTML page, whitespace collapsed */
export function htmlTitle(html: string): string | null {
  const t = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  if (!t) return null;
  return t
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, '\'')
    .replace(/\s+/g, ' ').trim().slice(0, 200) || null;
}
