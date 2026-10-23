import 'server-only';
import { z } from 'zod';
import dns from 'dns/promises';
import net from 'net';
import zlib from 'zlib';
import type tls from 'tls';
import type { MxRecord, RecordWithTtl } from 'dns';
import { promisify } from 'util';
import { X509Certificate } from 'crypto';
import { domainToASCII } from 'url';
import { defineProcessor, ProcessorMap, ToolError, table, num, bool } from '../define';
import { followRedirects, httpRequest, parseHttpUrl, resolvePublic, smtpProbe, tcpConnect, tlsCertificate, type Hop } from '@/lib/net';
import { domainToUnicode, mixedScriptLabels } from '@/lib/punycode';
import { daysBetween, explainStatus, htmlTitle, humanAge, isShortener, metaRefreshTarget, statusClass, stripTracking } from '@/lib/url-tools';
import { isIpBlocked } from '@/lib/security';
import { classifyIp, expandIpv6, formatTtl, ipv4ToInt, reverseName } from '@/lib/ip';
import { imageSize, pageResources, parseThemeHeader, readMeta, wordpressAssets, type ResourceKind } from '@/lib/html-meta';
import { MARK, metaChecks, scoreChecks, titlePixels } from '@/lib/seo-audit';

/**
 * Server-side network tools. All outbound traffic goes through lib/net (SSRF-safe).
 */

const target = (message = 'Enter a URL or hostname') => z.string().trim().min(1, message).max(2000);

/** Hostname from user input that may be a URL, host:port or bare host */
function hostOf(input: string): string {
  const s = input.trim();
  try {
    if (s.includes('://')) return new URL(s).hostname.replace(/^\[|\]$/g, '');
  } catch {
    // fall through
  }
  if (net.isIP(s.replace(/^\[|\]$/g, ''))) return s.replace(/^\[|\]$/g, '');
  return s.replace(/\/.*$/, '').replace(/:\d+$/, '');
}

// ---------- Currency (cached) ----------

const rateCache = new Map<string, { at: number; rates: Record<string, number>; date: string }>();

async function exchangeRates(base: string) {
  const cached = rateCache.get(base);
  if (cached && Date.now() - cached.at < 60 * 60 * 1000) return cached;
  // Fixed, trusted API host (European Central Bank reference rates, no API key)
  const res = await fetch(`https://api.frankfurter.dev/v1/latest?base=${encodeURIComponent(base)}`, {
    signal: AbortSignal.timeout(10_000),
    headers: { 'User-Agent': 'AllTools/1.0 (+https://alltools.local/about)' },
  });
  if (!res.ok) throw new ToolError('Exchange rates are unavailable right now. Please try again later.', 'RATES_UNAVAILABLE');
  const data = (await res.json()) as { rates: Record<string, number>; date: string };
  const entry = { at: Date.now(), rates: { ...data.rates, [base]: 1 }, date: data.date };
  rateCache.set(base, entry);
  return entry;
}

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'JPY', 'CNY', 'AUD', 'CAD', 'CHF', 'SGD', 'HKD', 'NZD', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'HUF', 'RON', 'TRY', 'ZAR', 'BRL', 'MXN', 'KRW', 'IDR', 'MYR', 'PHP', 'THB', 'ILS', 'ISK', 'BGN'] as const;

// ---------- DNS ----------

const RESOLVERS: Record<string, { label: string; servers: string[] | null }> = {
  system: { label: 'Our server\'s resolver', servers: null },
  google: { label: 'Google (8.8.8.8)', servers: ['8.8.8.8', '8.8.4.4'] },
  cloudflare: { label: 'Cloudflare (1.1.1.1)', servers: ['1.1.1.1', '1.0.0.1'] },
  quad9: { label: 'Quad9 (9.9.9.9)', servers: ['9.9.9.9', '149.112.112.112'] },
};

const DNS_TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'NS', 'TXT', 'SOA', 'CAA', 'SRV'] as const;
type DnsType = (typeof DNS_TYPES)[number];
type DnsAnswer = { type: DnsType; ttl?: number; value: string };

async function queryDns(resolver: dns.Resolver, name: string, type: DnsType): Promise<DnsAnswer[]> {
  switch (type) {
    case 'A':
      return (await resolver.resolve4(name, { ttl: true })).map((r) => ({ type, ttl: r.ttl, value: r.address }));
    case 'AAAA':
      return (await resolver.resolve6(name, { ttl: true })).map((r) => ({ type, ttl: r.ttl, value: r.address }));
    case 'CNAME':
      return (await resolver.resolveCname(name)).map((value) => ({ type, value }));
    case 'MX':
      return (await resolver.resolveMx(name)).sort((a, b) => a.priority - b.priority).map((r) => ({ type, value: `${r.priority} ${r.exchange}` }));
    case 'NS':
      return (await resolver.resolveNs(name)).sort().map((value) => ({ type, value }));
    case 'TXT':
      return (await resolver.resolveTxt(name)).map((chunks) => ({ type, value: chunks.join('') }));
    case 'SOA': {
      const r = await resolver.resolveSoa(name);
      return [{ type, ttl: r.minttl, value: `primary ${r.nsname}, admin ${r.hostmaster.replace('.', '@')}, serial ${r.serial}` }];
    }
    case 'CAA':
      return (await resolver.resolveCaa(name)).map((r: any) => ({
        type,
        value: `${r.critical ? 'critical ' : ''}${Object.entries(r).filter(([k]) => k !== 'critical').map(([k, v]) => `${k} "${v}"`).join(' ')}`,
      }));
    case 'SRV':
      return (await resolver.resolveSrv(name)).map((r) => ({ type, value: `priority ${r.priority}, weight ${r.weight}, port ${r.port}, ${r.name}` }));
  }
}

const isNoData = (e: unknown) => ['ENODATA', 'ENOTFOUND', 'ESERVFAIL', 'EREFUSED'].includes((e as NodeJS.ErrnoException).code ?? '');

// ---------- IP ownership (RDAP) ----------

async function ipOwnership(ip: string): Promise<Record<string, string> | null> {
  try {
    const res = await fetch(`https://rdap.org/ip/${encodeURIComponent(ip)}`, {
      signal: AbortSignal.timeout(10_000),
      headers: { Accept: 'application/rdap+json', 'User-Agent': 'AllTools/1.0 (+https://alltools.local/about)' },
    });
    if (!res.ok) return null;
    const d: any = await res.json();
    const vcardName = (e: any) => e?.vcardArray?.[1]?.find((v: any) => v[0] === 'fn')?.[3];
    const org =
      vcardName(d.entities?.find((e: any) => e.roles?.includes('registrant'))) ??
      vcardName(d.entities?.find((e: any) => e.roles?.some((r: string) => ['administrative', 'technical', 'abuse'].includes(r)))) ??
      d.remarks?.[0]?.description?.[0];
    const cidr = d.cidr0_cidrs?.map((c: any) => `${c.v4prefix ?? c.v6prefix}/${c.length}`).join(', ');
    // ARIN has no top-level country; fall back to the last line of the registrant's postal address
    const registrant = d.entities?.find((e: any) => e.roles?.includes('registrant')) ?? d.entities?.[0];
    const adr = registrant?.vcardArray?.[1]?.find((v: any) => v[0] === 'adr');
    const addressCountry = adr?.[1]?.label?.split('\n').pop()?.trim() || adr?.[3]?.[6] || undefined;
    const registry = new URL(res.url).hostname.replace(/^rdap\./, '').split('.')[0].toUpperCase();
    return {
      'Network name': d.name ?? '—',
      Organisation: org ?? '—',
      Country: d.country ?? addressCountry ?? '—',
      'Address block': cidr || (d.startAddress ? `${d.startAddress} - ${d.endAddress}` : '—'),
      Registry: registry,
      Registered: d.events?.find((e: any) => e.eventAction === 'registration')?.eventDate?.slice(0, 10) ?? '—',
    };
  } catch {
    return null;
  }
}

// ---------- Domains (RDAP) ----------

/** RDAP record for a domain, or null when the registry has none */
async function rdapDomain(domain: string): Promise<any | null> {
  // RDAP is the modern, structured replacement for WHOIS; rdap.org redirects to the right registry
  const res = await fetch(`https://rdap.org/domain/${encodeURIComponent(domain)}`, {
    signal: AbortSignal.timeout(15_000),
    // rdap.org rejects requests without a descriptive User-Agent
    headers: { Accept: 'application/rdap+json', 'User-Agent': 'AllTools/1.0 (+https://alltools.local/about)' },
  }).catch(() => {
    throw new ToolError('The registry did not answer in time. Please try again.', 'RDAP_TIMEOUT');
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new ToolError(`The registry lookup failed (HTTP ${res.status}). Please try again later.`, 'RDAP_ERROR');
  return { ...(await res.json()), __url: res.url };
}

/** What the EPP domain status codes mean, in RDAP's spelling */
const DOMAIN_STATUS: Record<string, string> = {
  active: 'normal, no restrictions',
  'client transfer prohibited': 'transfer lock on (protects against theft)',
  'server transfer prohibited': 'registry transfer lock',
  'client delete prohibited': 'cannot be deleted by mistake',
  'server delete prohibited': 'registry blocks deletion',
  'client update prohibited': 'details locked against changes',
  'server update prohibited': 'registry blocks changes',
  'client renew prohibited': 'renewal blocked by the registrar',
  'server renew prohibited': 'renewal blocked by the registry',
  'client hold': '⚠ suspended by the registrar - the site will not resolve',
  'server hold': '⚠ suspended by the registry - the site will not resolve',
  'redemption period': '⚠ expired and about to be deleted; the owner can still restore it',
  'pending delete': '⚠ will be deleted and released soon',
  'pending transfer': 'moving to another registrar',
  'pending renew': 'renewal in progress',
  'auto renew period': 'recently auto-renewed',
  'add period': 'newly registered (grace period)',
  'renew period': 'recently renewed',
  'transfer period': 'recently transferred',
  inactive: 'no name servers set',
};

// ---------- TLS ----------

function explainCertError(code?: string): string {
  switch (code) {
    case undefined:
      return 'Certificate is not trusted';
    case 'CERT_HAS_EXPIRED':
      return 'The certificate has expired';
    case 'CERT_NOT_YET_VALID':
      return 'The certificate is not valid yet (check the server clock)';
    case 'DEPTH_ZERO_SELF_SIGNED_CERT':
      return 'Self-signed certificate - browsers will show a security warning';
    case 'SELF_SIGNED_CERT_IN_CHAIN':
      return 'The chain ends in an untrusted (self-signed) root';
    case 'UNABLE_TO_VERIFY_LEAF_SIGNATURE':
    case 'UNABLE_TO_GET_ISSUER_CERT':
    case 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY':
      return 'An intermediate certificate is missing - the server should send the full chain';
    case 'CERT_REVOKED':
      return 'The certificate has been revoked';
    case 'ERR_TLS_CERT_ALTNAME_INVALID':
      return 'The certificate is for a different hostname';
    default:
      return `Not trusted (${code})`;
  }
}

// ---------- Redirects ----------

const USER_AGENTS: Record<string, string | undefined> = {
  default: undefined,
  chrome: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1',
  googlebot: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
};

const MAX_STATUS_URLS = 20;

type TraceHop = Hop & { via?: 'meta' };

/** Follow HTTP redirects and, optionally, HTML meta refresh redirects */
async function traceRedirects(input: string, userAgent: string, followMeta: boolean) {
  const headers = USER_AGENTS[userAgent] ? { 'User-Agent': USER_AGENTS[userAgent]! } : undefined;
  const hops: TraceHop[] = [];
  let next = input;
  for (let round = 0; round < 4; round++) {
    const { hops: chain, final } = await followRedirects(next, { headers, maxHops: 10 });
    hops.push(...chain);
    const html = followMeta && final.status === 200 && /html/i.test(final.headers['content-type'] ?? '') ? final.body.toString('utf8') : '';
    const target = html ? metaRefreshTarget(html) : null;
    if (!target) return { hops, final };
    const resolved = new URL(target, chain.at(-1)!.url).toString();
    if (hops.some((h) => h.url === resolved)) throw new ToolError(`Redirect loop (meta refresh back to ${resolved})`, 'REDIRECT_LOOP');
    Object.assign(hops[hops.length - 1], { via: 'meta', location: resolved });
    next = resolved;
  }
  throw new ToolError('Stopped after too many redirects', 'TOO_MANY_REDIRECTS');
}

// ---------- Mail ----------

/** Plain-English meaning of an SMTP EHLO capability */
function capabilityMeaning(cap: string): string {
  const [name, ...args] = cap.split(/[\s=]+/);
  switch (name.toUpperCase()) {
    case 'SIZE':
      return args[0] && Number(args[0]) ? `Largest message accepted: ${(Number(args[0]) / 1048576).toFixed(0)} MB` : 'Announces a maximum message size';
    case 'STARTTLS':
      return 'Can upgrade the connection to encryption';
    case 'AUTH':
      return `Login methods: ${args.join(', ')}`;
    case 'PIPELINING':
      return 'Accepts several commands at once (faster)';
    case '8BITMIME':
      return 'Accepts 8-bit (non-ASCII) message bodies';
    case 'SMTPUTF8':
      return 'Accepts international (Unicode) email addresses';
    case 'ENHANCEDSTATUSCODES':
      return 'Gives detailed error codes such as 5.1.1';
    case 'CHUNKING':
      return 'Can receive large messages in chunks (BDAT)';
    case 'BINARYMIME':
      return 'Accepts binary message content';
    case 'DSN':
      return 'Can send delivery status notifications';
    case 'VRFY':
      return 'Can confirm whether an address exists (often disabled to stop spammers)';
    case 'ETRN':
      return 'Can be asked to flush queued mail for a domain';
    case 'REQUIRETLS':
      return 'Supports requiring TLS for the whole delivery path';
    case 'DELIVERBY':
      return 'Supports delivery deadlines';
    case 'HELP':
      return 'Responds to the HELP command';
    default:
      return /^[a-z0-9-]+\.[a-z]/i.test(cap) ? 'Server greeting (hostname)' : '—';
  }
}

// ---------- Processors ----------

// ---------- Page fetching for the SEO checks ----------

/** Fetches a web page (following redirects) and decodes it as text */
export async function fetchPage(t: string, maxBytes = 3 * 1024 * 1024) {
  const { hops, final } = await followRedirects(t, { maxHops: 6, maxBytes, headers: { 'Accept-Encoding': 'identity', Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8' } });
  if (final.status >= 400) throw new ToolError(`The page returned HTTP ${final.status} ${final.statusText} - check the address`, 'HTTP_ERROR');
  const type = final.headers['content-type'] ?? '';
  if (type && !/html|xml/i.test(type)) throw new ToolError(`That URL returns ${type.split(';')[0]}, not a web page`, 'NOT_HTML');
  const charset = /charset=([\w-]+)/i.exec(type)?.[1] ?? 'utf-8';
  let html: string;
  try {
    html = new TextDecoder(charset).decode(final.body);
  } catch {
    html = new TextDecoder('utf-8').decode(final.body);
  }
  return { html, finalUrl: hops.at(-1)!.url, final, hops };
}


/**
 * Downloads the files a page loads (up to 80, 6 at a time) and records their sizes.
 * Stops starting new downloads after ~20 s or 40 MB, so one check cannot run away.
 */
export async function measureResources(html: string, finalUrl: string, started = Date.now()) {
  const resources = pageResources(html, finalUrl).slice(0, 80);
  const results: { url: string; kind: ResourceKind; bytes: number; status: number | string; encoding?: string }[] = [];
  const queue = [...resources];
  const worker = async () => {
    for (let r = queue.shift(); r; r = queue.shift()) {
      const downloaded = results.reduce((n, x) => n + x.bytes, 0);
      if (Date.now() - started > 20_000 || downloaded > 40 * 1048576) {
        results.push({ ...r, bytes: 0, status: 'skipped (limit reached)' });
        continue;
      }
      try {
        const res = await httpRequest(r.url, { maxBytes: 10 * 1024 * 1024, timeoutMs: 8000, headers: { 'Accept-Encoding': 'identity' } });
        results.push({ ...r, bytes: res.body.length, status: res.status });
      } catch (e) {
        results.push({ ...r, bytes: 0, status: e instanceof ToolError ? 'blocked' : 'failed' });
      }
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return { resources, results };
}

export { titlePixels };

// ---------- Hosting detection ----------

const PROVIDERS: [RegExp, string][] = [
  [/cloudflare/i, 'Cloudflare'],
  [/amazon|aws|cloudfront/i, 'Amazon Web Services'],
  [/google/i, 'Google Cloud'],
  [/microsoft|azure/i, 'Microsoft Azure'],
  [/digitalocean/i, 'DigitalOcean'],
  [/hetzner/i, 'Hetzner'],
  [/ovh/i, 'OVHcloud'],
  [/linode|akamai/i, 'Akamai / Linode'],
  [/fastly/i, 'Fastly'],
  [/vercel/i, 'Vercel'],
  [/netlify/i, 'Netlify'],
  [/github/i, 'GitHub'],
  [/shopify/i, 'Shopify'],
  [/automattic|wordpress/i, 'WordPress.com (Automattic)'],
  [/squarespace/i, 'Squarespace'],
  [/wix/i, 'Wix'],
  [/godaddy/i, 'GoDaddy'],
  [/hostinger/i, 'Hostinger'],
  [/bluehost|unified layer|endurance|newfold/i, 'Newfold Digital (Bluehost, HostGator)'],
  [/siteground/i, 'SiteGround'],
  [/vultr|choopa/i, 'Vultr'],
  [/oracle/i, 'Oracle Cloud'],
  [/alibaba|aliyun/i, 'Alibaba Cloud'],
  [/ionos|1&1/i, 'IONOS'],
];

/** CDNs and platforms that announce themselves in HTTP response headers */
export function detectFromHeaders(h: Record<string, string>): string[] {
  const found: string[] = [];
  const has = (k: string) => k in h;
  const server = (h.server ?? '').toLowerCase();
  if (has('cf-ray') || server.includes('cloudflare')) found.push('Cloudflare');
  if (has('x-amz-cf-id') || /cloudfront/i.test(h.via ?? '')) found.push('Amazon CloudFront');
  if (has('x-vercel-id') || server.includes('vercel')) found.push('Vercel');
  if (has('x-nf-request-id') || server.includes('netlify')) found.push('Netlify');
  if (has('x-github-request-id') || server.includes('github.com')) found.push('GitHub');
  if (/fastly/i.test(h['x-served-by'] ?? '') || has('fastly-debug-digest') || /varnish/i.test(h.via ?? '')) found.push('Fastly / Varnish');
  if (has('x-akamai-transformed') || server.includes('akamai')) found.push('Akamai');
  if (has('x-shopid') || has('x-shopify-stage') || server.includes('shopify')) found.push('Shopify');
  if (has('x-wix-request-id') || server.includes('pepyaka')) found.push('Wix');
  if (server.includes('squarespace')) found.push('Squarespace');
  if (server.includes('gws') || server.includes('google frontend') || has('x-goog-generation')) found.push('Google');
  if (has('x-azure-ref') || server.includes('microsoft-azure')) found.push('Microsoft Azure');
  if (server.includes('flywheel')) found.push('Flywheel');
  if (has('x-kinsta-cache') || server.includes('kinsta')) found.push('Kinsta');
  if (has('x-pantheon-styx-hostname')) found.push('Pantheon');
  if (/wpe|wp engine/i.test(h['x-powered-by'] ?? '') || has('wpe-backend')) found.push('WP Engine');
  return [...new Set(found)];
}

function providerFrom(...texts: (string | undefined)[]): string | undefined {
  const all = texts.filter(Boolean).join(' ');
  return PROVIDERS.find(([re]) => re.test(all))?.[1];
}

export const processors: ProcessorMap = {
  'dns-lookup': defineProcessor(
    z.object({
      target: target('Enter a domain name'),
      type: z.enum([...DNS_TYPES, 'ALL']).optional().default('A'),
      resolver: z.enum(['system', 'google', 'cloudflare', 'quad9']).optional().default('system'),
    }),
    async (o) => {
      const name = hostOf(o.target).toLowerCase();
      if (!/^[a-z0-9_]([a-z0-9_-]*[a-z0-9_])?(\.[a-z0-9_]([a-z0-9_-]*[a-z0-9_])?)+$/i.test(name)) {
        throw new ToolError(`"${name}" is not a valid domain name`, 'INVALID_DOMAIN');
      }
      const resolver = new dns.Resolver({ timeout: 4000, tries: 2 });
      const chosen = RESOLVERS[o.resolver];
      if (chosen.servers) resolver.setServers(chosen.servers);

      const types: DnsType[] = o.type === 'ALL' ? ['A', 'AAAA', 'CNAME', 'MX', 'NS', 'TXT', 'SOA', 'CAA'] : [o.type];
      const started = Date.now();
      let nxdomain = false;
      const results = await Promise.all(
        types.map((t) =>
          queryDns(resolver, name, t).catch((e) => {
            if ((e as NodeJS.ErrnoException).code === 'ENOTFOUND') nxdomain = true;
            if (isNoData(e)) return [] as DnsAnswer[];
            throw new ToolError(`DNS query failed: ${(e as Error).message}`, 'DNS_ERROR');
          })
        )
      );
      const answers = results.flat();
      if (!answers.length && nxdomain) {
        throw new ToolError(`The domain "${name}" does not exist (NXDOMAIN)`, 'NXDOMAIN');
      }
      return {
        result: answers.length ? answers.map((a) => `${a.type}\t${a.value}`).join('\n') : `No ${o.type === 'ALL' ? '' : o.type + ' '}records found for ${name}`,
        stats: {
          Domain: name,
          'Records found': answers.length,
          Resolver: chosen.label,
          'Query time': `${Date.now() - started} ms`,
        },
        table: table(['Type', 'TTL (cache time)', 'Value'], answers.map((a) => [a.type, formatTtl(a.ttl), a.value])),
      };
    }
  ),

  'ip-address-info': defineProcessor(z.object({ target: target('Enter an IP address or hostname') }), async ({ target: t }) => {
    const input = hostOf(t);
    let ips: string[];
    if (net.isIP(input)) ips = [input];
    else {
      try {
        ips = (await dns.lookup(input, { all: true })).map((r) => r.address);
      } catch {
        throw new ToolError(`Could not resolve "${input}" to an IP address`, 'DNS_FAILED');
      }
    }
    const ip = ips[0];
    const version = net.isIP(ip);
    const cls = classifyIp(ip);
    const [hostnames, owner] = await Promise.all([
      cls.isPublic ? dns.reverse(ip).catch(() => [] as string[]) : Promise.resolve([] as string[]),
      cls.isPublic ? ipOwnership(ip) : Promise.resolve(null),
    ]);

    const rows: [string, string][] = [
      ['IP address', ip],
      ['Version', `IPv${version}`],
      ['Type', cls.label],
      ['What this means', cls.note],
      ['Reverse DNS (hostname)', hostnames.join(', ') || '—'],
      ...(owner ? (Object.entries(owner) as [string, string][]) : cls.isPublic ? [['Ownership', 'Registry lookup unavailable right now'] as [string, string]] : []),
      ...(version === 4
        ? ([
            ['Decimal', String(ipv4ToInt(ip))],
            ['Hexadecimal', '0x' + ipv4ToInt(ip).toString(16).toUpperCase().padStart(8, '0')],
            ['Binary', ip.split('.').map((o) => Number(o).toString(2).padStart(8, '0')).join('.')],
          ] as [string, string][])
        : ([['Expanded form', expandIpv6(ip)]] as [string, string][])),
      ['PTR query name', reverseName(ip)],
      ...(ips.length > 1 ? ([['Other addresses for ' + input, ips.slice(1).join(', ')]] as [string, string][]) : []),
    ];

    return {
      result: rows.map(([k, v]) => `${k}: ${v}`).join('\n'),
      stats: {
        'IP address': ip,
        Type: cls.label,
        Organisation: owner?.Organisation ?? (cls.isPublic ? '—' : 'Not applicable'),
        Country: owner?.Country ?? '—',
      },
      table: table(['Property', 'Value'], rows),
    };
  }),

  'website-status-checker': defineProcessor(
    z.object({ target: target('Enter a website URL'), keyword: z.string().trim().max(200).optional().default('') }),
    async ({ target: t, keyword }) => {
      try {
        const { hops, final } = await followRedirects(t, { maxHops: 5, maxBytes: keyword ? 2 * 1024 * 1024 : 64 * 1024, headers: { 'Accept-Encoding': 'identity' } });
        const total = hops.reduce((a, h) => a + h.timeMs, 0);
        const ok = final.status < 400;
        const speed = total < 500 ? 'Fast' : total < 1500 ? 'OK' : 'Slow';
        const size = final.headers['content-length'] ? Number(final.headers['content-length']) : final.truncated ? null : final.body.length;
        let keywordResult: string | undefined;
        if (keyword) {
          const found = final.body.toString('utf8').toLowerCase().includes(keyword.toLowerCase());
          keywordResult = found ? `✓ "${keyword}" found` : `✗ "${keyword}" not found${final.truncated ? ' (checked first 2 MB)' : ''}`;
        }
        const up = ok && (!keyword || keywordResult!.startsWith('✓'));
        return {
          result: `${up ? '✓ Up' : '✗ Problem'} - HTTP ${final.status} ${final.statusText} in ${total} ms`,
          stats: {
            Status: up ? '✓ Up' : ok ? '⚠ Up, keyword missing' : '✗ Error',
            'HTTP code': `${final.status} ${final.statusText}`,
            'Response time': `${total} ms (${speed})`,
            Redirects: hops.length - 1,
            ...(keywordResult ? { 'Keyword check': keywordResult } : {}),
          },
          table: table(
            ['Detail', 'Value'],
            [
              ['Final URL', final.url],
              ['Secure (HTTPS)', final.url.startsWith('https://') ? 'Yes' : 'No - connection is not encrypted'],
              ['Server', final.headers.server ?? '—'],
              ['Content type', final.headers['content-type'] ?? '—'],
              ['Page size', size === null ? 'Over 64 KB' : `${(size / 1024).toFixed(1)} KB`],
              ['Server IP', final.ip],
              ...hops.map((h, i): [string, string] => [`Step ${i + 1}`, `${h.status} ${h.statusText} - ${h.url} (${h.timeMs} ms)`]),
            ]
          ),
        };
      } catch (e) {
        if (e instanceof ToolError && ['BLOCKED_IP', 'BLOCKED_HOST', 'INVALID_URL', 'MISSING_URL'].includes(e.code)) throw e;
        return {
          result: `✗ Down - ${(e as Error).message}`,
          stats: { Status: '✗ Down', Reason: (e as Error).message },
        };
      }
    }
  ),

  // ICMP needs root privileges, so "ping" measures TCP connect time to a port instead
  ping: defineProcessor(
    z.object({
      target: target('Enter a hostname or IP'),
      port: z.string().optional().default('443'),
      customPort: z.coerce.number().int().min(1).max(65535).optional(),
      count: z.coerce.number().int().min(1).max(10).optional().default(4),
    }),
    async (o) => {
      const host = hostOf(o.target);
      const port = o.port === 'custom' ? o.customPort : Number(o.port);
      if (!port || port < 1 || port > 65535) throw new ToolError('Enter a port number between 1 and 65535', 'INVALID_PORT');
      const rows: (string | number)[][] = [];
      const times: number[] = [];
      let ip = '';
      for (let i = 1; i <= o.count; i++) {
        if (i > 1) await new Promise((r) => setTimeout(r, 250));
        const r = await tcpConnect(host, port, 3000);
        ip = r.ip;
        if (r.open) times.push(r.timeMs);
        rows.push([i, r.open ? `${r.timeMs} ms` : r.error ?? 'failed']);
      }
      const loss = Math.round(((o.count - times.length) / o.count) * 100);
      const avg = times.length ? times.reduce((a, b) => a + b, 0) / times.length : null;
      // Jitter: average difference between consecutive times
      const jitter = times.length > 1 ? times.slice(1).reduce((a, t, i) => a + Math.abs(t - times[i]), 0) / (times.length - 1) : 0;
      const quality =
        !times.length ? '✗ Unreachable' : loss > 0 ? '⚠ Unstable (some attempts failed)' : avg! < 50 ? '✓ Excellent' : avg! < 150 ? '✓ Good' : avg! < 300 ? '⚠ Fair' : '⚠ Slow';
      return {
        result: `${host} (${ip}) port ${port}: ${times.length}/${o.count} replies, ${loss}% loss${avg !== null ? `, avg ${Math.round(avg)} ms` : ''}`,
        stats: {
          Host: `${host} (${ip})`,
          Quality: quality,
          'Packet loss': `${loss}%`,
          'Min / Avg / Max': times.length ? `${Math.min(...times)} / ${Math.round(avg!)} / ${Math.max(...times)} ms` : '—',
          Jitter: times.length > 1 ? `${jitter.toFixed(1)} ms` : '—',
        },
        table: table(['Attempt', 'Time'], rows),
      };
    }
  ),

  'ip-to-hostname': defineProcessor(
    z.object({ text: z.string().optional().default(''), target: z.string().optional().default('') }),
    async (o) => {
      const ips = [...new Set((o.text || o.target).split(/[\s,]+/).map((x) => x.trim()).filter(Boolean))];
      if (!ips.length) throw new ToolError('Enter one or more IP addresses', 'MISSING_IP');
      if (ips.length > 20) throw new ToolError('Look up at most 20 IP addresses at a time', 'TOO_MANY');
      const bad = ips.find((ip) => !net.isIP(ip));
      if (bad) throw new ToolError(`"${bad}" is not an IP address`, 'INVALID_IP');

      const rows = await Promise.all(
        ips.map(async (ip) => {
          const cls = classifyIp(ip);
          if (!cls.isPublic) return [ip, '—', `${cls.label} address (no public hostname)`];
          const names = await dns.reverse(ip).catch(() => [] as string[]);
          if (!names.length) return [ip, '—', 'No PTR record'];
          // Forward-confirmed reverse DNS: does the hostname point back to the same IP?
          const forward = await dns.lookup(names[0], { all: true }).then((r) => r.map((a) => a.address)).catch(() => [] as string[]);
          const confirmed = forward.includes(ip);
          return [ip, names.join(', '), confirmed ? '✓ Forward-confirmed' : '⚠ Hostname does not point back to this IP'];
        })
      );
      return {
        result: rows.map((r) => `${r[0]}\t${r[1]}`).join('\n'),
        stats: { 'IPs checked': ips.length, 'Hostnames found': rows.filter((r) => r[1] !== '—').length },
        table: table(['IP address', 'Hostname (PTR)', 'Check'], rows),
      };
    }
  ),

  'hostname-to-ip': defineProcessor(
    z.object({ text: z.string().optional().default(''), target: z.string().optional().default('') }),
    async (o) => {
      const hosts = [...new Set((o.text || o.target).split(/[\s,]+/).map(hostOf).filter(Boolean))];
      if (!hosts.length) throw new ToolError('Enter one or more hostnames', 'MISSING_HOST');
      if (hosts.length > 20) throw new ToolError('Look up at most 20 hostnames at a time', 'TOO_MANY');
      const rows: (string | number)[][] = [];
      for (const host of hosts) {
        const [cname, v4, v6] = await Promise.all([
          dns.resolveCname(host).catch(() => [] as string[]),
          dns.resolve4(host, { ttl: true }).catch(() => [] as RecordWithTtl[]),
          dns.resolve6(host, { ttl: true }).catch(() => [] as RecordWithTtl[]),
        ]);
        if (cname.length) rows.push([host, 'Alias (CNAME)', cname.join(', '), '—']);
        v4.forEach((r) => rows.push([host, 'IPv4', r.address, formatTtl(r.ttl)]));
        v6.forEach((r) => rows.push([host, 'IPv6', r.address, formatTtl(r.ttl)]));
        if (!cname.length && !v4.length && !v6.length) rows.push([host, '—', 'No addresses found', '—']);
      }
      const addresses = rows.filter((r) => r[1] === 'IPv4' || r[1] === 'IPv6');
      return {
        result: addresses.map((r) => r[2]).join('\n') || 'No addresses found',
        stats: {
          Hostnames: hosts.length,
          'IPv4 addresses': rows.filter((r) => r[1] === 'IPv4').length,
          'IPv6 addresses': rows.filter((r) => r[1] === 'IPv6').length,
        },
        table: table(['Hostname', 'Type', 'Address', 'TTL'], rows),
      };
    }
  ),

  'mx-lookup': defineProcessor(z.object({ target: target('Enter a domain') }), async ({ target: t }) => {
    const domain = hostOf(t.includes('@') ? t.split('@').pop()! : t).toLowerCase();
    const [mx, txt, dmarc] = await Promise.all([
      dns.resolveMx(domain).catch(() => [] as MxRecord[]),
      dns.resolveTxt(domain).catch(() => [] as string[][]),
      dns.resolveTxt(`_dmarc.${domain}`).catch(() => [] as string[][]),
    ]);
    const records = mx.sort((a, b) => a.priority - b.priority);
    // RFC 7505 "null MX": the domain explicitly accepts no email
    const nullMx = records.length === 1 && (records[0].exchange === '' || records[0].exchange === '.');
    const spf = txt.map((c) => c.join('')).find((v) => v.toLowerCase().startsWith('v=spf1'));
    const dmarcRecord = dmarc.map((c) => c.join('')).find((v) => v.toLowerCase().startsWith('v=dmarc1'));
    const dmarcPolicy = dmarcRecord?.match(/;\s*p=(\w+)/i)?.[1]?.toLowerCase();

    const rows: (string | number)[][] = await Promise.all(
      nullMx ? [] : records.map(async (r) => ['MX', r.priority, r.exchange, (await dns.resolve4(r.exchange).catch(() => [] as string[])).join(', ') || '—'])
    );
    rows.push(['SPF', '—', spf ?? 'Not found', '—']);
    rows.push(['DMARC', '—', dmarcRecord ?? 'Not found', '—']);

    const policyNote: Record<string, string> = { reject: '✓ reject (strongest)', quarantine: '✓ quarantine', none: '⚠ none (monitoring only)' };
    return {
      result: nullMx
        ? `${domain} publishes a "null MX" record: it does not accept email.`
        : records.length
          ? records.map((r) => `${r.priority} ${r.exchange}`).join('\n')
          : `No MX records found for ${domain} - it cannot receive email.`,
      stats: {
        Domain: domain,
        'Receives email': nullMx ? '✗ No (null MX)' : records.length ? `✓ Yes (${records.length} server${records.length === 1 ? '' : 's'})` : '✗ No MX records',
        SPF: spf ? '✓ Found' : '✗ Missing',
        DMARC: dmarcPolicy ? policyNote[dmarcPolicy] ?? dmarcPolicy : '✗ Missing',
      },
      table: table(['Record', 'Priority', 'Value', 'Mail server IP'], rows),
    };
  }),

  'whats-my-ip': defineProcessor(
    z.object({
      clientIp: z.string().optional().default(''),
      clientUserAgent: z.string().optional().default(''),
      clientLanguage: z.string().optional().default(''),
    }),
    async (o) => {
      const ip = o.clientIp.replace(/^::ffff:/, '') || 'Unknown';
      const valid = net.isIP(ip) > 0;
      const cls = valid ? classifyIp(ip) : null;
      const [hostnames, owner] = await Promise.all([
        cls?.isPublic ? dns.reverse(ip).catch(() => [] as string[]) : Promise.resolve([] as string[]),
        cls?.isPublic ? ipOwnership(ip) : Promise.resolve(null),
      ]);
      const type = !cls ? '—' : cls.label === 'Loopback' ? 'Local (this computer - you are running the site locally)' : cls.isPublic ? 'Public' : cls.label;
      return {
        result: ip,
        stats: {
          'Your IP address': ip,
          Version: valid ? `IPv${net.isIP(ip)}` : '—',
          'Internet provider': owner?.Organisation ?? (cls?.isPublic ? 'Unknown' : '—'),
          Country: owner?.Country ?? '—',
        },
        table: table(
          ['Property', 'Value'],
          [
            ['Address type', type],
            ['Hostname (reverse DNS)', hostnames[0] ?? '—'],
            ...(owner ? ([['Network', owner['Network name']], ['Address block', owner['Address block']]] as [string, string][]) : []),
            ['Browser language', o.clientLanguage.split(',')[0] || '—'],
            ['User agent', o.clientUserAgent || '—'],
          ]
        ),
      };
    }
  ),

  'open-port-checker': defineProcessor(
    z.object({
      target: target('Enter a hostname or IP'),
      preset: z.enum(['custom', 'web', 'mail', 'remote', 'database', 'files']).optional().default('custom'),
      ports: z.string().optional().default(''),
    }),
    async (o) => {
      const PRESETS: Record<string, number[]> = {
        web: [80, 443, 8080, 8443],
        mail: [25, 465, 587, 110, 995, 143, 993],
        remote: [22, 3389, 5900, 23],
        database: [3306, 5432, 1433, 27017, 6379],
        files: [21, 22, 445, 2049],
      };
      const ports = o.preset === 'custom' ? [...new Set(o.ports.split(/[\s,]+/).filter(Boolean).map(Number))] : PRESETS[o.preset];
      if (!ports.length) throw new ToolError('Enter one or more ports, e.g. 80, 443', 'MISSING_PORTS');
      if (ports.some((p) => !Number.isInteger(p) || p < 1 || p > 65535)) throw new ToolError('Ports must be numbers from 1 to 65535', 'INVALID_PORT');
      if (ports.length > 10) throw new ToolError('Check at most 10 ports at a time', 'TOO_MANY');

      const host = hostOf(o.target);
      const SERVICES: Record<number, string> = { 21: 'FTP', 22: 'SSH / SFTP', 23: 'Telnet', 25: 'SMTP', 53: 'DNS', 80: 'HTTP', 110: 'POP3', 143: 'IMAP', 443: 'HTTPS', 445: 'SMB (Windows sharing)', 465: 'SMTPS', 587: 'Mail submission', 993: 'IMAPS', 995: 'POP3S', 1433: 'SQL Server', 2049: 'NFS', 3306: 'MySQL', 3389: 'Remote Desktop', 5432: 'PostgreSQL', 5900: 'VNC', 6379: 'Redis', 8080: 'HTTP alternate', 8443: 'HTTPS alternate', 27017: 'MongoDB' };
      const results = await Promise.all(ports.map((port) => tcpConnect(host, port, 4000).then((r) => ({ port, ...r }))));
      const status = (r: (typeof results)[number]) =>
        r.open ? '✓ Open' : r.error?.startsWith('Connection refused') ? '✗ Closed' : '⚠ Filtered (no response)';
      const open = results.filter((r) => r.open).length;
      return {
        result: results.map((r) => `${r.port}: ${status(r).replace(/^\S+ /, '')}`).join('\n'),
        stats: { Host: `${host} (${results[0]?.ip})`, Open: open, Closed: results.filter((r) => status(r) === '✗ Closed').length, Filtered: results.filter((r) => status(r).startsWith('⚠')).length },
        table: table(['Port', 'Service', 'Status', 'Time'], results.map((r) => [r.port, SERVICES[r.port] ?? '—', status(r), r.open ? `${r.timeMs} ms` : '—'])),
      };
    }
  ),

  'domain-whois': defineProcessor(z.object({ target: target('Enter a domain name') }), async ({ target: t }) => {
    const host = hostOf(t).toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
    const domain = domainToASCII(host);
    if (!domain || !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(domain)) throw new ToolError(`"${host}" is not a domain name - enter something like example.com`, 'INVALID_DOMAIN');
    if (net.isIP(domain)) throw new ToolError('That is an IP address - use the IP Address Info tool for IP ownership', 'INVALID_DOMAIN');

    // A subdomain has no registration of its own: walk up to the registered domain
    let lookup = domain;
    let data: any = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      data = await rdapDomain(lookup);
      if (data || lookup.split('.').length <= 2) break;
      lookup = lookup.split('.').slice(1).join('.');
    }
    if (!data) {
      // Some registries (e.g. many country domains) publish no RDAP data; DNS still shows whether the domain exists
      const hasDns = await dns.resolveNs(domain).then(() => true, () => false);
      const meaning = hasDns
        ? 'The domain is registered (it has name servers), but its registry does not publish registration details through RDAP.'
        : 'Probably available to register - confirm with a registrar before buying.';
      return {
        result: `${domain}: ${meaning}`,
        stats: { Domain: domain, Registered: hasDns ? '✓ Yes (no RDAP data)' : '✗ No record found', 'What this means': meaning },
      };
    }

    const now = new Date();
    const eventDate = (action: string) => {
      const d = data.events?.find((e: any) => e.eventAction === action)?.eventDate;
      return d ? new Date(d) : null;
    };
    const registered = eventDate('registration'), updated = eventDate('last changed'), expires = eventDate('expiration');
    const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : '—');
    const daysLeft = expires ? daysBetween(now, expires) : null;

    const registrar = data.entities?.find((e: any) => e.roles?.includes('registrar'));
    const vcard = (e: any, field: string) => e?.vcardArray?.[1]?.find((v: any) => v[0] === field)?.[3];
    const abuse = registrar?.entities?.find((e: any) => e.roles?.includes('abuse'));
    const registrant = data.entities?.find((e: any) => e.roles?.includes('registrant'));
    const registrantOrg = vcard(registrant, 'org') ?? vcard(registrant, 'fn');
    const redacted = !registrantOrg || /redacted|privacy|withheld|data protected/i.test(String(registrantOrg));
    const ianaId = registrar?.publicIds?.find((p: any) => /iana/i.test(p.type))?.identifier;
    const nameservers = (data.nameservers ?? []).map((n: any) => String(n.ldhName).toLowerCase());
    const statuses: string[] = data.status ?? [];
    const name = String(data.ldhName ?? lookup).toLowerCase();
    const unicode = domainToUnicode(name);

    const rows: [string, string][] = [
      ['Domain', unicode !== name ? `${name} (${unicode})` : name],
      ...(lookup !== domain ? [['Note', `${domain} is a subdomain; showing its registered domain ${lookup}`] as [string, string]] : []),
      ['Registrar', vcard(registrar, 'fn') ?? '—'],
      ...(ianaId ? [['Registrar IANA ID', String(ianaId)] as [string, string]] : []),
      ...(vcard(abuse, 'email') ? [['Abuse contact', `${vcard(abuse, 'email')}${vcard(abuse, 'tel') ? `, ${String(vcard(abuse, 'tel')).replace(/^tel:/, '')}` : ''}`] as [string, string]] : []),
      ['Registrant', redacted ? 'Hidden for privacy (normal since GDPR)' : String(registrantOrg)],
      ['Registered on', registered ? `${day(registered)} (${humanAge(registered, now)} ago)` : '—'],
      ['Last updated', day(updated)],
      ['Expires on', expires ? `${day(expires)} (${daysLeft! < 0 ? `expired ${-daysLeft!} days ago` : `in ${daysLeft} days`})` : '—'],
      ['Status', statuses.map((st) => `${st}${DOMAIN_STATUS[st] ? ` - ${DOMAIN_STATUS[st]}` : ''}`).join('\n') || '—'],
      ['Name servers', nameservers.join(', ') || '—'],
      ['DNSSEC', data.secureDNS?.delegationSigned ? '✓ Signed' : 'Not signed'],
      ['Registry', new URL(data.__url).hostname],
    ];
    return {
      result: rows.map(([k, v]) => `${k}: ${v}`).join('\n'),
      stats: {
        Registrar: vcard(registrar, 'fn') ?? '—',
        Age: registered ? humanAge(registered, now) : '—',
        'Expires in': daysLeft === null ? '—' : daysLeft < 0 ? `✗ Expired ${-daysLeft} days ago` : daysLeft <= 30 ? `⚠ ${daysLeft} days` : `${daysLeft} days`,
        ...(statuses.some((st) => /transfer prohibited/.test(st)) ? { 'Transfer lock': '✓ On' } : {}),
      },
      table: table(['Field', 'Value'], rows),
    };
  }),

  'ssl-checker': defineProcessor(
    z.object({ target: target('Enter a domain'), port: z.coerce.number().int().min(1).max(65535).optional().default(443) }),
    async ({ target: t, port }) => {
      const host = hostOf(t);
      const urlPort = t.match(/^[a-z]+:\/\/[^/]+:(\d+)/i)?.[1] ?? t.match(/^[^/:]+:(\d+)$/)?.[1];
      const usePort = urlPort ? Number(urlPort) : port;
      const { cert, protocol, cipher, authorized, authorizationError, ip } = await tlsCertificate(host, usePort);
      if (!cert || !cert.valid_to) throw new ToolError('The server did not present a certificate', 'NO_CERT');

      const x509 = new X509Certificate(cert.raw);
      const validFrom = new Date(cert.valid_from), validTo = new Date(cert.valid_to);
      const daysLeft = daysBetween(new Date(), validTo);
      const sans = (cert.subjectaltname ?? '').split(', ').map((s) => s.replace(/^DNS:/, '')).filter(Boolean);
      // Node checks the chain but not the name when rejectUnauthorized is off, so match the hostname ourselves
      const nameMatches = net.isIP(host) ? !!x509.checkIP(host) : !!x509.checkHost(host);
      const chain: (string | number)[][] = [];
      for (let c: tls.DetailedPeerCertificate | undefined = cert; c && chain.length < 6; c = c.issuerCertificate === c ? undefined : c.issuerCertificate) {
        const role = chain.length === 0 ? 'Server' : c.issuerCertificate === c ? 'Root' : 'Intermediate';
        chain.push([chain.length + 1, role, String(c.subject?.CN ?? c.subject?.O ?? '?'), new Date(c.valid_to).toISOString().slice(0, 10)]);
      }
      const key = x509.publicKey;
      const keyDesc =
        key.asymmetricKeyType === 'rsa' ? `RSA ${key.asymmetricKeyDetails?.modulusLength} bit`
        : key.asymmetricKeyType === 'ec' ? `ECDSA ${key.asymmetricKeyDetails?.namedCurve}`
        : String(key.asymmetricKeyType ?? '—').toUpperCase();

      const problems: string[] = [];
      // Expiry and name checks below are more precise than Node's generic errors for the same problem
      const coveredBelow = (authorizationError === 'CERT_HAS_EXPIRED' && daysLeft < 0) || (authorizationError === 'ERR_TLS_CERT_ALTNAME_INVALID' && !nameMatches);
      if (!authorized && !coveredBelow) problems.push(explainCertError(authorizationError));
      if (daysLeft < 0) problems.push(`Expired ${-daysLeft} days ago`);
      if (!nameMatches) problems.push(`Issued for ${String(cert.subject?.CN ?? sans[0] ?? '?')}, not ${host}`);
      const warnings: string[] = [];
      if (daysLeft >= 0 && daysLeft <= 14) warnings.push(`Expires in ${daysLeft} days - renew now`);
      else if (daysLeft >= 0 && daysLeft <= 30) warnings.push(`Expires in ${daysLeft} days`);
      if (protocol && /TLSv1(\.[01])?$/.test(protocol)) warnings.push(`${protocol} is outdated - use TLS 1.2 or 1.3`);
      if (key.asymmetricKeyType === 'rsa' && (key.asymmetricKeyDetails?.modulusLength ?? 0) < 2048) warnings.push('RSA key shorter than 2048 bits');
      const valid = problems.length === 0;
      const ocsp = cert.infoAccess?.['OCSP - URI']?.[0];

      return {
        result: valid
          ? `✓ Valid certificate for ${host}, expires in ${daysLeft} days${warnings.length ? `\n⚠ ${warnings.join('\n⚠ ')}` : ''}`
          : `✗ ${problems.join('\n✗ ')}`,
        stats: {
          Status: valid ? '✓ Valid' : '✗ Invalid',
          'Days until expiry': daysLeft,
          Issuer: String(cert.issuer?.O ?? cert.issuer?.CN ?? '—'),
          Protocol: protocol ? `${protocol}${protocol === 'TLSv1.3' ? ' (modern)' : ''}` : '—',
          ...(problems.length ? { Problems: problems.join('; ') } : {}),
          ...(warnings.length ? { Warnings: warnings.join('; ') } : {}),
        },
        table: table(
          ['Field', 'Value'],
          [
            ['Common name', String(cert.subject?.CN ?? '—')],
            ['Hostname match', nameMatches ? `✓ Covers ${host}` : `✗ Does not cover ${host}`],
            ['Issued by', [cert.issuer?.O, cert.issuer?.CN].filter(Boolean).join(' - ') || '—'],
            ['Valid from', validFrom.toUTCString()],
            ['Valid until', validTo.toUTCString()],
            ['Lifetime', `${daysBetween(validFrom, validTo)} days`],
            ['Covers', sans.slice(0, 25).join(', ') + (sans.length > 25 ? ` (+${sans.length - 25} more)` : '') || '—'],
            ['Public key', keyDesc],
            ['Chain', chain.map((c) => `${c[2]} (${String(c[1]).toLowerCase()}, until ${c[3]})`).join(' ← ')],
            ['Serial number', x509.serialNumber],
            ['SHA-256 fingerprint', x509.fingerprint256],
            ['Cipher', cipher?.name ?? '—'],
            ...(ocsp ? [['OCSP responder', ocsp] as [string, string]] : []),
            ['Server', `${ip}:${usePort}`],
            ...(authorizationError ? [['Validation error', `${authorizationError} - ${explainCertError(authorizationError)}`] as [string, string]] : []),
          ]
        ),
      };
    }
  ),

  'url-unshortener': defineProcessor(
    z.object({ target: target('Enter a short URL'), userAgent: z.enum(['default', 'chrome', 'iphone', 'googlebot']).optional().default('chrome') }),
    async ({ target: t, userAgent }) => {
      const { hops, final } = await traceRedirects(t, userAgent, true);
      const finalUrl = hops.at(-1)!.url;
      const finalHost = new URL(finalUrl).hostname;
      const title = /html/i.test(final.headers['content-type'] ?? '') ? htmlTitle(final.body.toString('utf8')) : null;
      const clean = stripTracking(finalUrl);
      const warnings: string[] = [];
      if (final.status >= 400) warnings.push(`The destination returns ${final.status} (${explainStatus(final.status)})`);
      if (new URL(finalUrl).protocol === 'http:') warnings.push('The destination is not encrypted (http)');
      if (mixedScriptLabels(domainToUnicode(finalHost)).length) warnings.push('The destination domain mixes alphabets - a sign of a look-alike (phishing) site');
      const shorteners = hops.slice(0, -1).filter((h) => isShortener(new URL(h.url).hostname)).length;
      if (shorteners > 1) warnings.push(`The link passes through ${shorteners} link shorteners`);
      return {
        result: finalUrl,
        stats: {
          'Final URL': finalUrl,
          'Final website': domainToUnicode(finalHost),
          ...(title ? { 'Page title': title } : {}),
          Redirects: hops.length - 1,
          'Final status': `${final.status} ${final.statusText}`,
          ...(clean.removed.length ? { 'Clean link (no tracking)': clean.url } : {}),
          ...(warnings.length ? { Warnings: warnings.join('; ') } : {}),
        },
        table: table(['Step', 'URL', 'Status'], hops.map((h, i) => [i + 1, h.url, h.via === 'meta' ? `${h.status} → meta refresh` : `${h.status} ${h.statusText}`])),
      };
    }
  ),

  'redirect-checker': defineProcessor(
    z.object({
      target: target('Enter a URL'),
      userAgent: z.enum(['default', 'chrome', 'iphone', 'googlebot']).optional().default('default'),
      followMeta: z.preprocess((v) => (typeof v === 'string' ? v === 'true' : v), z.boolean()).optional().default(true),
    }),
    async ({ target: t, userAgent, followMeta }) => {
      const { hops, final } = await traceRedirects(t, userAgent, followMeta);
      const redirects = hops.slice(0, -1);
      const permanent = redirects.filter((h) => h.status === 301 || h.status === 308).length;
      const temporary = redirects.filter((h) => [302, 303, 307].includes(h.status)).length;
      const meta = redirects.filter((h) => h.via === 'meta').length;
      const first = new URL(hops[0].url), last = new URL(hops.at(-1)!.url);

      const findings: string[] = [];
      if (!redirects.length) findings.push('✓ No redirects - the URL answers directly');
      else if (redirects.length === 1) findings.push('✓ A single redirect');
      else findings.push(`⚠ ${redirects.length} redirects in a chain - each one adds delay; link straight to the final URL`);
      if (temporary) findings.push(`⚠ ${temporary} temporary redirect${temporary > 1 ? 's' : ''} (302/303/307) - use 301 or 308 if the move is permanent, so search engines transfer ranking`);
      if (meta) findings.push('⚠ Uses a meta refresh redirect - slower than a server redirect and weaker for SEO');
      if (first.protocol === 'http:' && last.protocol === 'https:') findings.push('✓ Upgrades http to https');
      if (last.protocol === 'http:') findings.push('⚠ Ends on an unencrypted http page');
      if (first.hostname !== last.hostname) findings.push(`Ends on a different host: ${last.hostname}`);
      if (final.status >= 400) findings.push(`✗ The final page returns ${final.status} (${explainStatus(final.status)})`);

      return {
        result: [...hops.map((h) => `${h.status} ${h.url}${h.via === 'meta' ? ' (meta refresh)' : ''}`), '', ...findings].join('\n'),
        stats: {
          Redirects: redirects.length,
          Permanent: permanent,
          Temporary: temporary,
          ...(meta ? { 'Meta refresh': meta } : {}),
          'Final URL': last.toString(),
          'Final status': `${final.status} ${final.statusText}`,
          'Total time': `${hops.reduce((sum, h) => sum + h.timeMs, 0)} ms`,
          Findings: findings.join(' · '),
        },
        table: table(
          ['Step', 'URL', 'Status', 'Redirects to', 'Time'],
          hops.map((h, i) => [i + 1, h.url, `${h.status} ${h.statusText}`, h.via === 'meta' ? `${h.location} (meta refresh)` : h.location ?? '—', `${h.timeMs} ms`])
        ),
      };
    }
  ),

  'http-status-code-checker': defineProcessor(
    z.object({
      text: z.string().trim().min(1, 'Enter one or more URLs').max(20_000),
      followRedirects: z.preprocess((v) => (typeof v === 'string' ? v === 'true' : v), z.boolean()).optional().default(false),
      userAgent: z.enum(['default', 'chrome', 'iphone', 'googlebot']).optional().default('default'),
    }),
    async ({ text: s, followRedirects: follow, userAgent }) => {
      // One URL per line (or separated by spaces/commas); lines starting with # are comments
      const urls = [...new Set(s.split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join(' ').split(/[\s,]+/).filter(Boolean))];
      if (!urls.length) throw new ToolError('Enter one or more URLs', 'MISSING_URL');
      if (urls.length > MAX_STATUS_URLS) throw new ToolError(`Check at most ${MAX_STATUS_URLS} URLs at a time (you entered ${urls.length})`, 'TOO_MANY');
      const headers = USER_AGENTS[userAgent] ? { 'User-Agent': USER_AGENTS[userAgent]! } : undefined;

      const check = async (u: string): Promise<(string | number)[]> => {
        try {
          if (follow) {
            const { hops, final } = await followRedirects(u, { headers, maxBytes: 1024, maxHops: 10 });
            const finalUrl = hops.at(-1)!.url;
            const via = hops.slice(0, -1).map((h) => h.status).join(' → ');
            return [u, final.status, explainStatus(final.status), via ? `${via} → ${finalUrl}` : '—', `${hops.reduce((n, h) => n + h.timeMs, 0)} ms`];
          }
          const r = await httpRequest(parseHttpUrl(u), { method: 'GET', maxBytes: 1024, headers });
          return [u, r.status, explainStatus(r.status), r.headers.location ? new URL(r.headers.location, parseHttpUrl(u)).toString() : '—', `${r.timeMs} ms`];
        } catch (e) {
          return [u, 'Error', (e as Error).message, '—', '—'];
        }
      };
      // A few at a time, to be gentle with the sites being checked
      const rows: (string | number)[][] = new Array(urls.length);
      let next = 0;
      await Promise.all(Array.from({ length: 5 }, async () => {
        while (next < urls.length) {
          const i = next++;
          rows[i] = await check(urls[i]);
        }
      }));

      const count = (cls: string) => rows.filter((r) => typeof r[1] === 'number' && statusClass(r[1]) === cls).length;
      const errors = rows.filter((r) => r[1] === 'Error').length;
      return {
        result: rows.map((r) => `${r[1]}\t${r[0]}`).join('\n'),
        stats: {
          Checked: rows.length,
          '2xx OK': count('2xx'),
          '3xx Redirect': count('3xx'),
          '4xx Client error': count('4xx'),
          '5xx Server error': count('5xx'),
          ...(errors ? { 'Could not connect': errors } : {}),
        },
        table: table(['URL', 'Status', 'Meaning', follow ? 'Redirect path' : 'Redirects to', 'Time'], rows),
      };
    }
  ),

  'smtp-test': defineProcessor(
    z.object({
      target: target('Enter a mail server, domain or email address'),
      port: z.coerce.number().refine((p) => [25, 465, 587, 2525].includes(p), 'Port must be 25, 465, 587 or 2525').optional().default(587),
      useMx: bool(false),
      starttls: bool(true),
    }),
    async (o) => {
      let host = hostOf(o.target.includes('@') && !o.target.includes('://') ? o.target.split('@').pop()! : o.target);
      let mxNote: string | undefined;
      // An email address or "use MX" means: test the server that receives mail for that domain
      if (o.useMx || o.target.includes('@')) {
        const mx = await dns.resolveMx(host).catch(() => [] as MxRecord[]);
        if (!mx.length) throw new ToolError(`${host} has no MX records, so it does not receive email`, 'NO_MX');
        const best = mx.sort((a, b) => a.priority - b.priority)[0];
        mxNote = `${best.exchange} (MX for ${host}, priority ${best.priority})`;
        host = best.exchange;
      }
      const r = await smtpProbe(host, o.port, 10_000, { starttls: o.starttls });
      const capsOf = (ehlo: string) => ehlo.split('\n').slice(1).map((l) => l.replace(/^250[- ]/, '').trim()).filter(Boolean);
      const caps = capsOf(r.ehlo);
      const tlsCaps = r.ehloTls ? capsOf(r.ehloTls) : [];
      const ok = r.banner.startsWith('220');
      const auth = (tlsCaps.length ? tlsCaps : caps).find((c) => /^AUTH[ =]/i.test(c))?.slice(5).trim();
      const cert = r.starttls?.cert;
      const certDays = cert?.valid_to ? Math.floor((new Date(cert.valid_to).getTime() - Date.now()) / 86400000) : null;
      const encryption = r.tls
        ? '✓ TLS from the start (SMTPS)'
        : r.starttls?.ok
          ? `✓ STARTTLS (${r.starttls.protocol})`
          : caps.some((c) => c.toUpperCase() === 'STARTTLS')
            ? r.starttls ? `✗ STARTTLS failed: ${r.starttls.error}` : 'STARTTLS offered'
            : '✗ None offered';
      const rows = [
        ...caps.map((c) => [c, capabilityMeaning(c)]),
        ...tlsCaps.filter((c) => !caps.includes(c)).map((c) => [`${c} (after TLS)`, capabilityMeaning(c)]),
      ];
      return {
        result: r.transcript.join('\n'),
        stats: {
          Status: ok ? '✓ Responding' : '✗ Unexpected reply',
          ...(mxNote ? { 'Mail server': mxNote } : {}),
          Greeting: r.banner.replace(/^220[- ]/, '').split('\n')[0].slice(0, 120),
          'Connect time': `${r.connectMs} ms`,
          Encryption: encryption,
          ...(cert?.valid_to
            ? { Certificate: `${r.starttls?.authorized ? '✓ Trusted' : `⚠ ${r.starttls?.authorizationError ?? 'Not trusted'}`}, ${String(cert.issuer?.O ?? cert.issuer?.CN ?? '')}, expires in ${certDays} days` }
            : {}),
          'Login methods': auth || (caps.some((c) => c.toUpperCase() === 'STARTTLS') && !r.starttls?.ok ? 'Shown after STARTTLS' : '—'),
        },
        table: table(['Capability', 'What it means'], rows),
      };
    }
  ),

  'gzip-compression-test': defineProcessor(z.object({ target: target('Enter a URL') }), async ({ target: t }) => {
    // Follow redirects first so http://example.com is judged on its real page
    const { hops } = await followRedirects(t, { maxHops: 5, maxBytes: 1024, headers: { 'Accept-Encoding': 'identity' } });
    const url = parseHttpUrl(hops.at(-1)!.url);
    const fetchWith = (encoding: string) => httpRequest(url, { headers: { 'Accept-Encoding': encoding }, maxBytes: 5 * 1024 * 1024 });
    const encodings = ['br', 'gzip', 'zstd', 'deflate'];
    const [browser, plain, ...each] = await Promise.all([fetchWith('gzip, deflate, br, zstd'), fetchWith('identity'), ...encodings.map(fetchWith)]);
    const kb = (n: number) => `${(n / 1024).toFixed(1)} KB`;
    const original = plain.body.length;
    const used = (browser.headers['content-encoding'] ?? '').toLowerCase();
    const compressed = Boolean(used) && used !== 'identity';
    const saving = (n: number) => (original ? `${Math.max(0, Math.round((1 - n / original) * 100))}%` : '—');
    const vary = browser.headers.vary ?? '';
    const rows = encodings.map((enc, i) => {
      const r = each[i];
      const got = (r.headers['content-encoding'] ?? '').toLowerCase();
      return got === enc
        ? [enc, '✓ Supported', kb(r.body.length) + (r.truncated ? '+' : ''), saving(r.body.length)]
        : [enc, '✗ Not offered', '—', '—'];
    });
    const textType = /text|html|css|javascript|json|xml|svg/i.test(browser.headers['content-type'] ?? '');
    return {
      result: compressed
        ? `✓ Compressed with ${used} - ${kb(browser.body.length)} transferred instead of ${kb(original)} (${saving(browser.body.length)} smaller)`
        : textType
          ? '✗ This page is not compressed - enabling gzip or Brotli would make it load faster'
          : '✗ Not compressed (this file type is usually already compressed, e.g. images and video)',
      stats: {
        Compression: compressed ? `✓ ${used}` : '✗ None',
        Transferred: kb(browser.body.length),
        Uncompressed: kb(original),
        Saving: compressed ? saving(browser.body.length) : '—',
        ...(compressed ? { 'Vary: Accept-Encoding': /accept-encoding|\*/i.test(vary) ? '✓ Set' : '⚠ Missing - caches may serve the wrong version' } : {}),
        ...(hops.length > 1 ? { 'Tested URL': url.toString() } : {}),
      },
      table: table(['Encoding', 'Server', 'Size', 'Saving'], [...rows, ['none', '—', kb(original), '0%']]),
    };
  }),

  'source-code-downloader': defineProcessor(
    z.object({ target: target('Enter a web page URL'), beautify: bool(false) }),
    async ({ target: t, beautify }) => {
      const { hops, final } = await followRedirects(t, { maxHops: 5, maxBytes: 2 * 1024 * 1024, headers: { 'Accept-Encoding': 'identity' } });
      const type = final.headers['content-type'] ?? '';
      if (type && !/text|html|xml|json|javascript|css/i.test(type)) {
        throw new ToolError(`That URL returns ${type.split(';')[0]}, not a text page`, 'NOT_TEXT');
      }
      const charset = /charset=([\w-]+)/i.exec(type)?.[1] ?? 'utf-8';
      let source: string;
      try {
        source = new TextDecoder(charset).decode(final.body);
      } catch {
        source = new TextDecoder('utf-8').decode(final.body);
      }
      const kind = /html/i.test(type) || (!type && /<html/i.test(source)) ? 'html' : /css/i.test(type) ? 'css' : /javascript/i.test(type) ? 'js' : /json/i.test(type) ? 'json' : /xml/i.test(type) ? 'xml' : 'txt';
      if (beautify && !final.truncated) {
        // Bundlers expose js-beautify's CommonJS exports under `default`
        const mod = (await import('js-beautify')) as typeof import('js-beautify') & { default?: typeof import('js-beautify') };
        const b = mod.default ?? mod;
        if (kind === 'html' || kind === 'xml') source = b.html(source, { indent_size: 2, max_preserve_newlines: 1 });
        else if (kind === 'css') source = b.css(source, { indent_size: 2 });
        else if (kind === 'js') source = b.js(source, { indent_size: 2 });
        else if (kind === 'json') {
          try {
            source = JSON.stringify(JSON.parse(source), null, 2);
          } catch {
            // leave invalid JSON as it is
          }
        }
      }
      const finalUrl = new URL(hops.at(-1)!.url);
      const count = (re: RegExp) => (source.match(re) ?? []).length;
      const name = (finalUrl.hostname + finalUrl.pathname).replace(/\/$/, '').replace(/[^a-z0-9.-]+/gi, '-').slice(0, 80) || 'page';
      return {
        result: source + (final.truncated ? '\n\n<!-- Truncated at 2 MB -->' : ''),
        fileName: name.endsWith(`.${kind}`) ? name : `${name}.${kind}`,
        stats: {
          Status: `${final.status} ${final.statusText}`,
          ...(hops.length > 1 ? { 'Final URL': finalUrl.toString() } : {}),
          Type: type.split(';')[0] || '—',
          Size: `${(final.body.length / 1024).toFixed(1)} KB${final.truncated ? ' (truncated)' : ''}`,
          Lines: source.split('\n').length.toLocaleString('en-US'),
          ...(kind === 'html'
            ? {
                Title: htmlTitle(source) ?? '—',
                Scripts: count(/<script\b/gi),
                Stylesheets: count(/<link\b[^>]*rel=["']?stylesheet/gi) + count(/<style\b/gi),
                Images: count(/<img\b/gi),
                Links: count(/<a\b[^>]*href=/gi),
              }
            : {}),
        },
      };
    }
  ),

  'meta-tags-analyzer': defineProcessor(z.object({ target: target('Enter a page URL') }), async ({ target: t }) => {
    const { html, finalUrl } = await fetchPage(t);
    const m = readMeta(html, finalUrl);
    const checks = metaChecks(m, finalUrl);
    const score = scoreChecks(checks);
    const listing = [
      `Title: ${m.title ?? '(none)'}`,
      ...m.metas.map((x) => `${x.key}: ${x.value}`),
      ...(m.canonical ? [`canonical: ${m.canonical}`] : []),
      ...m.hreflang.map((h) => `hreflang ${h.lang}: ${h.href}`),
    ];
    return {
      result: listing.join('\n'),
      stats: {
        'SEO score': `${score}/100`,
        Problems: checks.filter((c) => c.status === 'fail').length,
        Improvements: checks.filter((c) => c.status === 'warn').length,
        'Meta tags found': m.metas.length,
        ...(finalUrl !== parseHttpUrl(t).toString() ? { 'Checked URL': finalUrl } : {}),
      },
      table: table(['Check', 'Result', 'Details'], checks.map((c) => [c.name, MARK[c.status], c.detail])),
    };
  }),

  'open-graph-checker': defineProcessor(z.object({ target: target('Enter a page URL') }), async ({ target: t }) => {
    const { html, finalUrl } = await fetchPage(t);
    const m = readMeta(html, finalUrl);
    const og = m.og;
    const tw = m.twitter;
    const image = og['og:image'] ? new URL(og['og:image'], finalUrl).toString() : tw['twitter:image'] ? new URL(tw['twitter:image'], finalUrl).toString() : undefined;
    let imageInfo = '—';
    const notes: string[] = [];
    if (image) {
      try {
        const res = await httpRequest(image, { maxBytes: 64 * 1024, timeoutMs: 8000, headers: { 'Accept-Encoding': 'identity' } });
        const type = (res.headers['content-type'] ?? '').split(';')[0];
        const size = imageSize(new Uint8Array(res.body));
        const length = Number(res.headers['content-length'] ?? 0);
        imageInfo = res.status >= 400 ? `✗ HTTP ${res.status} - the image cannot be loaded` : `${type || 'unknown type'}${size ? `, ${size.width}×${size.height}` : ''}${length ? `, ${(length / 1024).toFixed(0)} KB` : ''}`;
        if (res.status >= 400) notes.push('The share image returns an error, so no picture will show.');
        else if (size && (size.width < 600 || size.height < 315)) notes.push(`The image is ${size.width}×${size.height}; 1200×630 or larger shows as a big card on Facebook and LinkedIn.`);
        if (length > 8 * 1024 * 1024) notes.push('The image is over 8 MB; Facebook may refuse it.');
      } catch {
        imageInfo = '✗ Could not be downloaded';
        notes.push('The share image could not be downloaded from our server.');
      }
    }
    const required: [string, string][] = [
      ['og:title', 'Title of the shared link'],
      ['og:type', 'Usually "website" or "article"'],
      ['og:image', 'The picture in the preview card'],
      ['og:url', 'Canonical address of the page'],
    ];
    const missing = required.filter(([k]) => !og[k]).map(([k]) => k);
    if (!og['og:description']) notes.push('No og:description - many platforms show a description under the title.');
    if (!tw['twitter:card']) notes.push('No twitter:card - X shows a small card; add twitter:card = summary_large_image for a big image.');
    const rows: [string, string, string][] = [
      ...required.map(([k, why]) => [k, og[k] ?? '✗ missing', why] as [string, string, string]),
      ['og:description', og['og:description'] ?? '✗ missing', 'Short summary under the title'],
      ['og:site_name', og['og:site_name'] ?? '—', 'Site name'],
      ['og:locale', og['og:locale'] ?? '—', 'Language and region'],
      ['Image details', imageInfo, 'Recommended: 1200×630, under 5 MB'],
      ...Object.entries(og)
        .filter(([k]) => !['og:title', 'og:type', 'og:image', 'og:url', 'og:description', 'og:site_name', 'og:locale'].includes(k))
        .map(([k, v]) => [k, v, ''] as [string, string, string]),
      ...Object.entries(tw).map(([k, v]) => [k, v, 'X (Twitter) card'] as [string, string, string]),
    ];
    const title = og['og:title'] ?? m.title ?? new URL(finalUrl).hostname;
    const desc = og['og:description'] ?? m.description ?? '';
    const esc = (x: string) => x.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
    const preview = `<!doctype html><meta charset="utf-8"><style>body{font-family:system-ui,sans-serif;margin:0;padding:16px;background:#f0f2f5}.card{max-width:520px;margin:auto;background:#fff;border:1px solid #dadde1;border-radius:8px;overflow:hidden}.img{aspect-ratio:1.91/1;background:#e4e6eb center/cover no-repeat;display:flex;align-items:center;justify-content:center;color:#65676b;font-size:14px}.body{padding:10px 12px}.host{font-size:12px;color:#65676b;text-transform:uppercase}.title{font-weight:600;font-size:16px;color:#050505;margin:4px 0}.desc{font-size:14px;color:#65676b;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}</style><div class="card"><div class="img" style="${image ? `background-image:url('${esc(image)}')` : ''}">${image ? '' : 'No image'}</div><div class="body"><div class="host">${esc(new URL(finalUrl).hostname)}</div><div class="title">${esc(title)}</div><div class="desc">${esc(desc)}</div></div></div>`;
    return {
      result: rows.map(([k, v]) => `${k}: ${v}`).join('\n'),
      html: preview,
      stats: {
        'Required tags': missing.length ? `✗ ${missing.length} missing` : '✓ All 4 present',
        'Open Graph tags': Object.keys(og).length,
        'Twitter tags': Object.keys(tw).length,
      },
      table: table(['Tag', 'Value', 'Purpose'], rows),
      ...(notes.length || missing.length ? { note: [...(missing.length ? [`Missing: ${missing.join(', ')}.`] : []), ...notes].join(' ') } : {}),
    };
  }),

  'domain-age-checker': defineProcessor(z.object({ target: target('Enter one or more domains, one per line') }), async ({ target: t }) => {
    const domains = [...new Set(t.split(/[\s,]+/).map((d) => domainToASCII(hostOf(d).toLowerCase().replace(/^www\./, ''))).filter(Boolean))];
    if (!domains.length) throw new ToolError('Enter a domain name like example.com', 'INVALID_DOMAIN');
    if (domains.length > 10) throw new ToolError('Check up to 10 domains at a time', 'TOO_MANY');
    const now = new Date();
    const rows = await Promise.all(
      domains.map(async (domain) => {
        if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(domain)) return [domain, '✗ Not a domain name', '—', '—', '—'];
        try {
          let lookup = domain;
          let data: any = null;
          for (let i = 0; i < 3; i++) {
            data = await rdapDomain(lookup);
            if (data || lookup.split('.').length <= 2) break;
            lookup = lookup.split('.').slice(1).join('.');
          }
          if (!data) return [domain, 'No registry data (not registered, or the registry has no RDAP)', '—', '—', '—'];
          const event = (a: string) => data.events?.find((e: any) => e.eventAction === a)?.eventDate;
          const reg = event('registration') ? new Date(event('registration')) : null;
          const exp = event('expiration') ? new Date(event('expiration')) : null;
          const registrar = data.entities?.find((e: any) => e.roles?.includes('registrar'))?.vcardArray?.[1]?.find((v: any) => v[0] === 'fn')?.[3] ?? '—';
          return [
            lookup === domain ? domain : `${domain} → ${lookup}`,
            reg ? humanAge(reg, now) : 'Unknown',
            reg ? reg.toISOString().slice(0, 10) : '—',
            exp ? `${exp.toISOString().slice(0, 10)} (${daysBetween(now, exp) < 0 ? 'expired' : `in ${daysBetween(now, exp)} days`})` : '—',
            String(registrar),
          ];
        } catch (e) {
          return [domain, e instanceof ToolError ? e.message : 'Lookup failed', '—', '—', '—'];
        }
      })
    );
    const first = rows[0];
    return {
      result: rows.map((r) => `${r[0]}: ${r[1]} (registered ${r[2]})`).join('\n'),
      table: table(['Domain', 'Age', 'Registered', 'Expires', 'Registrar'], rows),
      ...(rows.length === 1 ? { stats: { Age: String(first[1]), Registered: String(first[2]), Registrar: String(first[4]) } } : { stats: { Domains: rows.length } }),
    };
  }),

  'hosting-checker': defineProcessor(z.object({ target: target('Enter a website or domain') }), async ({ target: t }) => {
    const host = domainToASCII(hostOf(t).toLowerCase());
    if (!host) throw new ToolError('Enter a domain like example.com', 'INVALID_DOMAIN');
    const resolved = await resolvePublic(host).catch(() => {
      throw new ToolError(`"${host}" does not resolve to a public IP address - check the spelling`, 'DNS_FAILED');
    });
    const ip = resolved.ip;
    const zone = host.split('.').slice(-2).join('.');
    const [owner, ptr, ns, headers] = await Promise.all([
      ipOwnership(ip),
      dns.reverse(ip).then((n) => n[0], () => undefined),
      dns.resolveNs(host).catch(() => dns.resolveNs(zone)).catch(() => [] as string[]),
      httpRequest(`https://${host}/`, { method: 'HEAD', timeoutMs: 8000 })
        .then((r) => r.headers)
        .catch(() => httpRequest(`http://${host}/`, { method: 'HEAD', timeoutMs: 8000 }).then((r) => r.headers, () => ({}) as Record<string, string>)),
    ]);
    const cdn = detectFromHeaders(headers);
    const network = providerFrom(owner?.Organisation, owner?.['Network name'], ptr);
    const dnsHost = providerFrom(ns.join(' ')) ?? (ns[0] ? ns[0].split('.').slice(-2).join('.') : undefined);
    const behindCdn = cdn.length > 0 && (!network || cdn.some((c) => c.toLowerCase().includes(network.toLowerCase().split(' ')[0])));
    const rows: [string, string][] = [
      ['IP address', `${ip}${resolved.all.length > 1 ? ` (+${resolved.all.length - 1} more)` : ''}`],
      ['Network owner', owner?.Organisation ?? '—'],
      ['Network name', owner?.['Network name'] ?? '—'],
      ['Country (registered)', owner?.Country ?? '—'],
      ['Reverse DNS', ptr ?? '—'],
      ['CDN / platform (from headers)', cdn.join(', ') || 'None detected'],
      ['Web server', headers.server ?? '—'],
      ...(headers['x-powered-by'] ? [['Powered by', headers['x-powered-by']] as [string, string]] : []),
      ['DNS (name servers)', ns.join(', ') || '—'],
    ];
    const guess = cdn.find((c) => !/fastly|varnish/i.test(c)) ?? network ?? owner?.Organisation ?? 'Unknown';
    return {
      result: rows.map(([k, v]) => `${k}: ${v}`).join('\n'),
      stats: {
        'Hosted by (best guess)': guess,
        ...(dnsHost ? { 'DNS provider': dnsHost } : {}),
        Country: owner?.Country ?? '—',
      },
      table: table(['Detail', 'Value'], rows),
      ...(behindCdn ? { note: `This site is behind ${cdn.join(' / ')}, which hides the real origin server. The network details show the CDN, not necessarily where the site's files live.` } : {}),
    };
  }),

  'page-size-checker': defineProcessor(z.object({ target: target('Enter a page URL') }), async ({ target: t }) => {
    const started = Date.now();
    const { html, finalUrl, final } = await fetchPage(t, 5 * 1024 * 1024);
    const { resources, results } = await measureResources(html, finalUrl, started);
    const htmlBytes = final.body.length;
    const byKind: Record<string, { bytes: number; count: number }> = { HTML: { bytes: htmlBytes, count: 1 } };
    const label: Record<ResourceKind, string> = { script: 'JavaScript', stylesheet: 'CSS', image: 'Images', font: 'Fonts', media: 'Video & audio', other: 'Other (frames...)' };
    for (const r of results) {
      const k = label[r.kind];
      byKind[k] ??= { bytes: 0, count: 0 };
      byKind[k].bytes += r.bytes;
      byKind[k].count += 1;
    }
    const total = Object.values(byKind).reduce((a, b) => a + b.bytes, 0);
    const fmt = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(2)} MB` : `${(b / 1024).toFixed(1)} KB`);
    const largest = [...results].sort((a, b) => b.bytes - a.bytes).slice(0, 10);
    const notes: string[] = [];
    if (total > 3 * 1048576) notes.push('Over 3 MB: this is a heavy page that will load slowly on mobile data. Compress images and remove unused scripts.');
    const bigImages = results.filter((r) => r.kind === 'image' && r.bytes > 500 * 1024);
    if (bigImages.length) notes.push(`${bigImages.length} image${bigImages.length === 1 ? ' is' : 's are'} over 500 KB - try WebP and smaller dimensions.`);
    if (pageResources(html, finalUrl).length > resources.length) notes.push(`Only the first ${resources.length} resources were measured.`);
    notes.push('Sizes are uncompressed. Files loaded later by scripts or CSS (web fonts, background images, ads) are not included, so the real total is often higher.');
    return {
      result: `Page weight: ${fmt(total)} in ${results.length + 1} requests`,
      stats: {
        'Total size': fmt(total),
        Requests: results.length + 1,
        HTML: fmt(htmlBytes),
        ...Object.fromEntries(Object.entries(byKind).filter(([k]) => k !== 'HTML').map(([k, v]) => [k, `${fmt(v.bytes)} (${v.count})`])),
      },
      table: table(['Largest files', 'Type', 'Size', 'Status'], largest.map((r) => [r.url.length > 90 ? `${r.url.slice(0, 87)}...` : r.url, label[r.kind], fmt(r.bytes), String(r.status)])),
      note: notes.join(' '),
    };
  }),

  'wordpress-theme-detector': defineProcessor(z.object({ target: target('Enter a website URL') }), async ({ target: t }) => {
    const { html, finalUrl } = await fetchPage(t);
    const wp = wordpressAssets(html);
    const generator = readMeta(html).generator;
    if (!wp.signals.length && !/wordpress/i.test(generator ?? '')) {
      return {
        result: 'This does not look like a WordPress site.',
        stats: { WordPress: '✗ Not detected' },
        note: `No WordPress files (/wp-content/, /wp-includes/) were found in the page.${generator ? ` The page says it was made with: ${generator}.` : ''} Some sites hide these paths, so this is not a guarantee.`,
      };
    }
    const base = new URL(finalUrl).origin;
    const themes = await Promise.all(
      wp.themes.slice(0, 4).map(async (slug) => {
        try {
          const res = await httpRequest(`${base}/wp-content/themes/${slug}/style.css`, { maxBytes: 16 * 1024, timeoutMs: 8000, headers: { 'Accept-Encoding': 'identity' } });
          return { slug, header: res.status < 400 ? parseThemeHeader(new TextDecoder().decode(res.body)) : {} };
        } catch {
          return { slug, header: {} as Record<string, string> };
        }
      })
    );
    const active = themes.find((th) => th.header.Template) ?? themes[0];
    const rows: [string, string][] = [];
    for (const th of themes) {
      const h = th.header;
      rows.push([`Theme${h.Template ? ' (child theme)' : themes.length > 1 && th !== active ? ' (parent theme)' : ''}`, `${h['Theme Name'] ?? th.slug}${h.Version ? ` v${h.Version}` : ''}`]);
      if (h.Author) rows.push(['  Author', `${h.Author}${h['Author URI'] ? ` - ${h['Author URI']}` : ''}`]);
      if (h['Theme URI']) rows.push(['  Theme website', h['Theme URI']]);
      if (h.Template) rows.push(['  Parent theme', h.Template]);
      rows.push(['  Folder', `/wp-content/themes/${th.slug}/`]);
    }
    if (!themes.length) rows.push(['Theme', 'Not found in the page (it may be loaded from a CDN or renamed)']);
    const version = generator?.match(/WordPress\s*([\d.]+)/i)?.[1];
    rows.push(['WordPress version', version ?? 'Hidden']);
    rows.push(['Plugins seen in the page', wp.plugins.length ? wp.plugins.join(', ') : 'None visible']);
    return {
      result: rows.map(([k, v]) => `${k}: ${v}`).join('\n'),
      stats: {
        WordPress: '✓ Detected',
        Theme: active ? `${active.header['Theme Name'] ?? active.slug}` : 'Unknown',
        Plugins: wp.plugins.length,
        'Evidence': wp.signals.join(', ') || 'Generator tag',
      },
      table: table(['Item', 'Details'], rows),
      note: 'Only plugins that load files on this page are visible. Premium themes are often renamed, so the folder name may differ from the product name.',
    };
  }),

  'currency-converter': defineProcessor(
    z.object({ amount: num(1), from: z.enum(CURRENCIES).optional().default('USD'), to: z.enum(CURRENCIES).optional().default('EUR') }),
    async (o) => {
      if (o.amount < 0) throw new ToolError('Enter a positive amount', 'INVALID_AMOUNT');
      const { rates, date } = await exchangeRates(o.from);
      const rate = rates[o.to];
      if (!rate) throw new ToolError(`No rate available for ${o.to}`, 'NO_RATE');
      const fmt = (n: number, c: string) => n.toLocaleString('en-US', { style: 'currency', currency: c, maximumFractionDigits: n < 1 ? 6 : 2 });
      const popular = CURRENCIES.filter((c) => c !== o.from && rates[c]).slice(0, 12);
      return {
        result: `${fmt(o.amount, o.from)} = ${fmt(o.amount * rate, o.to)}`,
        stats: {
          Result: fmt(o.amount * rate, o.to),
          Rate: `1 ${o.from} = ${rate} ${o.to}`,
          'Inverse rate': `1 ${o.to} = ${(1 / rate).toPrecision(6)} ${o.from}`,
          // Banks and card providers usually add 1-3% on top of the mid-market rate
          ...(o.from !== o.to ? { 'With a typical 3% bank fee': `≈ ${fmt(o.amount * rate * 0.97, o.to)}` } : {}),
          'Rates date': `${date} (European Central Bank)`,
        },
        table: table([`${o.amount} ${o.from} in`, 'Amount'], popular.map((c) => [c, fmt(o.amount * rates[c], c)])),
      };
    }
  ),
};
