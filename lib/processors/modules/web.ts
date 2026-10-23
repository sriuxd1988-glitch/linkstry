import { z } from 'zod';
import { defineProcessor, ProcessorMap, ToolError, text, optionalText, table, bool } from '../define';
import { domainToUnicode, mixedScriptLabels } from '@/lib/punycode';
import { isTrackingParam, stripTracking } from '@/lib/url-tools';

/**
 * Web & network tools that only need the input itself (no outbound requests),
 * so they run in the browser.
 */

// ---------- IPv4 subnets ----------

const ipToInt = (ip: string) => ip.split('.').reduce((acc, octet) => (acc << 8) + Number(octet), 0) >>> 0;
const intToIp = (n: number) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');

export function parseCidr(input: string): { ip: number; prefix: number } {
  const s = input.trim();
  const m = s.match(/^(\d{1,3}(?:\.\d{1,3}){3})(?:\s*\/\s*(\d{1,2})|\s+(\d{1,3}(?:\.\d{1,3}){3}))?$/);
  if (!m || m[1].split('.').some((o) => Number(o) > 255)) {
    throw new ToolError('Enter an IPv4 address with a prefix, e.g. 192.168.1.10/24 or 10.0.0.1 255.255.255.0', 'INVALID_CIDR');
  }
  let prefix = 32;
  if (m[2] !== undefined) {
    prefix = Number(m[2]);
    if (prefix > 32) throw new ToolError('The prefix length must be between 0 and 32', 'INVALID_CIDR');
  } else if (m[3]) {
    const mask = ipToInt(m[3]);
    const inverted = ~mask >>> 0;
    // A valid mask is a run of ones followed by zeros
    if ((inverted & (inverted + 1)) !== 0) throw new ToolError(`${m[3]} is not a valid subnet mask`, 'INVALID_MASK');
    prefix = 32 - Math.log2(inverted + 1);
  }
  return { ip: ipToInt(m[1]), prefix };
}

export function subnetInfo(input: string) {
  const { ip, prefix } = parseCidr(input);
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const network = (ip & mask) >>> 0;
  const broadcast = (network | (~mask >>> 0)) >>> 0;
  const total = 2 ** (32 - prefix);
  const usable = prefix >= 31 ? total : total - 2;
  const first = prefix >= 31 ? network : network + 1;
  const last = prefix >= 31 ? broadcast : broadcast - 1;
  const firstOctet = ip >>> 24;
  const ipClass = firstOctet < 128 ? 'A' : firstOctet < 192 ? 'B' : firstOctet < 224 ? 'C' : firstOctet < 240 ? 'D (multicast)' : 'E (reserved)';
  const isPrivate = (ip >>> 24 === 10) || (ip >>> 20 === 0xac1) || (ip >>> 16 === 0xc0a8);
  return {
    address: intToIp(ip),
    cidr: `${intToIp(network)}/${prefix}`,
    netmask: intToIp(mask),
    wildcard: intToIp(~mask >>> 0),
    network: intToIp(network),
    broadcast: intToIp(broadcast),
    firstHost: intToIp(first),
    lastHost: intToIp(last),
    total,
    usable,
    ipClass,
    scope: isPrivate ? 'Private' : 'Public',
    binaryMask: intToIp(mask).split('.').map((o) => Number(o).toString(2).padStart(8, '0')).join('.'),
  };
}

// ---------- IPv6 subnets (BigInt) ----------

export function parseIpv6(addr: string): bigint {
  let a = addr.trim().toLowerCase();
  const v4 = a.match(/(\d+\.\d+\.\d+\.\d+)$/)?.[1];
  if (v4) {
    const n = ipToInt(v4);
    a = a.replace(v4, `${(n >>> 16).toString(16)}:${(n & 0xffff).toString(16)}`);
  }
  if (!/^[0-9a-f:]+$/.test(a) || (a.match(/::/g) ?? []).length > 1) throw new ToolError(`"${addr}" is not a valid IPv6 address`, 'INVALID_IPV6');
  const [head, tail] = a.split('::');
  const h = head ? head.split(':') : [];
  const t = tail !== undefined && tail !== '' ? tail.split(':') : [];
  const groups = a.includes('::') ? [...h, ...Array(8 - h.length - t.length).fill('0'), ...t] : h;
  if (groups.length !== 8 || groups.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) throw new ToolError(`"${addr}" is not a valid IPv6 address`, 'INVALID_IPV6');
  return groups.reduce((acc, g) => (acc << 16n) + BigInt(parseInt(g, 16)), 0n);
}

/** Compressed IPv6 text (longest zero run becomes ::) */
export function formatIpv6(n: bigint): string {
  const groups = Array.from({ length: 8 }, (_, i) => Number((n >> BigInt((7 - i) * 16)) & 0xffffn).toString(16));
  let best = { start: -1, len: 0 };
  for (let i = 0; i < 8; ) {
    if (groups[i] !== '0') { i++; continue; }
    let j = i;
    while (j < 8 && groups[j] === '0') j++;
    if (j - i > best.len && j - i > 1) best = { start: i, len: j - i };
    i = j;
  }
  if (best.start < 0) return groups.join(':');
  return `${groups.slice(0, best.start).join(':')}::${groups.slice(best.start + best.len).join(':')}`;
}

const pow2 = (bits: number) => 1n << BigInt(bits);

function formatCount(n: bigint): string {
  return n < 10n ** 15n ? n.toLocaleString('en-US') : `${n.toLocaleString('en-US')} (2^${n.toString(2).length - 1})`;
}

export function subnetInfoV6(input: string) {
  // Loose match here; parseIpv6 gives a precise error for a malformed address
  const m = input.trim().match(/^(\S+?)\s*\/\s*(\d{1,3})$/);
  if (!m) throw new ToolError('Enter an IPv6 address with a prefix, e.g. 2001:db8::/48', 'INVALID_CIDR');
  const prefix = Number(m[2]);
  if (prefix > 128) throw new ToolError('An IPv6 prefix must be between 0 and 128', 'INVALID_CIDR');
  const ip = parseIpv6(m[1]);
  const hostBits = 128 - prefix;
  const mask = ((pow2(128) - 1n) >> BigInt(hostBits)) << BigInt(hostBits);
  const network = ip & mask;
  const last = network | (pow2(hostBits) - 1n);
  return { ip, prefix, network, last, total: pow2(hostBits) };
}

/** Divide a network into equal smaller subnets (lists at most 256) */
export function splitSubnets(network: bigint, prefix: number, newPrefix: number, bits: 32 | 128) {
  if (newPrefix <= prefix) throw new ToolError(`The new prefix must be larger than /${prefix} to split the network`, 'INVALID_SPLIT');
  if (newPrefix > bits) throw new ToolError(`The new prefix can be at most /${bits}`, 'INVALID_SPLIT');
  const count = pow2(newPrefix - prefix);
  const size = pow2(bits - newPrefix);
  const shown = count > 256n ? 256 : Number(count);
  return { count, size, subnets: Array.from({ length: shown }, (_, i) => network + BigInt(i) * size) };
}

// ---------- User agents ----------

export function parseUserAgent(ua: string) {
  const find = (re: RegExp) => ua.match(re);
  const browsers: [string, RegExp][] = [
    ['Microsoft Edge', /Edg(?:e|A|iOS)?\/([\d.]+)/],
    ['Opera', /(?:OPR|Opera)\/([\d.]+)/],
    ['Samsung Internet', /SamsungBrowser\/([\d.]+)/],
    ['Firefox', /(?:Firefox|FxiOS)\/([\d.]+)/],
    ['Chrome', /(?:Chrome|CriOS)\/([\d.]+)/],
    ['Safari', /Version\/([\d.]+).*Safari/],
    ['Internet Explorer', /(?:MSIE |rv:)([\d.]+)\) like Gecko|MSIE ([\d.]+)/],
  ];
  const browser = browsers.find(([, re]) => re.test(ua));
  const browserMatch = browser ? find(browser[1]) : null;

  let os = 'Unknown';
  let m: RegExpMatchArray | null;
  if ((m = find(/Windows NT ([\d.]+)/))) os = `Windows ${{ '10.0': '10/11', '6.3': '8.1', '6.2': '8', '6.1': '7' }[m[1]] ?? m[1]}`;
  else if ((m = find(/Android ([\d.]+)/))) os = `Android ${m[1]}`;
  else if ((m = find(/(?:iPhone|CPU) OS ([\d_]+)/))) os = `iOS ${m[1].replace(/_/g, '.')}`;
  else if ((m = find(/Mac OS X ([\d_.]+)/))) os = `macOS ${m[1].replace(/_/g, '.')}`;
  else if (/CrOS/.test(ua)) os = 'ChromeOS';
  else if (/Linux/.test(ua)) os = 'Linux';

  const bot = find(/(Googlebot|Bingbot|DuckDuckBot|Baiduspider|YandexBot|Slurp|facebookexternalhit|Twitterbot|GPTBot|ClaudeBot|bot|crawler|spider)/i);
  const device = bot ? 'Bot / crawler' : /iPad|Tablet/.test(ua) ? 'Tablet' : /Mobi|iPhone|Android/.test(ua) ? 'Mobile' : 'Desktop';
  const engine = /Gecko\/\d/.test(ua) && /Firefox/.test(ua) ? 'Gecko' : /AppleWebKit/.test(ua) ? (/Chrome|CriOS|Edg|OPR/.test(ua) ? 'Blink' : 'WebKit') : /Trident/.test(ua) ? 'Trident' : 'Unknown';
  // Crawlers: name the bot itself rather than reporting an unknown browser
  const botVersion = bot ? ua.match(new RegExp(`${bot[1]}/([\\d.]+)`, 'i'))?.[1] : undefined;
  return {
    browser: browser ? `${browser[0]} ${browserMatch?.[1] ?? browserMatch?.[2] ?? ''}`.trim() : bot ? `${bot[1]}${botVersion ? ` ${botVersion}` : ''} (crawler)` : 'Unknown',
    engine: engine === 'Unknown' && bot ? '—' : engine,
    os: os === 'Unknown' && bot ? '—' : os,
    device,
    bot: bot ? bot[1] : null,
  };
}

// ---------- Domain names ----------

const PREFIXES = ['get', 'try', 'my', 'go', 'the', 'hey', 'use', 'join', 'meet', 'hello'];
const SUFFIXES = ['hq', 'app', 'hub', 'ly', 'ify', 'labs', 'now', 'io', 'zone', 'base', 'kit', 'spot', 'co', 'works', 'studio', 'site'];

export type DomainStyle = 'all' | 'exact' | 'prefix' | 'suffix';

export interface DomainOptions {
  style?: DomainStyle;
  /** Longest name allowed, not counting the extension (0 = no limit) */
  maxLength?: number;
  hyphens?: boolean;
}

/** Brandable domain ideas: exact matches first, then prefixed and suffixed names, each with every extension */
export function generateDomains(keywords: string[], tlds: string[], max: number, opts: DomainOptions = {}): string[] {
  const { style = 'all', maxLength = 0, hyphens = true } = opts;
  const words = keywords.map((k) => k.toLowerCase().replace(/[^a-z0-9]/g, '')).filter(Boolean);
  if (!words.length) throw new ToolError('Enter one or more keywords (letters and numbers)', 'MISSING_KEYWORDS');
  const joined = words.join('');
  const bases = words.length > 1 ? [joined] : words;
  const names: string[] = [];
  if (style === 'all' || style === 'exact') {
    names.push(joined);
    if (words.length > 1) {
      if (hyphens) names.push(words.join('-'));
      names.push([...words].reverse().join(''));
      names.push(...words);
    }
  }
  if (style === 'all' || style === 'prefix') bases.forEach((b) => PREFIXES.forEach((p) => names.push(p + b)));
  if (style === 'all' || style === 'suffix') bases.forEach((b) => SUFFIXES.forEach((s) => names.push(b + s)));

  const out: string[] = [];
  for (const name of new Set(names)) {
    // Domain labels are 1-63 characters and cannot start or end with a hyphen
    if (name.length < 2 || name.length > 63 || (maxLength && name.length > maxLength)) continue;
    for (const tld of tlds) {
      out.push(`${name}.${tld}`);
      if (out.length >= max) return out;
    }
  }
  return out;
}

/** Most names checked per run, to stay polite to the public resolver */
const AVAILABILITY_LIMIT = 50;

/**
 * Quick availability hint using public DNS (Cloudflare DNS-over-HTTPS).
 * A name with no DNS at all (NXDOMAIN) is usually unregistered; this is a hint, not a guarantee.
 */
export async function dnsAvailability(domains: string[], fetcher: typeof fetch = fetch): Promise<Map<string, string>> {
  const results = new Map<string, string>();
  const queue = [...domains];
  const worker = async () => {
    for (let d = queue.shift(); d; d = queue.shift()) {
      try {
        const res = await fetcher(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(d)}&type=NS`, {
          headers: { Accept: 'application/dns-json' },
          signal: AbortSignal.timeout(8000),
        });
        const data = (await res.json()) as { Status: number };
        results.set(d, data.Status === 3 ? '✓ Likely available' : data.Status === 0 ? '✗ Taken' : '? Unknown');
      } catch {
        results.set(d, '? Could not check');
      }
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  return results;
}

// ---------- Processors ----------

export const processors: ProcessorMap = {
  'user-agent-finder': defineProcessor(z.object({ text: optionalText() }), async ({ text: s }) => {
    const own = !s.trim();
    const ua = s.trim() || (typeof navigator !== 'undefined' ? navigator.userAgent : '');
    if (!ua) throw new ToolError('Paste a user agent string', 'MISSING_UA');
    const info = parseUserAgent(ua);
    const rows: [string, string][] = [
      ['Browser', info.browser],
      ['Rendering engine', info.engine],
      ['Operating system', info.os],
      ['Device type', info.device],
      ...(info.bot ? [['Bot', info.bot] as [string, string]] : []),
    ];
    // Chromium browsers freeze parts of the UA string; Client Hints give the real values for your own browser
    const uaData = own && typeof navigator !== 'undefined' ? (navigator as any).userAgentData : undefined;
    if (uaData?.getHighEntropyValues) {
      try {
        const hints = await uaData.getHighEntropyValues(['platformVersion', 'architecture', 'model', 'fullVersionList', 'bitness']);
        // Skip the deliberate "Not A Brand" decoy; prefer a named browser over plain Chromium
        const real = (hints.fullVersionList ?? []).filter((b: any) => !/not.?a.?brand/i.test(b.brand));
        const brand = real.find((b: any) => b.brand !== 'Chromium') ?? real[0];
        rows.push(
          ['Client Hints: browser', brand ? `${brand.brand} ${brand.version}` : '—'],
          ['Client Hints: platform', `${uaData.platform} ${hints.platformVersion ?? ''}`.trim()],
          ['Client Hints: CPU', [hints.architecture, hints.bitness && `${hints.bitness}-bit`].filter(Boolean).join(', ') || '—'],
          ...(hints.model ? [['Client Hints: device model', hints.model] as [string, string]] : [])
        );
      } catch {
        // hints unavailable
      }
    }
    if (/Mac OS X 10_15_7|Windows NT 10\.0/.test(ua) && /Chrome\//.test(ua)) {
      rows.push(['Note', 'Chrome-based browsers always report "Mac OS X 10.15.7" / "Windows NT 10.0" here (frozen user agent). The real OS version is only available via Client Hints.']);
    }
    rows.push(['User agent', ua]);
    return { result: ua, table: table(['Property', 'Value'], rows) };
  }),

  'ip-subnet-calculator': defineProcessor(
    z.object({
      text: text('Enter an IP address with a prefix, e.g. 192.168.1.10/24'),
      splitPrefix: z.preprocess((v) => (v === '' || v == null ? undefined : v), z.coerce.number().int().min(1).max(128).optional()),
    }),
    ({ text: s, splitPrefix }) => {
      const isV6 = s.includes(':');
      let rows: [string, string | number][];
      let split: ReturnType<typeof splitSubnets> | null = null;
      let splitRows: (string | number)[][] = [];

      if (isV6) {
        const i = subnetInfoV6(s);
        rows = [
          ['Address', formatIpv6(i.ip)],
          ['Network (CIDR)', `${formatIpv6(i.network)}/${i.prefix}`],
          ['First address', formatIpv6(i.network)],
          ['Last address', formatIpv6(i.last)],
          ['Total addresses', formatCount(i.total)],
          ['/64 subnets inside', i.prefix <= 64 ? formatCount(pow2(64 - i.prefix)) : 'None (smaller than a /64)'],
        ];
        if (splitPrefix) {
          split = splitSubnets(i.network, i.prefix, splitPrefix, 128);
          splitRows = split.subnets.map((n, idx) => [idx + 1, `${formatIpv6(n)}/${splitPrefix}`, formatIpv6(n + split!.size - 1n)]);
        }
      } else {
        const i = subnetInfo(s);
        rows = [
          ['Address', i.address],
          ['Network (CIDR)', i.cidr],
          ['Subnet mask', i.netmask],
          ['Wildcard mask', i.wildcard],
          ['Network address', i.network],
          ['Broadcast address', i.broadcast],
          ['First usable host', i.firstHost],
          ['Last usable host', i.lastHost],
          ['Total addresses', i.total.toLocaleString('en-US')],
          ['Usable hosts', i.usable.toLocaleString('en-US')],
          ['Class', i.ipClass],
          ['Scope', i.scope],
          ['Binary mask', i.binaryMask],
        ];
        if (splitPrefix) {
          const prefix = Number(i.cidr.split('/')[1]);
          split = splitSubnets(BigInt(ipToInt(i.network)), prefix, splitPrefix, 32);
          splitRows = split.subnets.map((n, idx) => {
            const start = Number(n), end = Number(n + split!.size - 1n);
            const hosts = splitPrefix >= 31 ? Number(split!.size) : Number(split!.size) - 2;
            return [idx + 1, `${intToIp(start)}/${splitPrefix}`, `${intToIp(splitPrefix >= 31 ? start : start + 1)} - ${intToIp(splitPrefix >= 31 ? end : end - 1)}`, intToIp(end), hosts];
          });
        }
      }

      if (split) {
        return {
          result: splitRows.map((r) => r[1]).join('\n'),
          stats: {
            Network: String(rows[1][1]),
            Subnets: `${formatCount(split.count)} × /${splitPrefix}` + (split.count > 256n ? ' (first 256 shown)' : ''),
            'Addresses each': formatCount(split.size),
          },
          table: isV6
            ? table(['#', 'Subnet', 'Last address'], splitRows)
            : table(['#', 'Subnet', 'Usable hosts range', 'Broadcast', 'Hosts'], splitRows),
        };
      }
      return { result: rows.map(([k, v]) => `${k}: ${v}`).join('\n'), table: table(['Property', 'Value'], rows) };
    }
  ),

  'domain-generator': defineProcessor(
    z.object({
      text: text('Enter one or more keywords'),
      tlds: z.string().optional().default('com, io, app, net'),
      max: z.coerce.number().int().min(1).max(500).optional().default(60),
      style: z.enum(['all', 'exact', 'prefix', 'suffix']).optional().default('all'),
      maxLength: z.coerce.number().int().min(0).max(63).optional().default(0),
      hyphens: bool(true),
      checkAvailability: bool(false),
    }),
    async (o) => {
      const tlds = [...new Set(o.tlds.split(/[\s,]+/).map((t) => t.replace(/^\./, '').toLowerCase()).filter((t) => /^[a-z]{2,24}(\.[a-z]{2,3})?$/.test(t)))];
      if (!tlds.length) throw new ToolError('Enter at least one valid extension, e.g. com', 'MISSING_TLD');
      const domains = generateDomains(o.text.split(/[\s,]+/), tlds, o.max, { style: o.style, maxLength: o.maxLength, hyphens: o.hyphens });
      if (!domains.length) throw new ToolError('No ideas fit your settings - try a longer maximum length or another style', 'NO_IDEAS');

      // The DNS hint is opt-in: it sends the names to Cloudflare's public resolver
      const checked = o.checkAvailability ? await dnsAvailability(domains.slice(0, AVAILABILITY_LIMIT)) : null;
      const rows = domains.map((d) => {
        const name = d.slice(0, d.indexOf('.'));
        return [d, name.length, ...(checked ? [checked.get(d) ?? 'Not checked (limit 50)'] : [])];
      });
      const available = checked ? [...checked.values()].filter((v) => v.startsWith('✓')).length : 0;
      return {
        result: (checked ? domains.filter((d) => checked.get(d)?.startsWith('✓')) : domains).join('\n') || domains.join('\n'),
        stats: {
          Ideas: domains.length,
          Extensions: tlds.map((t) => '.' + t).join(' '),
          ...(checked ? { 'Likely available': `${available} of ${checked.size} checked` } : {}),
        },
        table: table(checked ? ['Domain', 'Length', 'Availability (DNS hint)'] : ['Domain', 'Length'], rows),
      };
    }
  ),

  'url-parser': defineProcessor(z.object({ text: text('Enter a URL') }), ({ text: s }) => parseUrlDetails(s)),

  'http-headers-parser': defineProcessor(
    z.object({ text: text('Paste HTTP headers'), view: z.enum(['headers', 'security']).optional().default('headers') }),
    ({ text: s, view }) => parseHeaders(s, view)
  ),
};

// ---------- URL parser ----------

const DEFAULT_PORTS: Record<string, string> = { 'http:': '80', 'https:': '443', 'ftp:': '21', 'ws:': '80', 'wss:': '443' };

export function parseUrlDetails(input: string) {
  let raw = input.trim();
  const notes: string[] = [];
  if (/\s/.test(raw) && !/^\S+$/.test(raw.replace(/ /g, '%20'))) throw new ToolError('Enter a single URL (it should not contain line breaks)', 'INVALID_URL');
  if (/ /.test(raw)) notes.push('The URL contained spaces; they were encoded as %20.');
  if (raw.startsWith('//')) {
    raw = 'https:' + raw;
    notes.push('Protocol-relative URL (//...): assumed https.');
  } else if (!/^[a-z][a-z0-9+.-]*:/i.test(raw) || /^[^:/]+:\d+(\/|$)/.test(raw)) {
    raw = 'https://' + raw;
    notes.push('No scheme given: assumed https://.');
  }
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new ToolError('That is not a valid URL. Check for typos such as a missing dot or stray characters.', 'INVALID_URL');
  }

  const unicodeHost = url.hostname ? domainToUnicode(url.hostname) : '';
  const isIdn = unicodeHost !== url.hostname;
  const lookalike = unicodeHost ? mixedScriptLabels(unicodeHost) : [];
  if (lookalike.length) notes.push(`⚠ "${lookalike.join('", "')}" mixes alphabets (e.g. Latin and Cyrillic) - a common trick in phishing links.`);
  if (url.password) notes.push('⚠ This URL contains a password. Avoid sharing links with credentials in them.');
  if (url.protocol === 'http:') notes.push('Uses plain http:// - the connection is not encrypted.');

  const segments = url.pathname.split('/').filter(Boolean).map(safeDecode);
  const last = segments.at(-1) ?? '';
  const ext = /\.[a-z0-9]{1,8}$/i.test(last) ? last.split('.').pop()!.toLowerCase() : '';
  const params = [...url.searchParams.entries()];
  const keyCount = new Map<string, number>();
  params.forEach(([k]) => keyCount.set(k, (keyCount.get(k) ?? 0) + 1));
  const repeated = [...keyCount].filter(([, n]) => n > 1).map(([k]) => k);
  if (repeated.length) notes.push(`Repeated parameter${repeated.length > 1 ? 's' : ''}: ${repeated.join(', ')} (servers handle duplicates differently).`);
  const clean = stripTracking(url.toString());

  const rows: (string | number)[][] = [
    ['Protocol', url.protocol.replace(/:$/, '')],
    ...(url.username ? [['Username', safeDecode(url.username)]] : []),
    ...(url.password ? [['Password', '•'.repeat(Math.min(url.password.length, 8)) + ' (hidden)']] : []),
    ['Host', url.hostname || '—'],
    ...(isIdn ? [['Host (Unicode)', unicodeHost]] : []),
    ...(url.hostname && /\.[a-z]{2,}$/i.test(url.hostname) ? [['Top-level domain', '.' + url.hostname.split('.').pop()]] : []),
    ['Port', url.port || (DEFAULT_PORTS[url.protocol] ? `${DEFAULT_PORTS[url.protocol]} (default)` : '—')],
    ['Path', safeDecode(url.pathname) || '/'],
    ...(segments.length ? [['Path segments', segments.join('  ›  ')]] : []),
    ...(ext ? [['File type', ext]] : []),
    ['Query string', url.search || '—'],
    ['Fragment', url.hash ? safeDecode(url.hash) : '—'],
    ['Origin', url.origin === 'null' ? '—' : url.origin],
  ];
  const paramRows = params.map(([k, v]) => [`?${k}`, isTrackingParam(k) ? `${v}  (tracking)` : v]);
  return {
    result: [
      ...rows.map(([k, v]) => `${k}: ${v}`),
      ...(params.length ? ['', 'Query parameters:', ...params.map(([k, v]) => `${k} = ${v}`)] : []),
      ...(clean.removed.length ? ['', `Without tracking: ${clean.url}`] : []),
      ...(notes.length ? ['', ...notes] : []),
    ].join('\n'),
    stats: {
      'Query parameters': params.length,
      ...(clean.removed.length ? { 'Tracking parameters': clean.removed.join(', '), 'Clean URL': clean.url } : {}),
      ...(notes.length ? { Notes: notes.join(' ') } : {}),
    },
    table: table(['Part', 'Value'], [...rows, ...paramRows]),
  };
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

// ---------- HTTP headers ----------

const HEADER_INFO: Record<string, string> = {
  'content-type': 'Type of the body (and its character set)',
  'content-length': 'Size of the body in bytes',
  'content-encoding': 'Compression used on the body (gzip, br)',
  'content-language': 'Language of the content',
  'content-disposition': 'Show inline or download as a file',
  'cache-control': 'How long browsers and CDNs may cache the response',
  expires: 'Old-style cache expiry date (Cache-Control wins)',
  etag: 'Version tag used to check if a cached copy is still fresh',
  'last-modified': 'When the resource last changed',
  age: 'Seconds the response has been in a cache',
  vary: 'Request headers that change the response (affects caching)',
  location: 'Where a redirect points to',
  'set-cookie': 'Stores a cookie in the browser',
  cookie: 'Cookies sent by the browser',
  server: 'Web server software (consider hiding the version)',
  'x-powered-by': 'Framework that built the page (best removed - it helps attackers)',
  date: 'When the response was generated',
  connection: 'Keep the connection open or close it',
  'keep-alive': 'Connection reuse settings',
  'transfer-encoding': 'How the body is sent (e.g. chunked)',
  'accept-ranges': 'Whether partial downloads are supported',
  'access-control-allow-origin': 'CORS: which other websites may read this response',
  'access-control-allow-methods': 'CORS: allowed request methods',
  'access-control-allow-headers': 'CORS: allowed request headers',
  'access-control-allow-credentials': 'CORS: whether cookies may be sent cross-site',
  'strict-transport-security': 'HSTS: forces HTTPS for future visits',
  'content-security-policy': 'CSP: limits where scripts, styles and media may load from',
  'content-security-policy-report-only': 'CSP in test mode: reports violations without blocking',
  'x-content-type-options': 'Stops browsers guessing (sniffing) the content type',
  'x-frame-options': 'Controls whether other sites may embed the page in a frame',
  'referrer-policy': 'How much of the URL is shared when following links',
  'permissions-policy': 'Turns browser features (camera, location...) on or off',
  'cross-origin-opener-policy': 'Isolates the window from cross-origin popups',
  'cross-origin-embedder-policy': 'Requires cross-origin resources to opt in',
  'cross-origin-resource-policy': 'Who may load this resource',
  'x-xss-protection': 'Legacy XSS filter (obsolete - modern browsers ignore it)',
  'alt-svc': 'Advertises HTTP/3 or other protocols',
  via: 'Proxies the response passed through',
  'cf-ray': 'Cloudflare request ID',
  'cf-cache-status': 'Cloudflare cache result (HIT, MISS...)',
  'x-cache': 'CDN cache result',
  'user-agent': 'The browser or client making the request',
  host: 'The domain being requested',
  accept: 'Content types the client accepts',
  'accept-encoding': 'Compression the client understands',
  'accept-language': 'Preferred languages',
  authorization: 'Credentials for the request (keep secret!)',
  referer: 'The page the request came from',
  origin: 'The site making a cross-origin request',
  'if-none-match': 'Conditional request using an ETag',
  'if-modified-since': 'Conditional request using a date',
  link: 'Related resources (preload, canonical...)',
  'retry-after': 'When to try again (with 429 or 503)',
  'www-authenticate': 'How to log in (with 401)',
};

// `fix` is a safe starting value, ready to paste into a server config
const SECURITY_HEADERS: { name: string; label: string; advice: string; fix: string; check?: (v: string) => string | null }[] = [
  {
    name: 'strict-transport-security', label: 'Strict-Transport-Security', advice: 'max-age=31536000; includeSubDomains', fix: 'max-age=31536000; includeSubDomains',
    check: (v) => (Number(v.match(/max-age=(\d+)/i)?.[1] ?? 0) < 15552000 ? 'max-age is under 6 months' : null),
  },
  {
    name: 'content-security-policy', label: 'Content-Security-Policy', advice: "default-src 'self' (then allow what the site needs)", fix: "default-src 'self'; frame-ancestors 'self'",
    check: (v) => (/'unsafe-inline'|'unsafe-eval'/.test(v) ? "allows 'unsafe-inline' or 'unsafe-eval'" : null),
  },
  { name: 'x-content-type-options', label: 'X-Content-Type-Options', advice: 'nosniff', fix: 'nosniff', check: (v) => (v.toLowerCase() !== 'nosniff' ? 'should be "nosniff"' : null) },
  { name: 'x-frame-options', label: 'X-Frame-Options', advice: 'DENY or SAMEORIGIN (or CSP frame-ancestors)', fix: 'SAMEORIGIN' },
  { name: 'referrer-policy', label: 'Referrer-Policy', advice: 'strict-origin-when-cross-origin', fix: 'strict-origin-when-cross-origin', check: (v) => (/unsafe-url/i.test(v) ? 'unsafe-url leaks full URLs' : null) },
  { name: 'permissions-policy', label: 'Permissions-Policy', advice: 'camera=(), microphone=(), geolocation=()', fix: 'camera=(), microphone=(), geolocation=()' },
  { name: 'cross-origin-opener-policy', label: 'Cross-Origin-Opener-Policy', advice: 'same-origin', fix: 'same-origin' },
];

export function parseHeaders(input: string, view: 'headers' | 'security' = 'headers') {
  const blocks: { status: string; headers: [string, string][] }[] = [];
  let current: { status: string; headers: [string, string][] } = { status: '', headers: [] };
  for (const rawLine of input.split(/\r?\n/)) {
    if (!rawLine.trim()) continue;
    // Obsolete line folding: a line starting with whitespace continues the previous header
    if (/^[ \t]/.test(rawLine) && current.headers.length) {
      current.headers[current.headers.length - 1][1] += ' ' + rawLine.trim();
      continue;
    }
    const line = rawLine.trim();
    if (/^HTTP\/[\d.]+\s+\d{3}/i.test(line) || /^(GET|POST|PUT|DELETE|PATCH|HEAD|OPTIONS|CONNECT|TRACE)\s+\S/.test(line)) {
      if (current.status || current.headers.length) blocks.push(current);
      current = { status: line, headers: [] };
      continue;
    }
    // HTTP/2 pseudo-headers as copied from browser dev tools, e.g. ":status: 200"
    const idx = line.startsWith(':') ? line.indexOf(':', 1) : line.indexOf(':');
    if (idx <= 0) throw new ToolError(`Could not read the line "${line.slice(0, 60)}" - each header should look like "Name: value"`, 'INVALID_HEADER');
    current.headers.push([line.slice(0, idx).trim(), line.slice(idx + 1).trim()]);
  }
  blocks.push(current);
  const block = blocks.at(-1)!;
  const rows = block.headers;
  if (!rows.length) throw new ToolError('No headers found - paste lines like "Content-Type: text/html"', 'NO_HEADERS');

  // Repeated headers (e.g. several Set-Cookie lines) become arrays in the JSON
  const json: Record<string, string | string[]> = {};
  for (const [k, v] of rows) {
    const existing = json[k];
    json[k] = existing === undefined ? v : Array.isArray(existing) ? [...existing, v] : [existing, v];
  }
  const values = new Map<string, string>();
  rows.forEach(([k, v]) => values.set(k.toLowerCase(), v));
  const isRequest = /^[A-Z]+\s/.test(block.status) || values.has('user-agent') || values.has('host');

  const cookieIssues = rows
    .filter(([k]) => k.toLowerCase() === 'set-cookie')
    .map(([, v]) => {
      const missing = [!/;\s*secure/i.test(v) && 'Secure', !/;\s*httponly/i.test(v) && 'HttpOnly', !/;\s*samesite=/i.test(v) && 'SameSite'].filter(Boolean);
      return { name: v.split('=')[0], missing };
    });

  const audit = SECURITY_HEADERS.map((h) => {
    const v = values.get(h.name);
    const frameAncestors = h.name === 'x-frame-options' && /frame-ancestors/i.test(values.get('content-security-policy') ?? '');
    const problem = v && h.check ? h.check(v) : null;
    const state = v ? (problem ? `⚠ ${problem}` : '✓ Present') : frameAncestors ? '✓ Covered by CSP frame-ancestors' : '✗ Missing';
    return { ...h, value: v, state };
  });
  const good = audit.filter((a) => a.state.startsWith('✓')).length;
  const missing = audit.filter((a) => a.state.startsWith('✗')).map((a) => a.label);
  const leaks = ['server', 'x-powered-by', 'x-aspnet-version'].filter((h) => values.has(h) && /\d/.test(values.get(h)!)).map((h) => `${h}: ${values.get(h)}`);

  const stats: Record<string, string | number> = {
    ...(block.status ? { [isRequest ? 'Request line' : 'Status line']: block.status } : {}),
    Headers: rows.length,
    ...(blocks.length > 1 ? { Responses: `${blocks.length} found - showing the last one` } : {}),
    ...(!isRequest ? { 'Security headers': `${good} / ${audit.length}` } : {}),
    ...(!isRequest && missing.length ? { Missing: missing.join(', ') } : {}),
    ...(cookieIssues.length ? { Cookies: `${cookieIssues.length}${cookieIssues.some((c) => c.missing.length) ? ` (${cookieIssues.filter((c) => c.missing.length).map((c) => `${c.name} lacks ${c.missing.join('/')}`).join('; ')})` : ' (all flags set)'}` } : {}),
    ...(leaks.length ? { 'Version leak': leaks.join(', ') } : {}),
  };

  if (view === 'security') {
    return {
      result: audit.some((a) => !a.state.startsWith('✓'))
        ? [
            '# Headers to add or fix (test before deploying - a strict CSP can break pages):',
            ...audit.filter((a) => !a.state.startsWith('✓')).map((a) => `${a.label}: ${a.fix}`),
          ].join('\n')
        : '✓ All checked security headers are present.',
      stats,
      table: table(['Header', 'Status', 'Value', 'Recommended'], audit.map((a) => [a.label, a.state, a.value ?? '—', a.advice])),
    };
  }
  return {
    result: JSON.stringify(json, null, 2),
    stats,
    table: table(['Header', 'Value', 'What it does'], rows.map(([k, v]) => [k, v, HEADER_INFO[k.toLowerCase()] ?? (k.toLowerCase().startsWith('x-') ? 'Custom (non-standard) header' : '—')])),
  };
}
