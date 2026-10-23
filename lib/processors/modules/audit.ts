import 'server-only';
import { z } from 'zod';
import { defineProcessor, ProcessorMap, ToolError, table, bool } from '../define';
import { followRedirects, httpRequest, parseHttpUrl, resolvePublic, type HttpResponse } from '@/lib/net';
import { pageResources, readMeta } from '@/lib/html-meta';
import { depthPriority, extractLinks, grade, MARK, metaChecks, parseRobotsTxt, robotsAllows, scoreChecks, sitemapXml, visibleText, wordCount, type Check, type RobotsTxt, type SitemapEntry } from '@/lib/seo-audit';
import { CONNECTIONS, estimateLoadSeconds, renderBlocking, summarisePsi } from '@/lib/page-speed';
import { fetchPage, measureResources } from './network';

/**
 * Whole-site checks: SEO score audit, page speed, XML sitemap crawler and "is it down".
 * Server-only; every request goes through lib/net (public addresses only).
 */

const target = (message = 'Enter a website address') => z.string().trim().min(1, message).max(2000);
const kb = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(2)} MB` : `${(b / 1024).toFixed(1)} KB`);
const ms = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(2)} s` : `${n} ms`);

/** Fetches /robots.txt; a missing or unreadable file means "everything allowed" */
async function loadRobots(origin: string): Promise<{ robots: RobotsTxt; status: number | 'error' }> {
  try {
    const { final } = await followRedirects(`${origin}/robots.txt`, { maxHops: 3, maxBytes: 512 * 1024, timeoutMs: 8000 });
    if (final.status === 200 && !/html/i.test(final.headers['content-type'] ?? '')) return { robots: parseRobotsTxt(final.body.toString('utf8')), status: 200 };
    return { robots: { groups: [], sitemaps: [] }, status: final.status };
  } catch {
    return { robots: { groups: [], sitemaps: [] }, status: 'error' };
  }
}

async function tryRequest(url: string, opts: Parameters<typeof httpRequest>[1] = {}): Promise<HttpResponse | null> {
  try {
    return await httpRequest(url, { timeoutMs: 8000, maxBytes: 64 * 1024, ...opts });
  } catch {
    return null;
  }
}

// ---------- Website SEO Score ----------

const AREAS = ['Content & tags', 'Technical', 'Speed', 'Mobile', 'Security', 'Social'] as const;
const AREA_OF: Record<string, (typeof AREAS)[number]> = {
  'Viewport (mobile)': 'Mobile',
  'Open Graph (social sharing)': 'Social',
  'Twitter / X card': 'Social',
  'Canonical URL': 'Technical',
  'Robots meta': 'Technical',
  Language: 'Technical',
  'Character set': 'Technical',
  Hreflang: 'Technical',
  'Structured data': 'Technical',
};

async function seoAudit(t: string) {
  const { html, finalUrl, final, hops } = await fetchPage(t);
  const url = new URL(finalUrl);
  const origin = url.origin;
  const m = readMeta(html, finalUrl);
  const checks: Check[] = metaChecks(m, finalUrl).map((c) => ({ ...c, area: AREA_OF[c.name] ?? 'Content & tags' }));
  const add = (area: (typeof AREAS)[number], name: string, status: Check['status'], detail: string) => checks.push({ area, name, status, detail });

  const [{ robots, status: robotsStatus }, compressed, httpVersion, sitemapProbe] = await Promise.all([
    loadRobots(origin),
    tryRequest(finalUrl, { headers: { 'Accept-Encoding': 'gzip, deflate, br' }, maxBytes: 1024 }),
    url.protocol === 'https:' ? tryRequest(`http://${url.host}${url.pathname}`, { maxBytes: 1024 }) : Promise.resolve(null),
    tryRequest(`${origin}/sitemap.xml`, { maxBytes: 1024 }),
  ]);

  // Content
  const words = wordCount(visibleText(html));
  add('Content & tags', 'Amount of text', words >= 300 ? 'pass' : words >= 100 ? 'warn' : 'fail', `${words.toLocaleString('en-US')} words of visible text${words < 300 ? ' - pages with very little text are hard for search engines to understand. Aim for 300+ words on important pages.' : ''}`);
  add('Content & tags', 'Subheadings', m.headings.h2 ? 'pass' : 'warn', m.headings.h2 ? `${m.headings.h2} H2 and ${m.headings.h3} H3 headings` : 'No H2 subheadings - break longer content into sections with headings.');
  const links = extractLinks(html, finalUrl);
  add('Content & tags', 'Internal links', links.internal.length ? 'pass' : 'warn', links.internal.length ? `${links.internal.length} links to other pages on this site, ${links.external} external` : 'No links to other pages of this site - internal links help visitors and crawlers find your content.');

  // Technical
  add('Technical', 'HTTP status', final.status === 200 ? 'pass' : 'warn', `${final.status} ${final.statusText}`);
  const redirects = hops.length - 1;
  add('Technical', 'Redirects', redirects <= 1 ? 'pass' : 'warn', redirects ? `${redirects} redirect${redirects === 1 ? '' : 's'} before the page (${hops.map((h) => h.status).join(' → ')})${redirects > 1 ? ' - link to the final address to save time.' : ''}` : 'None - the address loads directly');
  if (robotsStatus === 200) {
    const verdict = robotsAllows(robots, 'Googlebot', finalUrl);
    add('Technical', 'robots.txt', verdict.allowed ? 'pass' : 'fail', verdict.allowed ? 'Found, and it allows search engines to crawl this page' : `Found, but it BLOCKS this page (${verdict.rule}) - Google cannot crawl it.`);
  } else add('Technical', 'robots.txt', 'warn', 'No robots.txt found. It is optional, but it is where you point search engines to your sitemap.');
  const sitemapFound = robots.sitemaps.length > 0 || (sitemapProbe?.status === 200 && /xml/i.test(sitemapProbe.headers['content-type'] ?? ''));
  add('Technical', 'XML sitemap', sitemapFound ? 'pass' : 'warn', sitemapFound ? (robots.sitemaps[0] ?? `${origin}/sitemap.xml`) : 'No sitemap found in robots.txt or at /sitemap.xml - a sitemap helps search engines find every page.');
  add('Technical', 'URL', finalUrl.length <= 100 && (url.search.match(/&/g) ?? []).length < 3 ? 'pass' : 'warn', finalUrl.length > 100 ? `${finalUrl.length} characters - short, readable addresses are easier to share and rank.` : url.search ? 'Uses query parameters - fine, but readable paths are clearer.' : 'Short and readable');

  // Speed
  const ttfb = final.ttfbMs;
  add('Speed', 'Server response time', ttfb < 600 ? 'pass' : ttfb < 1500 ? 'warn' : 'fail', `${ms(ttfb)} to the first byte from our server${ttfb >= 600 ? ' - Google recommends under 0.8 s. Caching or a faster host helps.' : ''}`);
  const htmlBytes = final.body.length;
  add('Speed', 'HTML size', htmlBytes < 100 * 1024 ? 'pass' : htmlBytes < 500 * 1024 ? 'warn' : 'fail', `${kb(htmlBytes)}${htmlBytes >= 100 * 1024 ? ' - large HTML slows the first view; move inline data and code into separate files.' : ''}`);
  const encoding = compressed?.headers['content-encoding'];
  add('Speed', 'Compression', encoding ? 'pass' : 'warn', encoding ? `Enabled (${encoding})` : 'Not compressed - turning on gzip or Brotli usually makes HTML 70-80% smaller.');
  const blocking = renderBlocking(html);
  const blockingTotal = blocking.scripts + blocking.stylesheets;
  add('Speed', 'Render-blocking files', blockingTotal <= 3 ? 'pass' : 'warn', `${blocking.scripts} script${blocking.scripts === 1 ? '' : 's'} and ${blocking.stylesheets} stylesheet${blocking.stylesheets === 1 ? '' : 's'} must load before anything shows${blocking.scripts ? ' - add defer or async to scripts' : ''}`);
  const resources = pageResources(html, finalUrl);
  add('Speed', 'Number of files', resources.length <= 50 ? 'pass' : resources.length <= 100 ? 'warn' : 'fail', `${resources.length} files referenced in the HTML (scripts, styles, images, fonts)`);

  // Mobile
  const legacy = /<(object|embed|applet)\b/i.test(html);
  add('Mobile', 'No plugins', legacy ? 'warn' : 'pass', legacy ? 'Uses <object>, <embed> or <applet> - plugins do not work on phones.' : 'No Flash or other plugins');
  const fixedWidth = /<meta[^>]+name=["']viewport["'][^>]+width=\d+/i.test(html);
  if (fixedWidth) add('Mobile', 'Responsive width', 'warn', 'The viewport uses a fixed pixel width - use width=device-width so the page fits every screen.');

  // Security
  const https = url.protocol === 'https:';
  add('Security', 'HTTPS', https ? 'pass' : 'fail', https ? 'The page is served over a secure connection' : 'Not using HTTPS - browsers mark the page "Not secure" and Google prefers HTTPS pages.');
  if (https) {
    const redirectsToHttps = httpVersion && httpVersion.status >= 300 && httpVersion.status < 400 && /^https:/i.test(httpVersion.headers.location ?? '');
    add('Security', 'HTTP → HTTPS redirect', redirectsToHttps ? 'pass' : httpVersion ? 'warn' : 'info', redirectsToHttps ? 'http:// addresses redirect to https://' : httpVersion ? `http:// returns ${httpVersion.status} instead of redirecting - visitors could use the insecure version.` : 'Could not check the http:// version');
    const mixed = resources.filter((r) => r.url.startsWith('http:')).length;
    add('Security', 'Mixed content', mixed ? 'fail' : 'pass', mixed ? `${mixed} file${mixed === 1 ? ' is' : 's are'} loaded over insecure http:// - browsers may block them.` : 'All files load over HTTPS');
    add('Security', 'HSTS', final.headers['strict-transport-security'] ? 'pass' : 'info', final.headers['strict-transport-security'] ? 'Strict-Transport-Security is set' : 'No Strict-Transport-Security header - it tells browsers to always use HTTPS.');
  }
  add('Security', 'Content type sniffing', final.headers['x-content-type-options']?.toLowerCase() === 'nosniff' ? 'pass' : 'info', final.headers['x-content-type-options'] ? `X-Content-Type-Options: ${final.headers['x-content-type-options']}` : 'No X-Content-Type-Options: nosniff header');

  const score = scoreChecks(checks);
  const areaScores = AREAS.map((a) => [a, checks.filter((c) => c.area === a)] as const).filter(([, list]) => list.some((c) => c.status !== 'info'));
  const order = { fail: 0, warn: 1, pass: 2, info: 3 };
  const sorted = [...checks].sort((a, b) => AREAS.indexOf(a.area as never) - AREAS.indexOf(b.area as never) || order[a.status] - order[b.status]);
  const todo = checks.filter((c) => c.status === 'fail' || c.status === 'warn').sort((a, b) => order[a.status] - order[b.status]);
  return {
    result: [
      `SEO score for ${finalUrl}: ${score}/100 (grade ${grade(score)})`,
      '',
      todo.length ? 'To fix, most important first:' : 'Nothing important to fix - well done.',
      ...todo.map((c, i) => `${i + 1}. [${c.area}] ${c.name}: ${c.detail}`),
    ].join('\n'),
    stats: {
      'SEO score': `${score}/100 · ${grade(score)}`,
      ...Object.fromEntries(areaScores.map(([a, list]) => [a, `${scoreChecks(list)}/100`])),
      'To fix': todo.filter((c) => c.status === 'fail').length,
      'To improve': todo.filter((c) => c.status === 'warn').length,
    },
    table: table(['Area', 'Check', 'Result', 'Details'], sorted.map((c) => [c.area ?? '', c.name, MARK[c.status], c.detail])),
  };
}

// ---------- Page speed ----------

const psiCache = new Map<string, { at: number; data: unknown }>();

async function pageSpeedInsights(url: string, strategy: 'mobile' | 'desktop') {
  const key = process.env.PAGESPEED_API_KEY;
  if (!key) return null;
  const cacheKey = `${strategy}:${url}`;
  const cached = psiCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 10 * 60 * 1000) return cached.data;
  const api = new URL('https://www.googleapis.com/pagespeedonline/v5/runPagespeed');
  api.searchParams.set('url', url);
  api.searchParams.set('strategy', strategy);
  api.searchParams.set('category', 'performance');
  api.searchParams.set('key', key);
  try {
    // Fixed, trusted API host; Google runs Lighthouse on its own servers (takes 10-40 s)
    const res = await fetch(api, { signal: AbortSignal.timeout(70_000) });
    if (!res.ok) return null;
    const data = await res.json();
    psiCache.set(cacheKey, { at: Date.now(), data });
    return data;
  } catch {
    return null;
  }
}

async function pageSpeed(t: string, strategy: 'mobile' | 'desktop') {
  const started = Date.now();
  const { html, finalUrl, final, hops } = await fetchPage(t, 5 * 1024 * 1024);
  const [psi, measured, compressed] = await Promise.all([
    pageSpeedInsights(finalUrl, strategy),
    measureResources(html, finalUrl, started),
    tryRequest(finalUrl, { headers: { 'Accept-Encoding': 'gzip, deflate, br' }, maxBytes: 5 * 1024 * 1024 }),
  ]);
  const htmlBytes = final.body.length;
  const resourceBytes = measured.results.reduce((n, r) => n + r.bytes, 0);
  const total = htmlBytes + resourceBytes;
  const requests = measured.results.length + 1;
  const redirectMs = hops.slice(0, -1).reduce((n, h) => n + h.timeMs, 0);
  const blocking = renderBlocking(html);
  const encoding = compressed?.headers['content-encoding'];
  const images = measured.results.filter((r) => r.kind === 'image');
  const heavyImages = images.filter((r) => r.bytes > 200 * 1024);
  const legacyImages = images.filter((r) => /\.(jpe?g|png|gif|bmp)(\?|$)/i.test(r.url) && r.bytes > 50 * 1024);
  const ttfb = final.ttfbMs;

  // Our own quick score from the server-side measurements
  const parts = [
    ttfb < 600 ? 1 : ttfb < 1500 ? 0.5 : 0,
    total < 1.5 * 1048576 ? 1 : total < 4 * 1048576 ? 0.5 : 0,
    requests <= 50 ? 1 : requests <= 100 ? 0.5 : 0,
    blocking.scripts + blocking.stylesheets <= 3 ? 1 : 0.5,
    encoding ? 1 : 0,
    heavyImages.length === 0 ? 1 : heavyImages.length <= 3 ? 0.5 : 0,
    redirectMs < 300 ? 1 : 0.5,
  ];
  const quickScore = Math.round((parts.reduce((a, b) => a + b, 0) / parts.length) * 100);

  const tips: string[] = [];
  if (ttfb >= 600) tips.push(`Server response is slow (${ms(ttfb)}). Use page caching, a CDN or a faster host.`);
  if (!encoding) tips.push('Turn on gzip or Brotli compression for HTML, CSS and JavaScript.');
  if (heavyImages.length) tips.push(`${heavyImages.length} image${heavyImages.length === 1 ? ' is' : 's are'} over 200 KB - resize them and use WebP or AVIF.`);
  else if (legacyImages.length) tips.push(`${legacyImages.length} JPG/PNG images could be smaller as WebP or AVIF.`);
  if (blocking.scripts) tips.push(`Add defer or async to ${blocking.scripts} script${blocking.scripts === 1 ? '' : 's'} in the <head> so the page can show sooner.`);
  if (total > 3 * 1048576) tips.push(`The page weighs ${kb(total)} - aim for under 1.5 MB, especially for mobile visitors.`);
  if (redirectMs >= 300) tips.push(`Redirects add ${ms(redirectMs)} - link straight to ${finalUrl}.`);

  const summary = psi ? summarisePsi(psi as Parameters<typeof summarisePsi>[0]) : null;
  const rows: string[][] = [];
  if (summary) {
    for (const f of summary.field) rows.push([`Real users: ${f.name}`, f.value, f.rating]);
    for (const mtr of summary.metrics) rows.push([`Lab: ${mtr.name}`, mtr.value, mtr.score === null ? '' : mtr.score >= 0.9 ? 'Good' : mtr.score >= 0.5 ? 'Needs improvement' : 'Poor']);
  }
  rows.push(['Time to first byte (from our server)', ms(ttfb), ttfb < 800 ? 'Good' : ttfb < 1800 ? 'Needs improvement' : 'Poor']);
  rows.push(['DNS lookup', ms(final.dnsMs), '']);
  rows.push(['Page weight', kb(total), total < 1.5 * 1048576 ? 'Good' : total < 4 * 1048576 ? 'Heavy' : 'Very heavy']);
  rows.push(['Requests', String(requests), requests <= 50 ? 'Good' : 'Many']);
  rows.push(['Compression', encoding ?? 'none', encoding ? 'Good' : 'Missing']);
  rows.push(['Render-blocking files', `${blocking.scripts} scripts, ${blocking.stylesheets} stylesheets`, blocking.scripts + blocking.stylesheets <= 3 ? 'Good' : 'Improve']);
  for (const c of CONNECTIONS) rows.push([`Estimated full load on ${c.name}`, `${estimateLoadSeconds(total, requests, ttfb, c).toFixed(1)} s`, '']);

  return {
    result: [
      `Speed report for ${finalUrl} (${strategy})`,
      summary ? `Google Lighthouse performance score: ${summary.score}/100` : `Quick speed score: ${quickScore}/100`,
      '',
      ...(summary?.opportunities.length ? ['Biggest opportunities (Lighthouse):', ...summary.opportunities.map((o) => `- ${o.title}${o.saving ? ` (${o.saving})` : ''}`), ''] : []),
      tips.length ? 'What to improve:' : 'No major problems found in the quick check.',
      ...tips.map((x) => `- ${x}`),
    ].join('\n'),
    stats: {
      ...(summary ? { 'Lighthouse score': `${summary.score}/100`, ...(summary.fieldOverall ? { 'Real-user speed': summary.fieldOverall } : {}) } : { 'Quick score': `${quickScore}/100` }),
      'First byte': ms(ttfb),
      'Page weight': kb(total),
      Requests: requests,
      [`Load on 4G (est.)`]: `${estimateLoadSeconds(total, requests, ttfb, CONNECTIONS[1]).toFixed(1)} s`,
    },
    table: table(['Measurement', 'Value', 'Rating'], rows),
    note: summary
      ? undefined
      : 'This report is measured from our server: response time, page weight, requests, compression and render-blocking files. It does not run the page in a browser, so Core Web Vitals (LCP, INP, CLS) are not included.',
  };
}

// ---------- XML sitemap crawler ----------

const TRACKING = /^(utm_\w+|fbclid|gclid|mc_cid|mc_eid|ref|replytocom)$/i;

function normalise(u: string): string {
  const url = new URL(u);
  url.hash = '';
  for (const k of [...url.searchParams.keys()]) if (TRACKING.test(k)) url.searchParams.delete(k);
  return url.toString();
}

async function crawlSitemap(o: { target: string; maxPages: number; changefreq: string; priority: boolean; lastmod: string; respectRobots: boolean }) {
  const started = Date.now();
  const BUDGET_MS = 55_000;
  const first = await fetchPage(o.target);
  const startUrl = normalise(first.finalUrl);
  const origin = new URL(startUrl).origin;
  const host = new URL(startUrl).host;
  const { robots } = o.respectRobots ? await loadRobots(origin) : { robots: { groups: [], sitemaps: [] } as RobotsTxt };
  const crawlDelay = robots.groups.find((g) => g.agents.includes('*'))?.crawlDelay;

  const seen = new Set<string>([startUrl]);
  const queue: { url: string; depth: number }[] = [];
  const entries: (SitemapEntry & { depth: number })[] = [];
  const skipped: [string, string][] = [];
  const today = new Date().toISOString().slice(0, 10);
  let fetched = 0;
  let stoppedEarly = false;

  const consider = (html: string, pageUrl: string, depth: number, res: HttpResponse) => {
    const meta = readMeta(html, pageUrl);
    const robotsMeta = `${meta.robots ?? ''} ${res.headers['x-robots-tag'] ?? ''}`.toLowerCase();
    const canonical = meta.canonical ? normalise(meta.canonical) : pageUrl;
    if (/noindex/.test(robotsMeta)) skipped.push([pageUrl, 'noindex - not added']);
    else if (canonical !== pageUrl && new URL(canonical).host === host) {
      skipped.push([pageUrl, `canonical is ${canonical}`]);
      if (!seen.has(canonical)) {
        seen.add(canonical);
        queue.push({ url: canonical, depth });
      }
    } else {
      const lm = res.headers['last-modified'] ? new Date(res.headers['last-modified']) : null;
      entries.push({
        loc: pageUrl,
        depth,
        lastmod: o.lastmod === 'server' ? (lm && !Number.isNaN(lm.getTime()) ? lm.toISOString().slice(0, 10) : undefined) : o.lastmod === 'today' ? today : undefined,
        changefreq: o.changefreq !== 'none' ? o.changefreq : undefined,
        priority: o.priority ? depthPriority(depth) : undefined,
      });
    }
    if (/nofollow/.test(robotsMeta)) return;
    for (const link of extractLinks(html, pageUrl).internal) {
      let n: string;
      try {
        n = normalise(link);
      } catch {
        continue;
      }
      if (new URL(n).host !== host || seen.has(n)) continue;
      seen.add(n);
      if (o.respectRobots && !robotsAllows(robots, 'Googlebot', n).allowed) {
        skipped.push([n, 'blocked by robots.txt']);
        continue;
      }
      queue.push({ url: n, depth: depth + 1 });
    }
  };

  consider(first.html, startUrl, 0, first.final);
  fetched = 1;

  const worker = async () => {
    while (queue.length && entries.length < o.maxPages) {
      if (Date.now() - started > BUDGET_MS) {
        stoppedEarly = true;
        return;
      }
      const { url, depth } = queue.shift()!;
      try {
        if (crawlDelay) await new Promise((r) => setTimeout(r, Math.min(crawlDelay, 2) * 1000));
        const { hops, final } = await followRedirects(url, { maxHops: 3, maxBytes: 2 * 1024 * 1024, timeoutMs: 8000, headers: { 'Accept-Encoding': 'identity', Accept: 'text/html' } });
        fetched++;
        const finalUrl = normalise(hops.at(-1)!.url);
        if (new URL(finalUrl).host !== host) {
          skipped.push([url, 'redirects to another site']);
          continue;
        }
        if (final.status !== 200) {
          skipped.push([url, `HTTP ${final.status}`]);
          continue;
        }
        if (!/html/i.test(final.headers['content-type'] ?? '')) {
          skipped.push([url, `not a page (${(final.headers['content-type'] ?? 'unknown').split(';')[0]})`]);
          continue;
        }
        if (finalUrl !== url) {
          if (seen.has(finalUrl) && hops.length > 1) {
            skipped.push([url, `redirects to ${finalUrl}`]);
            continue;
          }
          seen.add(finalUrl);
        }
        consider(final.body.toString('utf8'), finalUrl, depth, final);
      } catch (e) {
        skipped.push([url, e instanceof ToolError ? e.message : 'could not be fetched']);
      }
    }
  };
  // Polite: at most 4 requests at a time (1 when robots.txt asks for a crawl delay)
  await Promise.all(Array.from({ length: crawlDelay ? 1 : 4 }, worker));

  const limited = entries.length >= o.maxPages && queue.length > 0;
  const list = entries.slice(0, o.maxPages).sort((a, b) => a.depth - b.depth || a.loc.localeCompare(b.loc));
  const notes: string[] = [];
  if (limited) notes.push(`Stopped at ${o.maxPages} pages - ${queue.length} more links were found. Choose a higher limit for bigger sites.`);
  if (stoppedEarly) notes.push('The crawl stopped after about a minute; the sitemap contains the pages found so far.');
  notes.push(`Save the file as sitemap.xml in your site's root folder, then add "Sitemap: ${origin}/sitemap.xml" to robots.txt and submit it in Google Search Console.`);
  return {
    result: sitemapXml(list.map(({ depth: _d, ...e }) => e)),
    fileName: 'sitemap.xml',
    stats: {
      'URLs in sitemap': list.length,
      'Pages fetched': fetched,
      Skipped: skipped.length,
      'Crawl time': `${((Date.now() - started) / 1000).toFixed(1)} s`,
      ...(robots.sitemaps.length ? { 'Existing sitemap': robots.sitemaps[0] } : {}),
    },
    table: table(
      ['URL', 'Depth', 'Status'],
      [...list.slice(0, 150).map((e) => [e.loc, String(e.depth), 'Added']), ...skipped.slice(0, 50).map(([u, why]) => [u, '', `Skipped: ${why}`])]
    ),
    note: notes.join(' '),
  };
}

// ---------- Is it down? ----------

async function isItDown(t: string) {
  const url = parseHttpUrl(t);
  const checkedAt = new Date().toUTCString();
  let ip = '';
  try {
    ip = (await resolvePublic(url.hostname)).ip;
  } catch (e) {
    if (e instanceof ToolError && e.code === 'DNS_FAILED') {
      return {
        result: `${url.hostname} looks DOWN for everyone: its domain name does not resolve.`,
        stats: { Verdict: 'Down', Reason: 'Domain not found (DNS)', 'Checked at': checkedAt },
        note: 'The domain has no DNS records. It may have expired, be misspelled, or the DNS provider may be having problems. Check the spelling, then use our DNS Lookup or Domain WHOIS tools.',
      };
    }
    throw e;
  }
  let lastError = '';
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const { hops, final } = await followRedirects(url.toString(), { maxHops: 5, maxBytes: 64 * 1024, timeoutMs: 12_000, headers: { Accept: 'text/html,*/*' } });
      const status = final.status;
      const up = status < 500;
      const verdict = status < 400 ? 'Up' : status < 500 ? 'Up (with an error page)' : 'Down (server error)';
      return {
        result:
          status < 400
            ? `${url.hostname} is UP. It responded in ${ms(final.timeMs)} - if it is not loading for you, the problem is probably on your side.`
            : status < 500
              ? `${url.hostname} is responding, but returned HTTP ${status} ${final.statusText} for this address.`
              : `${url.hostname} looks DOWN: the server returned HTTP ${status} ${final.statusText}.`,
        stats: { Verdict: verdict, 'HTTP status': `${status} ${final.statusText}`, 'Response time': ms(final.timeMs), 'IP address': ip, Redirects: hops.length - 1, 'Checked at': checkedAt },
        note: up
          ? 'Still not working for you? Try another browser or a private window, restart your router, switch between Wi-Fi and mobile data, or flush your DNS cache. Your network, firewall or country may also be blocking the site.'
          : 'The website is reachable but failing. This is usually temporary (overload or maintenance) - try again in a few minutes. If it is your site, check the server logs.',
      };
    } catch (e) {
      lastError = e instanceof ToolError ? e.message : 'The connection failed';
      if (attempt === 1) await new Promise((r) => setTimeout(r, 1500));
    }
  }
  return {
    result: `${url.hostname} looks DOWN for everyone: ${lastError.replace(/\.$/, '')}.`,
    stats: { Verdict: 'Down', Reason: lastError, 'IP address': ip, Attempts: 2, 'Checked at': checkedAt },
    note: 'We could not get a response after two tries from our server. The site may be offline, overloaded, or blocking automated checks. Try again in a few minutes.',
  };
}

export const processors: ProcessorMap = {
  'website-seo-score': defineProcessor(z.object({ target: target('Enter a page URL') }), ({ target: t }) => seoAudit(t)),
  'page-speed-test': defineProcessor(
    z.object({ target: target('Enter a page URL'), strategy: z.enum(['mobile', 'desktop']).optional().default('mobile') }),
    ({ target: t, strategy }) => pageSpeed(t, strategy)
  ),
  'xml-sitemap-generator': defineProcessor(
    z.object({
      target: target('Enter your website address'),
      maxPages: z.coerce.number().int().min(10).max(500).optional().default(100),
      changefreq: z.enum(['none', 'daily', 'weekly', 'monthly', 'yearly']).optional().default('none'),
      priority: bool(false),
      lastmod: z.enum(['server', 'today', 'none']).optional().default('server'),
      respectRobots: bool(true),
    }),
    (o) => crawlSitemap(o)
  ),
  'is-it-down': defineProcessor(z.object({ target: target('Enter a website address') }), ({ target: t }) => isItDown(t)),
};
