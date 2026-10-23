import he from 'he';
import { tags, type PageMeta } from './html-meta';
import { robotsVerdict, type RobotsGroup } from './processors/modules/seo';

/**
 * Pure building blocks for the SEO audits (Meta Tags Analyzer, Website SEO Score Checker,
 * XML Sitemap Generator): tag checks, robots.txt parsing, link extraction, scoring and sitemap XML.
 */

export type CheckStatus = 'pass' | 'warn' | 'fail' | 'info';
export interface Check {
  name: string;
  status: CheckStatus;
  detail: string;
  /** Group shown in the full audit */
  area?: string;
}

export const MARK: Record<CheckStatus, string> = { pass: '✓ Good', warn: '⚠ Improve', fail: '✗ Missing / problem', info: 'ℹ Info' };

/** Rough pixel width of a title in Google results (Arial ~20px); long titles are cut at about 600px */
export function titlePixels(s: string): number {
  let w = 0;
  for (const ch of s) w += /[ilIj.,:;'|!]/.test(ch) ? 5 : /[mwMW]/.test(ch) ? 15 : /[A-Z]/.test(ch) ? 12 : /\s/.test(ch) ? 5 : 10;
  return w;
}

/** The tag checks shared by the Meta Tags Analyzer and the full SEO audit */
export function metaChecks(m: PageMeta, finalUrl: string): Check[] {
  const checks: Check[] = [];
  const add = (name: string, status: CheckStatus, detail: string) => checks.push({ name, status, detail });

  const tl = m.title?.length ?? 0;
  const px = m.title ? titlePixels(m.title) : 0;
  if (!m.title) add('Title tag', 'fail', 'No <title>. Every page needs a unique, descriptive title - it is the clickable headline in search results.');
  else if (tl < 20) add('Title tag', 'warn', `${tl} characters - quite short. Aim for 30-60 characters that describe the page.`);
  else if (px > 600 || tl > 65) add('Title tag', 'warn', `${tl} characters (~${px}px) - likely to be cut off in Google, which shows about 600px. Put the important words first.`);
  else add('Title tag', 'pass', `${tl} characters (~${px}px)`);
  if (m.titleCount > 1) add('Duplicate title tags', 'warn', `${m.titleCount} <title> tags found - keep exactly one.`);

  const dl = m.description?.length ?? 0;
  if (!m.description) add('Meta description', 'fail', 'No meta description. Google may write its own snippet; a good description (70-160 characters) can improve clicks.');
  else if (dl < 70) add('Meta description', 'warn', `${dl} characters - short. 70-160 characters gives searchers a better summary.`);
  else if (dl > 160) add('Meta description', 'warn', `${dl} characters - may be cut off around 155-160 characters.`);
  else add('Meta description', 'pass', `${dl} characters`);

  const same = (a: string) => a.replace(/\/$/, '') === finalUrl.replace(/\/$/, '');
  if (!m.canonical) add('Canonical URL', 'warn', 'No canonical link. Adding <link rel="canonical"> tells search engines the preferred address and avoids duplicates.');
  else add('Canonical URL', same(m.canonical) ? 'pass' : 'info', same(m.canonical) ? m.canonical : `${m.canonical} (differs from this URL - fine if intentional)`);

  const robots = (m.robots ?? '').toLowerCase();
  if (/noindex/.test(robots)) add('Robots meta', 'fail', `"${m.robots}" - this page asks search engines NOT to index it.`);
  else add('Robots meta', 'pass', m.robots ? `"${m.robots}"` : 'Not set (defaults to index, follow)');

  add('Viewport (mobile)', m.viewport ? 'pass' : 'fail', m.viewport ? `"${m.viewport}"` : 'No viewport meta tag - the page will not scale properly on phones.');
  add('Language', m.lang ? 'pass' : 'warn', m.lang ? `<html lang="${m.lang}">` : 'No lang attribute on <html> - it helps screen readers and search engines.');
  add('Character set', m.charset ? 'pass' : 'warn', m.charset ? m.charset.toUpperCase() : 'No charset declared - add <meta charset="utf-8">.');
  add('H1 heading', m.h1.length === 1 ? 'pass' : m.h1.length ? 'warn' : 'fail', m.h1.length === 1 ? `"${m.h1[0].slice(0, 80)}"` : m.h1.length ? `${m.h1.length} H1 headings - one main heading is clearest.` : 'No H1 heading.');
  const ogMissing = ['og:title', 'og:description', 'og:image'].filter((k) => !m.og[k]);
  add('Open Graph (social sharing)', ogMissing.length ? (ogMissing.length === 3 ? 'fail' : 'warn') : 'pass', ogMissing.length ? `Missing ${ogMissing.join(', ')} - links shared on Facebook, LinkedIn and WhatsApp may look plain.` : 'Title, description and image set');
  add('Twitter / X card', m.twitter['twitter:card'] ? 'pass' : 'info', m.twitter['twitter:card'] ? `"${m.twitter['twitter:card']}"` : 'No twitter:card - X falls back to Open Graph tags.');
  add('Favicon', m.favicon ? 'pass' : 'warn', m.favicon ?? 'No icon link found (browsers will still try /favicon.ico).');
  add('Structured data', m.jsonLdTypes.length ? 'pass' : 'info', m.jsonLdTypes.length ? `JSON-LD: ${m.jsonLdTypes.join(', ')}` : 'No JSON-LD structured data found.');
  if (m.images) add('Image alt text', m.imagesWithoutAlt ? 'warn' : 'pass', m.imagesWithoutAlt ? `${m.imagesWithoutAlt} of ${m.images} images have no alt attribute.` : `All ${m.images} images have alt attributes.`);
  if (m.hreflang.length) add('Hreflang', 'info', `${m.hreflang.length} language versions: ${m.hreflang.map((h) => h.lang).join(', ')}`);
  return checks;
}

/** Share of checks passed, 0-100 (Improve counts half; Info is not scored) */
export function scoreChecks(checks: Check[]): number {
  const scored = checks.filter((c) => c.status !== 'info');
  if (!scored.length) return 100;
  return Math.round((scored.reduce((a, c) => a + (c.status === 'pass' ? 1 : c.status === 'warn' ? 0.5 : 0), 0) / scored.length) * 100);
}

export const grade = (score: number) => (score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 65 ? 'C' : score >= 50 ? 'D' : 'F');

// ---------- robots.txt ----------

export interface RobotsTxt {
  groups: RobotsGroup[];
  sitemaps: string[];
}

/** Parses robots.txt into user-agent groups (consecutive User-agent lines share one group) and Sitemap lines */
export function parseRobotsTxt(text: string): RobotsTxt {
  const groups: RobotsGroup[] = [];
  const sitemaps: string[] = [];
  let current: RobotsGroup | null = null;
  let lastWasAgent = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim();
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === 'user-agent') {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value);
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (key === 'sitemap' && value) sitemaps.push(value);
    else if (current && (key === 'allow' || key === 'disallow')) current.rules.push({ type: key === 'allow' ? 'Allow' : 'Disallow', path: value });
    else if (current && key === 'crawl-delay' && Number.isFinite(Number(value))) current.crawlDelay = Number(value);
  }
  return { groups, sitemaps };
}

export function robotsAllows(robots: RobotsTxt, agent: string, url: string): { allowed: boolean; rule: string } {
  const u = new URL(url);
  return robotsVerdict(robots.groups, agent, u.pathname + u.search);
}

// ---------- Page content ----------

/** Visible text of a page (scripts, styles and tags removed) */
export function visibleText(html: string): string {
  const body = html.split(/<body\b[^>]*>/i)[1] ?? html;
  return he
    .decode(
      body
        .replace(/<!--[\s\S]*?-->/g, ' ')
        .replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
    )
    .replace(/\s+/g, ' ')
    .trim();
}

export const wordCount = (text: string) => (text ? text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length : 0);

export interface PageLinks {
  /** Same-site page links, absolute, without #fragments, de-duplicated */
  internal: string[];
  external: number;
  nofollow: number;
}

const SKIP_EXT = /\.(jpe?g|png|gif|webp|avif|svg|ico|pdf|zip|gz|rar|7z|mp3|mp4|webm|mov|avi|docx?|xlsx?|pptx?|csv|xml|json|txt|css|js|woff2?|ttf|exe|dmg|apk)$/i;

/** Links on a page, split into internal (same host, crawlable pages) and external */
export function extractLinks(html: string, baseUrl: string): PageLinks {
  const base = new URL(baseUrl);
  const baseTag = tags(html, 'base')[0]?.href;
  const root = baseTag ? new URL(baseTag, base) : base;
  const internal = new Set<string>();
  let external = 0;
  let nofollow = 0;
  for (const a of tags(html, 'a')) {
    const href = a.href?.trim();
    if (!href || /^(#|javascript:|mailto:|tel:|data:)/i.test(href)) continue;
    if ((a.rel ?? '').toLowerCase().split(/\s+/).includes('nofollow')) nofollow++;
    let u: URL;
    try {
      u = new URL(href, root);
    } catch {
      continue;
    }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') continue;
    if (u.hostname.replace(/^www\./, '') !== base.hostname.replace(/^www\./, '')) {
      external++;
      continue;
    }
    u.hash = '';
    if (SKIP_EXT.test(u.pathname)) continue;
    internal.add(u.toString());
  }
  return { internal: [...internal], external, nofollow };
}

// ---------- Sitemap XML ----------

export interface SitemapEntry {
  loc: string;
  lastmod?: string;
  changefreq?: string;
  priority?: number;
}

const xmlEscape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

export function sitemapXml(entries: SitemapEntry[]): string {
  const urls = entries.map((e) =>
    [
      '  <url>',
      `    <loc>${xmlEscape(e.loc)}</loc>`,
      e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>` : '',
      e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : '',
      e.priority !== undefined ? `    <priority>${e.priority.toFixed(1)}</priority>` : '',
      '  </url>',
    ]
      .filter(Boolean)
      .join('\n')
  );
  return ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...urls, '</urlset>'].join('\n');
}

/** Priority from depth: the home page 1.0, then 0.8, 0.6 ... never below 0.3 */
export const depthPriority = (depth: number) => Math.max(0.3, Math.round((1 - depth * 0.2) * 10) / 10);
