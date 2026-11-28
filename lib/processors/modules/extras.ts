import { z } from 'zod';
import { defineProcessor, ProcessorMap, ToolError, table, text, optionalText, bool } from '../define';
import { CURRENCY_CODES, formatMoney, type Currency } from '@/lib/money';
import {
  addMonths,
  breakdown,
  contrastRatio,
  dateIn,
  decodeJwt,
  diffJson,
  escapeAttr,
  formatOffset,
  formatWallTime,
  jsonToTypeScript,
  nearestPassing,
  overtimePay,
  parseColour,
  parseWallTime,
  preview,
  randomSecret,
  relativeTime,
  resolveZone,
  secretBits,
  titlePixels,
  toHex,
  verifyHmac,
  wallTimeToUtc,
  weekdaysBetween,
  zoneOffsetMinutes,
  type SecretFormat,
} from '@/lib/extras';

/**
 * Batch 1 from the multi-toolkit.com comparison (browser-side): JWT decoder, JSON diff, JSON to TypeScript,
 * secret key generator, time zone converter, contrast checker, schema markup and meta tag generators,
 * date & time calculator and overtime calculator. The logic lives in lib/extras.ts.
 */

const numIn = (min: number, max: number, label: string) =>
  z.preprocess(
    (v) => (v === '' || v == null ? undefined : Number(v)),
    z.number({ required_error: `Enter ${label}`, invalid_type_error: `Enter ${label}` }).finite(`Enter ${label}`).min(min, `${label[0].toUpperCase()}${label.slice(1)} must be at least ${min}`).max(max, `${label[0].toUpperCase()}${label.slice(1)} can be at most ${max}`)
  );
const opt = (min = 0, max = 1e9) => z.preprocess((v) => (v === '' || v == null ? undefined : Number(v)), z.number().finite().min(min).max(max).optional());
const f = (v: number, d = 2) => Number(v.toFixed(d)).toLocaleString('en-US', { maximumFractionDigits: d });
const parseJson = (s: string, which: string) => {
  try {
    return JSON.parse(s);
  } catch (e) {
    throw new ToolError(`${which} is not valid JSON: ${e instanceof Error ? e.message.replace(/^JSON\.parse: /, '') : 'could not read it'}`, 'INVALID_JSON');
  }
};

// ---------- Schema markup ----------

const SCHEMA_TYPES = ['Article', 'Product', 'LocalBusiness', 'Organization', 'Event', 'BreadcrumbList', 'HowTo', 'FAQPage'] as const;
const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean);
const clean = (o: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(o)
      .filter(([, v]) => v !== undefined && v !== '' && !(Array.isArray(v) && !v.length) && !(v && typeof v === 'object' && !Array.isArray(v) && !Object.keys(clean(v as Record<string, unknown>)).length))
      .map(([k, v]) => [k, v && typeof v === 'object' && !Array.isArray(v) ? clean(v as Record<string, unknown>) : v])
  );

function buildSchema(o: Record<string, string>): { data: Record<string, unknown>; missing: string[] } {
  const need = (keys: [string, string][]) => keys.filter(([k]) => !o[k]?.trim()).map(([, label]) => label);
  const image = lines(o.image ?? '');
  switch (o.schemaType) {
    case 'Article':
      return {
        data: { '@type': o.articleType || 'Article', headline: o.name, description: o.description, image, datePublished: o.date, dateModified: o.dateModified, author: o.author ? { '@type': 'Person', name: o.author, url: o.authorUrl } : undefined, publisher: o.publisher ? { '@type': 'Organization', name: o.publisher, logo: o.logo ? { '@type': 'ImageObject', url: o.logo } : undefined } : undefined, mainEntityOfPage: o.url },
        missing: need([['name', 'Headline'], ['date', 'Date published'], ['author', 'Author']]).concat(image.length ? [] : ['Image']),
      };
    case 'Product':
      return {
        data: {
          '@type': 'Product', name: o.name, description: o.description, image, brand: o.brand ? { '@type': 'Brand', name: o.brand } : undefined, sku: o.sku,
          offers: o.price ? { '@type': 'Offer', price: o.price, priceCurrency: o.currency || 'USD', availability: `https://schema.org/${o.availability || 'InStock'}`, url: o.url } : undefined,
          aggregateRating: o.ratingValue && o.ratingCount ? { '@type': 'AggregateRating', ratingValue: o.ratingValue, reviewCount: o.ratingCount } : undefined,
        },
        missing: need([['name', 'Product name']]).concat(o.price || o.ratingValue ? [] : ['A price (offer) or a rating - Google needs one of them']),
      };
    case 'LocalBusiness':
      return {
        data: {
          '@type': o.businessType || 'LocalBusiness', name: o.name, description: o.description, image, url: o.url, telephone: o.phone, priceRange: o.priceRange,
          address: { '@type': 'PostalAddress', streetAddress: o.street, addressLocality: o.city, addressRegion: o.region, postalCode: o.postalCode, addressCountry: o.country },
          geo: o.lat && o.lng ? { '@type': 'GeoCoordinates', latitude: Number(o.lat), longitude: Number(o.lng) } : undefined,
          openingHours: lines(o.hours ?? ''),
        },
        missing: need([['name', 'Business name'], ['street', 'Street address'], ['city', 'City']]),
      };
    case 'Organization':
      return {
        data: { '@type': 'Organization', name: o.name, description: o.description, url: o.url, logo: o.logo, email: o.email, telephone: o.phone, sameAs: lines(o.sameAs ?? '') },
        missing: need([['name', 'Organisation name'], ['url', 'Website URL']]),
      };
    case 'Event':
      return {
        data: {
          '@type': 'Event', name: o.name, description: o.description, image, startDate: o.date, endDate: o.endDate,
          eventStatus: 'https://schema.org/EventScheduled',
          eventAttendanceMode: `https://schema.org/${o.online === 'true' ? 'OnlineEventAttendanceMode' : 'OfflineEventAttendanceMode'}`,
          location: o.online === 'true' ? { '@type': 'VirtualLocation', url: o.url } : { '@type': 'Place', name: o.venue, address: { '@type': 'PostalAddress', streetAddress: o.street, addressLocality: o.city, addressCountry: o.country } },
          organizer: o.publisher ? { '@type': 'Organization', name: o.publisher } : undefined,
          offers: o.price ? { '@type': 'Offer', price: o.price, priceCurrency: o.currency || 'USD', url: o.url, availability: 'https://schema.org/InStock' } : undefined,
        },
        missing: need([['name', 'Event name'], ['date', 'Start date']]).concat(o.online === 'true' || o.venue ? [] : ['Venue (or mark it online)']),
      };
    case 'BreadcrumbList': {
      const crumbs = lines(o.items ?? '').map((l, i) => {
        const [name, url] = l.split('|').map((x) => x.trim());
        return { '@type': 'ListItem', position: i + 1, name, item: url || undefined };
      });
      return { data: { '@type': 'BreadcrumbList', itemListElement: crumbs }, missing: crumbs.length < 2 ? ['At least two breadcrumb lines (Name | URL)'] : [] };
    }
    case 'HowTo': {
      const steps = lines(o.items ?? '').map((l, i) => ({ '@type': 'HowToStep', position: i + 1, text: l }));
      return {
        data: { '@type': 'HowTo', name: o.name, description: o.description, image, totalTime: o.totalTime, supply: lines(o.supplies ?? '').map((s) => ({ '@type': 'HowToSupply', name: s })), step: steps },
        missing: need([['name', 'Title']]).concat(steps.length ? [] : ['Steps']),
      };
    }
    default: {
      const qa = lines(o.items ?? '').map((l) => l.split('|').map((x) => x.trim())).filter(([q, a]) => q && a);
      return {
        data: { '@type': 'FAQPage', mainEntity: qa.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
        missing: qa.length ? [] : ['Questions - one per line: Question | Answer'],
      };
    }
  }
}

// ---------- Meta tags ----------

const ROBOTS = ['index, follow', 'noindex, follow', 'index, nofollow', 'noindex, nofollow'] as const;

export const processors: ProcessorMap = {
  'jwt-decoder': defineProcessor(z.object({ text: text('Paste a JWT'), secret: optionalText() }), async (o) => {
    let jwt;
    try {
      jwt = decodeJwt(o.text);
    } catch (e) {
      throw new ToolError(e instanceof Error ? e.message : 'Not a JWT', 'INVALID_JWT');
    }
    const now = Date.now();
    const p = typeof jwt.payload === 'object' && jwt.payload ? jwt.payload : {};
    const when = (key: string) => {
      const v = p[key];
      return typeof v === 'number' ? `${new Date(v * 1000).toISOString().replace('.000Z', 'Z')} (${relativeTime(v * 1000, now)})` : undefined;
    };
    const exp = typeof p.exp === 'number' ? p.exp * 1000 : undefined;
    const nbf = typeof p.nbf === 'number' ? p.nbf * 1000 : undefined;
    const status = exp !== undefined && exp < now ? 'Expired' : nbf !== undefined && nbf > now ? 'Not valid yet' : exp !== undefined ? 'Valid (not expired)' : 'No expiry set';
    const alg = String(jwt.header.alg ?? 'none');
    let signature = alg.toLowerCase() === 'none' ? 'Unsigned (alg "none") - never accept this' : 'Not checked - enter the secret to verify an HS256/384/512 token';
    if (o.secret && alg.toLowerCase() !== 'none') {
      const ok = await verifyHmac(jwt, o.secret);
      signature = ok === null ? `Can't verify ${alg} here - it needs the issuer's public key` : ok ? 'Valid - the secret matches' : 'Invalid - this secret does not match';
    }
    const CLAIMS: Record<string, string> = { iss: 'Issuer', sub: 'Subject (user)', aud: 'Audience', exp: 'Expires', nbf: 'Not before', iat: 'Issued at', jti: 'Token ID', scope: 'Scope', azp: 'Authorised party', email: 'Email', name: 'Name', role: 'Role', roles: 'Roles' };
    const rows = Object.entries(p).map(([k, v]) => [k, CLAIMS[k] ?? '', ['exp', 'nbf', 'iat', 'auth_time'].includes(k) ? (when(k) ?? preview(v)) : preview(v, 120)]);
    return {
      result: `// Header\n${JSON.stringify(jwt.header, null, 2)}\n\n// Payload\n${typeof jwt.payload === 'string' ? jwt.payload : JSON.stringify(jwt.payload, null, 2)}`,
      stats: { Algorithm: alg, Type: String(jwt.header.typ ?? 'JWT'), Status: status, ...(exp !== undefined ? { Expires: relativeTime(exp, now) } : {}), Signature: signature },
      table: rows.length ? table(['Claim', 'Meaning', 'Value'], rows) : undefined,
      ...(alg.toLowerCase() === 'none' ? { note: 'This token is not signed. Anyone can change its contents - a server must never trust it.' } : {}),
    };
  }),

  'json-diff': defineProcessor(z.object({ left: z.string().max(5 * 1024 * 1024), right: z.string().max(5 * 1024 * 1024) }), (o) => {
    if (!o.left.trim() || !o.right.trim()) throw new ToolError('Paste JSON into both boxes', 'MISSING_INPUT');
    const a = parseJson(o.left, 'The original (left)');
    const b = parseJson(o.right, 'The changed version (right)');
    const changes = diffJson(a, b);
    const count = (k: string) => changes.filter((c) => c.kind === k).length;
    const LABEL = { added: 'Added', removed: 'Removed', changed: 'Changed', type: 'Type changed' } as const;
    return {
      result: changes.length ? changes.map((c) => `${c.kind === 'added' ? '+' : c.kind === 'removed' ? '-' : '~'} ${c.path}${c.kind === 'added' ? `: ${preview(c.after, 200)}` : c.kind === 'removed' ? `: ${preview(c.before, 200)}` : `: ${preview(c.before, 200)} → ${preview(c.after, 200)}`}`).join('\n') : 'The two JSON documents are identical.',
      stats: { Differences: changes.length, Added: count('added'), Removed: count('removed'), Changed: count('changed') + count('type') },
      table: changes.length ? table(['Path', 'Change', 'Before', 'After'], changes.slice(0, 1000).map((c) => [c.path, LABEL[c.kind], preview(c.before), preview(c.after)])) : undefined,
      ...(changes.length > 1000 ? { note: `Showing the first 1,000 of ${changes.length} differences in the table; the text result lists them all.` } : {}),
    };
  }),

  'json-to-typescript': defineProcessor(
    z.object({ text: text('Paste some JSON'), rootName: z.string().max(60).optional().default('Root'), declaration: z.enum(['interface', 'type']).optional().default('interface'), optionalNulls: bool(false), readonly: bool(false), exported: bool(true) }),
    (o) => {
      const value = parseJson(o.text, 'The input');
      const { code, count } = jsonToTypeScript(value, { rootName: o.rootName.trim() || 'Root', declaration: o.declaration, optionalNulls: o.optionalNulls, readonly: o.readonly, exported: o.exported });
      return { result: code, stats: { [o.declaration === 'interface' ? 'Interfaces' : 'Types']: count, Lines: code.split('\n').length } };
    }
  ),

  'secret-key-generator': defineProcessor(
    z.object({ format: z.enum(['hex', 'base64url', 'base64', 'alphanumeric', 'uuid']).optional().default('hex'), bytes: z.coerce.number().int().min(8, 'Use at least 8 bytes').max(256, 'At most 256 bytes').optional().default(32), count: z.coerce.number().int().min(1).max(100, 'At most 100 at a time').optional().default(5), prefix: z.string().max(40).regex(/^[\w.-]*$/, 'Use letters, numbers, _ - and . in the prefix').optional().default('') }),
    (o) => {
      const format = o.format as SecretFormat;
      const keys = Array.from({ length: o.count }, () => `${o.prefix}${randomSecret(format, o.bytes)}`);
      const bits = secretBits(format, o.bytes);
      return {
        result: keys.join('\n'),
        stats: { 'Keys generated': o.count, 'Randomness per key': `${bits} bits`, Length: `${keys[0].length} characters`, Strength: bits >= 256 ? 'Very strong (256+ bits)' : bits >= 128 ? 'Strong (128+ bits)' : 'Weak for secrets - use 16+ bytes' },
      };
    }
  ),

  'time-zone-converter': defineProcessor(z.object({ dateTime: z.string().min(1, 'Pick a date and time'), from: z.string().min(1, 'Enter the time zone to convert from'), to: z.string().min(1, 'Enter at least one time zone to convert to') }), (o) => {
    const from = resolveZone(o.from);
    if (!from) throw new ToolError(`Unknown time zone "${o.from}". Use a city (London), an abbreviation (IST) or a zone name (Asia/Kolkata).`, 'UNKNOWN_ZONE');
    const targets = o.to.split(/[\n,]/).map((s) => s.trim()).filter(Boolean);
    const unknown = targets.filter((t) => !resolveZone(t));
    if (unknown.length) throw new ToolError(`Unknown time zone${unknown.length > 1 ? 's' : ''}: ${unknown.join(', ')}`, 'UNKNOWN_ZONE');
    let utc: number;
    try {
      utc = wallTimeToUtc(o.dateTime, from);
    } catch {
      throw new ToolError('Pick a date and time', 'MISSING_INPUT');
    }
    const fromDate = dateIn(from, utc);
    const fmt = (zone: string) => new Intl.DateTimeFormat('en-GB', { timeZone: zone, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(utc));
    const fmt12 = (zone: string) => new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: 'numeric', minute: '2-digit' }).format(new Date(utc));
    const dayShift = (zone: string) => {
      const d = (Date.parse(dateIn(zone, utc)) - Date.parse(fromDate)) / 86_400_000;
      return d === 0 ? 'Same day' : d > 0 ? `+${d} day` : `${d} day`;
    };
    const zones = [...new Set([from, ...targets.map((t) => resolveZone(t)!)])];
    const rows = zones.map((z) => [z === from ? `${z} (from)` : z, fmt(z), fmt12(z), formatOffset(zoneOffsetMinutes(z, utc)), z === from ? '' : dayShift(z)]);
    const first = zones[1] ?? from;
    return {
      result: rows.map((r) => `${r[0]}: ${r[1]} (${r[3]})`).join('\n'),
      stats: { [`In ${first.split('/').pop()!.replace(/_/g, ' ')}`]: fmt(first), UTC: new Date(utc).toISOString().slice(0, 16).replace('T', ' ') },
      table: table(['Time zone', 'Date and time', '12-hour', 'Offset', 'Day'], rows),
    };
  }),

  'contrast-checker': defineProcessor(z.object({ foreground: z.string().min(1, 'Enter the text colour'), background: z.string().min(1, 'Enter the background colour') }), (o) => {
    const fg = parseColour(o.foreground);
    const bg = parseColour(o.background);
    if (!fg) throw new ToolError(`"${o.foreground}" is not a colour - use a hex code like #1A1A1C or rgb(26, 26, 28)`, 'INVALID_COLOUR');
    if (!bg) throw new ToolError(`"${o.background}" is not a colour - use a hex code like #FFFFFF or rgb(255, 255, 255)`, 'INVALID_COLOUR');
    const ratio = contrastRatio(fg, bg);
    const r = Math.floor(ratio * 100) / 100;
    const pass = (min: number) => (ratio >= min ? 'Pass' : 'Fail');
    const fix = ratio < 4.5 ? nearestPassing(fg, bg, 4.5) : null;
    const fixAaa = ratio < 7 ? nearestPassing(fg, bg, 7) : null;
    const F = toHex(fg);
    const B = toHex(bg);
    const sample = (c: string) => `<div style="background:${B};color:${c};padding:18px 20px;font-family:system-ui,sans-serif;border-radius:10px;margin-bottom:10px"><div style="font-size:24px;font-weight:700">Large heading text</div><div style="font-size:16px;margin-top:6px">Normal body text at 16px - the quick brown fox jumps over the lazy dog.</div><div style="font-size:13px;margin-top:6px;opacity:1">Small 13px caption text</div></div>`;
    return {
      result: `${F} on ${B}: ${r}:1`,
      stats: {
        'Contrast ratio': `${r}:1`,
        'Normal text AA (4.5:1)': pass(4.5),
        'Normal text AAA (7:1)': pass(7),
        'Large text AA (3:1)': pass(3),
        'Large text AAA (4.5:1)': pass(4.5),
        'Icons & UI parts (3:1)': pass(3),
        ...(fix && fix !== fg ? { 'Closest text colour for AA': toHex(fix) } : {}),
        ...(fixAaa && fixAaa !== fg ? { 'Closest text colour for AAA': toHex(fixAaa) } : {}),
      },
      color: F,
      html: `<!doctype html><body style="margin:0;padding:12px;background:#f4f4f6">${sample(F)}${fix && fix !== fg ? `<div style="font:12px system-ui;color:#555;margin:4px 2px 6px">Suggested ${toHex(fix)} (passes AA):</div>${sample(toHex(fix))}` : ''}</body>`,
    };
  }),

  'schema-markup-generator': defineProcessor(z.object({ schemaType: z.enum(SCHEMA_TYPES).optional().default('Article') }).catchall(z.union([z.string(), z.number(), z.boolean()]).transform(String)), (o) => {
    const input = o as unknown as Record<string, string>;
    const { data, missing } = buildSchema(input);
    const json = JSON.stringify({ '@context': 'https://schema.org', ...clean(data) }, null, 2);
    return {
      result: `<script type="application/ld+json">\n${json}\n</script>`,
      stats: { Type: String(data['@type']), 'Required fields': missing.length ? `${missing.length} missing` : 'All filled in' },
      ...(missing.length ? { note: `For Google rich results, also fill in: ${missing.join(', ')}.` } : {}),
    };
  }),

  'meta-tag-generator': defineProcessor(
    z.object({
      title: z.string().max(300).optional().default(''),
      description: z.string().max(1000).optional().default(''),
      url: z.string().max(500).optional().default(''),
      image: z.string().max(500).optional().default(''),
      siteName: z.string().max(100).optional().default(''),
      author: z.string().max(100).optional().default(''),
      twitter: z.string().max(60).optional().default(''),
      language: z.string().max(20).optional().default('en'),
      robots: z.enum(ROBOTS).optional().default('index, follow'),
      themeColor: z.string().max(20).optional().default(''),
      social: bool(true),
      basics: bool(true),
    }),
    (o) => {
      if (!o.title.trim()) throw new ToolError('Enter a page title', 'MISSING_INPUT');
      const a = escapeAttr;
      const out: string[] = [];
      if (o.basics) out.push('<meta charset="utf-8">', '<meta name="viewport" content="width=device-width, initial-scale=1">');
      out.push(`<title>${a(o.title.trim())}</title>`);
      if (o.description.trim()) out.push(`<meta name="description" content="${a(o.description.trim())}">`);
      if (o.url.trim()) out.push(`<link rel="canonical" href="${a(o.url.trim())}">`);
      out.push(`<meta name="robots" content="${o.robots}">`);
      if (o.author.trim()) out.push(`<meta name="author" content="${a(o.author.trim())}">`);
      if (o.themeColor.trim()) out.push(`<meta name="theme-color" content="${a(o.themeColor.trim())}">`);
      if (o.social) {
        out.push('', '<!-- Open Graph (Facebook, LinkedIn, WhatsApp) -->', '<meta property="og:type" content="website">', `<meta property="og:title" content="${a(o.title.trim())}">`);
        if (o.description.trim()) out.push(`<meta property="og:description" content="${a(o.description.trim())}">`);
        if (o.url.trim()) out.push(`<meta property="og:url" content="${a(o.url.trim())}">`);
        if (o.image.trim()) out.push(`<meta property="og:image" content="${a(o.image.trim())}">`);
        if (o.siteName.trim()) out.push(`<meta property="og:site_name" content="${a(o.siteName.trim())}">`);
        out.push(`<meta property="og:locale" content="${a(o.language.replace('-', '_'))}">`, '', '<!-- X / Twitter -->', `<meta name="twitter:card" content="${o.image.trim() ? 'summary_large_image' : 'summary'}">`);
        if (o.twitter.trim()) out.push(`<meta name="twitter:site" content="@${a(o.twitter.trim().replace(/^@/, ''))}">`);
        out.push(`<meta name="twitter:title" content="${a(o.title.trim())}">`);
        if (o.description.trim()) out.push(`<meta name="twitter:description" content="${a(o.description.trim())}">`);
        if (o.image.trim()) out.push(`<meta name="twitter:image" content="${a(o.image.trim())}">`);
      }
      const tl = o.title.trim().length;
      const px = titlePixels(o.title.trim());
      const dl = o.description.trim().length;
      const titleCheck = tl < 30 ? `${tl} chars - a bit short (aim for 30-60)` : px > 600 || tl > 60 ? `${tl} chars (~${px}px) - Google may cut it off` : `${tl} chars (~${px}px) - good`;
      const descCheck = !dl ? 'Missing - Google will pick its own snippet' : dl < 70 ? `${dl} chars - short (aim for 120-160)` : dl > 160 ? `${dl} chars - may be cut off after ~160` : `${dl} chars - good`;
      let host = '';
      try {
        host = o.url.trim() ? new URL(o.url.trim()).host : '';
      } catch {
        host = '';
      }
      const shortTitle = tl > 60 ? `${o.title.trim().slice(0, 57)}...` : o.title.trim();
      const shortDesc = dl > 160 ? `${o.description.trim().slice(0, 157)}...` : o.description.trim();
      return {
        result: out.join('\n'),
        stats: { Title: titleCheck, Description: descCheck, Robots: o.robots === 'index, follow' ? 'Can appear in search results' : o.robots.startsWith('noindex') ? 'Hidden from search results' : 'Indexed, links not followed' },
        html: `<!doctype html><body style="margin:0;padding:16px;font-family:arial,sans-serif;background:#fff"><div style="max-width:600px"><div style="font-size:12px;color:#4d5156">${a(host || 'example.com')}</div><div style="font-size:20px;line-height:1.3;color:#1a0dab;margin:2px 0 3px">${a(shortTitle)}</div><div style="font-size:14px;line-height:1.58;color:#4d5156">${a(shortDesc || 'Add a meta description to control this text.')}</div></div></body>`,
        ...(o.url.trim() && !host ? { note: 'The page URL should be a full address starting with https://' } : {}),
      };
    }
  ),

  'date-time-calculator': defineProcessor(
    z.object({ mode: z.enum(['add', 'difference']).optional().default('add'), start: z.string().min(1, 'Pick a start date and time'), operation: z.enum(['add', 'subtract']).optional().default('add'), years: opt(0, 1000), months: opt(0, 12000), weeks: opt(0, 52000), days: opt(0, 400000), hours: opt(0, 1e7), minutes: opt(0, 1e9), end: z.string().optional().default('') }),
    (o) => {
      let start: number;
      try {
        start = parseWallTime(o.start);
      } catch (e) {
        throw new ToolError(e instanceof Error ? e.message : 'Pick a start date and time', 'MISSING_INPUT');
      }
      if (o.mode === 'difference') {
        let end: number;
        try {
          end = parseWallTime(o.end);
        } catch {
          throw new ToolError('Pick an end date and time', 'MISSING_INPUT');
        }
        const [a, b] = start <= end ? [start, end] : [end, start];
        const d = breakdown(a, b);
        const totalMin = Math.round((b - a) / 60000);
        const parts = [[d.years, 'year'], [d.months, 'month'], [d.days, 'day'], [d.hours, 'hour'], [d.minutes, 'minute']].filter(([n]) => n).map(([n, u]) => `${n} ${u}${n === 1 ? '' : 's'}`);
        return {
          result: `${parts.join(', ') || '0 minutes'}${start > end ? ' (the end is before the start)' : ''}`,
          stats: { Duration: parts.join(', ') || '0 minutes', 'Total days': f(totalMin / 1440, 2), 'Total hours': f(totalMin / 60, 2), 'Total minutes': totalMin.toLocaleString('en-US'), 'Weekdays (Mon-Fri)': weekdaysBetween(a, b), Weeks: f(totalMin / 10080, 2) },
          steps: [`From ${formatWallTime(a)}`, `To ${formatWallTime(b)}`, `Whole years and months are counted on the calendar first, then the remaining days, hours and minutes.`],
        };
      }
      const sign = o.operation === 'subtract' ? -1 : 1;
      const amount = { years: o.years ?? 0, months: o.months ?? 0, weeks: o.weeks ?? 0, days: o.days ?? 0, hours: o.hours ?? 0, minutes: o.minutes ?? 0 };
      if (Object.values(amount).every((v) => !v)) throw new ToolError('Enter how many years, months, weeks, days, hours or minutes to add', 'MISSING_INPUT');
      let t = addMonths(start, sign * Math.round(amount.years * 12 + amount.months));
      t += sign * ((amount.weeks * 7 + amount.days) * 86_400_000 + amount.hours * 3_600_000 + amount.minutes * 60_000);
      const y = new Date(t).getUTCFullYear();
      if (y < 1 || y > 9999) throw new ToolError('That lands outside the years 1-9999', 'OUT_OF_RANGE');
      const what = Object.entries(amount).filter(([, v]) => v).map(([k, v]) => `${v} ${v === 1 ? k.replace(/s$/, '') : k}`).join(', ');
      return {
        result: formatWallTime(t),
        stats: { Result: formatWallTime(t), 'Day of week': new Date(t).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' }), 'ISO format': new Date(t).toISOString().slice(0, 16) },
        steps: [`Start: ${formatWallTime(start)}`, `${o.operation === 'subtract' ? 'Subtract' : 'Add'} ${what}`, ...(amount.years || amount.months ? ['Years and months move along the calendar (31 Jan + 1 month = 28 or 29 Feb), then days, hours and minutes are added.'] : []), `Result: ${formatWallTime(t)}`],
      };
    }
  ),

  'overtime-calculator': defineProcessor(
    z.object({ payType: z.enum(['hourly', 'monthly']).optional().default('hourly'), rate: opt(0), salary: opt(0), monthHours: opt(1, 744), regularHours: numIn(0, 744, 'the regular hours'), hoursWorked: numIn(0, 744, 'the hours worked'), multiplier: numIn(1, 5, 'the overtime multiplier'), doubleAfter: opt(0, 744), doubleMultiplier: opt(1, 5), currency: z.enum(CURRENCY_CODES).optional().default('INR') }),
    (o) => {
      const rate = o.payType === 'monthly' ? (o.salary ?? 0) / (o.monthHours || 208) : (o.rate ?? 0);
      if (!rate) throw new ToolError(o.payType === 'monthly' ? 'Enter the monthly salary' : 'Enter the hourly rate', 'MISSING_INPUT');
      const r = overtimePay({ rate, regularHours: o.regularHours, hoursWorked: o.hoursWorked, multiplier: o.multiplier, doubleAfter: o.doubleAfter ?? 0, doubleMultiplier: o.doubleMultiplier ?? 2 });
      const m = (v: number) => formatMoney(v, o.currency as Currency, 2);
      return {
        result: `Total pay ${m(r.total)} including ${m(r.otPay + r.doublePay)} overtime`,
        stats: { 'Total pay': m(r.total), 'Overtime pay': m(r.otPay + r.doublePay), 'Regular pay': m(r.regularPay), 'Overtime hours': f(r.otHours + r.doubleHours, 2), 'Overtime rate': `${m(rate * o.multiplier)} / hour`, 'Hourly rate': m(rate) },
        steps: [
          ...(o.payType === 'monthly' ? [`Hourly rate = ${m(o.salary ?? 0)} ÷ ${o.monthHours || 208} hours = ${m(rate)}`] : []),
          `Regular: ${f(r.regular)} h × ${m(rate)} = ${m(r.regularPay)}`,
          `Overtime: ${f(r.otHours)} h × ${m(rate)} × ${o.multiplier} = ${m(r.otPay)}`,
          ...(r.doubleHours ? [`Double time: ${f(r.doubleHours)} h × ${m(rate)} × ${o.doubleMultiplier ?? 2} = ${m(r.doublePay)}`] : []),
          `Total = ${m(r.total)} (${m(r.effectiveRate)} per hour on average)`,
        ],
        table: table(['', 'Hours', 'Rate', 'Pay'], [
          ['Regular', f(r.regular), m(rate), m(r.regularPay)],
          ['Overtime', f(r.otHours), `${m(rate * o.multiplier)} (${o.multiplier}×)`, m(r.otPay)],
          ...(r.doubleHours ? [['Double time', f(r.doubleHours), `${m(rate * (o.doubleMultiplier ?? 2))} (${o.doubleMultiplier ?? 2}×)`, m(r.doublePay)]] : []),
          ['Total', f(o.hoursWorked), '', m(r.total)],
        ]),
      };
    }
  ),
};
