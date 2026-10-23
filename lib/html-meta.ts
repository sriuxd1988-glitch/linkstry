import he from 'he';

/**
 * Reads the SEO-relevant parts of an HTML page without a DOM: title, meta and link tags, headings,
 * JSON-LD types and the resources a page loads. Pure functions, unit-tested.
 */

export type Attrs = Record<string, string>;

/** Attributes of one tag: <meta name="x" content='y' data-z> -> { name: 'x', content: 'y', 'data-z': '' } */
export function parseAttrs(tag: string): Attrs {
  const attrs: Attrs = {};
  const body = tag.replace(/^<\s*[\w:-]+/, '').replace(/\/?>$/, '');
  for (const m of body.matchAll(/([^\s"'=<>`/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) {
    attrs[m[1].toLowerCase()] = he.decode(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return attrs;
}

/** Removes comments, and the contents (not the opening tags) of scripts and styles, so tags inside them are not read; JSON-LD is kept */
const stripComments = (html: string) =>
  html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/(<(script|style|noscript|template)\b[^>]*>)[\s\S]*?<\/\2>/gi, (m, open: string, t: string) => (/application\/ld\+json/i.test(open) ? m : `${open}</${t}>`));

export function tags(html: string, name: string): Attrs[] {
  return [...stripComments(html).matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map((m) => parseAttrs(m[0]));
}

const text = (s: string) => he.decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

export interface PageMeta {
  title?: string;
  titleCount: number;
  lang?: string;
  charset?: string;
  description?: string;
  robots?: string;
  viewport?: string;
  canonical?: string;
  favicon?: string;
  generator?: string;
  hreflang: { lang: string; href: string }[];
  og: Record<string, string>;
  twitter: Record<string, string>;
  metas: { key: string; value: string }[];
  h1: string[];
  headings: Record<string, number>;
  jsonLdTypes: string[];
  images: number;
  imagesWithoutAlt: number;
}

/** Everything a meta-tag audit needs from a page */
export function readMeta(html: string, baseUrl?: string): PageMeta {
  const clean = stripComments(html);
  const abs = (href?: string) => {
    if (!href) return href;
    try {
      return baseUrl ? new URL(href, baseUrl).toString() : href;
    } catch {
      return href;
    }
  };
  // Only the document title counts: SVG icons in the body have <title> elements of their own
  const head = clean.split(/<\/head>/i)[0].replace(/<svg\b[\s\S]*?<\/svg>/gi, '');
  const titles = [...head.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map((m) => text(m[1]));
  const metas = tags(html, 'meta');
  const links = tags(html, 'link');
  const metaBy = (attr: string, value: string) => metas.find((m) => m[attr]?.toLowerCase() === value)?.content;
  const og: Record<string, string> = {};
  const twitter: Record<string, string> = {};
  for (const m of metas) {
    const key = (m.property || m.name || '').toLowerCase();
    if (key.startsWith('og:') && m.content !== undefined && !(key in og)) og[key] = m.content;
    if (key.startsWith('twitter:') && m.content !== undefined && !(key in twitter)) twitter[key] = m.content;
  }
  const rel = (r: string) => links.filter((l) => (l.rel ?? '').toLowerCase().split(/\s+/).includes(r));
  const headings: Record<string, number> = {};
  for (let i = 1; i <= 6; i++) headings[`h${i}`] = (clean.match(new RegExp(`<h${i}\\b`, 'gi')) ?? []).length;
  const jsonLdTypes = new Set<string>();
  for (const m of html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const walk = (v: unknown): void => {
        if (Array.isArray(v)) v.forEach(walk);
        else if (v && typeof v === 'object') {
          const t = (v as Record<string, unknown>)['@type'];
          if (typeof t === 'string') jsonLdTypes.add(t);
          else if (Array.isArray(t)) t.forEach((x) => typeof x === 'string' && jsonLdTypes.add(x));
          Object.values(v).forEach(walk);
        }
      };
      walk(JSON.parse(m[1].trim()));
    } catch {
      jsonLdTypes.add('(invalid JSON-LD)');
    }
  }
  const imgs = tags(html, 'img');
  const htmlTag = tags(html, 'html')[0] ?? {};
  return {
    title: titles[0],
    titleCount: titles.length,
    lang: htmlTag.lang,
    charset: metas.find((m) => m.charset)?.charset ?? metaBy('http-equiv', 'content-type')?.match(/charset=([\w-]+)/i)?.[1],
    description: metaBy('name', 'description'),
    robots: metaBy('name', 'robots'),
    viewport: metaBy('name', 'viewport'),
    canonical: abs(rel('canonical')[0]?.href),
    favicon: abs((rel('icon')[0] ?? rel('shortcut')[0] ?? rel('apple-touch-icon')[0])?.href),
    generator: metaBy('name', 'generator'),
    hreflang: rel('alternate')
      .filter((l) => l.hreflang)
      .map((l) => ({ lang: l.hreflang, href: abs(l.href) ?? '' })),
    og,
    twitter,
    metas: metas
      .map((m) => {
        const key = m.charset ? 'charset' : m.name || m.property || m['http-equiv'] || m.itemprop || '';
        return { key, value: m.charset ?? m.content ?? '' };
      })
      .filter((m) => m.key),
    h1: [...clean.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => text(m[1])),
    headings,
    jsonLdTypes: [...jsonLdTypes],
    images: imgs.length,
    imagesWithoutAlt: imgs.filter((i) => !('alt' in i)).length,
  };
}

export type ResourceKind = 'script' | 'stylesheet' | 'image' | 'font' | 'media' | 'other';

/** Resources a page loads directly from its HTML (not those added later by scripts or CSS) */
export function pageResources(html: string, baseUrl: string): { url: string; kind: ResourceKind }[] {
  const clean = stripComments(html);
  const out = new Map<string, ResourceKind>();
  const add = (href: string | undefined, kind: ResourceKind) => {
    if (!href || /^(data|blob|javascript|about|mailto):/i.test(href.trim())) return;
    try {
      const u = new URL(href.trim(), baseUrl);
      if (u.protocol === 'http:' || u.protocol === 'https:') {
        u.hash = '';
        if (!out.has(u.toString())) out.set(u.toString(), kind);
      }
    } catch {
      // ignore broken URLs
    }
  };
  for (const s of tags(clean, 'script')) add(s.src, 'script');
  for (const l of tags(clean, 'link')) {
    const rel = (l.rel ?? '').toLowerCase();
    if (rel.includes('stylesheet')) add(l.href, 'stylesheet');
    else if (rel.includes('icon')) add(l.href, 'image');
    else if (rel.includes('preload') || rel.includes('modulepreload')) {
      const as = (l.as ?? '').toLowerCase();
      add(l.href, as === 'font' ? 'font' : as === 'style' ? 'stylesheet' : as === 'image' ? 'image' : 'script');
    }
  }
  for (const i of tags(clean, 'img')) add(i.src || i['data-src'] || i.srcset?.split(',')[0]?.trim().split(/\s+/)[0], 'image');
  for (const v of tags(clean, 'video')) {
    add(v.poster, 'image');
    add(v.src, 'media');
  }
  for (const s of tags(clean, 'source')) add(s.src || s.srcset?.split(',')[0]?.trim().split(/\s+/)[0], s.type?.startsWith('image') || s.srcset ? 'image' : 'media');
  for (const f of tags(clean, 'iframe')) add(f.src, 'other');
  return [...out].map(([url, kind]) => ({ url, kind }));
}

/** Pixel size from the first bytes of a PNG, GIF, JPEG or WebP file */
export function imageSize(b: Uint8Array): { width: number; height: number } | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50) return { width: v.getUint32(16), height: v.getUint32(20) };
  if (b.length > 10 && b[0] === 0x47 && b[1] === 0x49) return { width: v.getUint16(6, true), height: v.getUint16(8, true) };
  if (b.length > 30 && b[0] === 0x52 && b[8] === 0x57) {
    const chunk = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (chunk === 'VP8 ') return { width: v.getUint16(26, true) & 0x3fff, height: v.getUint16(28, true) & 0x3fff };
    if (chunk === 'VP8L') {
      const bits = v.getUint32(21, true);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (chunk === 'VP8X') return { width: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), height: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    // Walk the JPEG segments to the start-of-frame marker
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const marker = b[i + 1];
      const len = v.getUint16(i + 2);
      if ((marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xcf && marker !== 0xc8 && marker !== 0xcc)) return { width: v.getUint16(i + 7), height: v.getUint16(i + 5) };
      i += 2 + len;
    }
  }
  return null;
}

/** "WordPress theme" header of a style.css file */
export function parseThemeHeader(css: string): Record<string, string> {
  const head = css.slice(0, 8192).match(/\/\*([\s\S]*?)\*\//)?.[1] ?? '';
  const fields = ['Theme Name', 'Theme URI', 'Author', 'Author URI', 'Description', 'Version', 'Template', 'License', 'Text Domain', 'Requires at least', 'Tested up to', 'Requires PHP'];
  const out: Record<string, string> = {};
  for (const f of fields) {
    const m = head.match(new RegExp(`^[\\s*]*${f}\\s*:\\s*(.+)$`, 'im'));
    if (m) out[f] = m[1].trim();
  }
  return out;
}

/** Theme and plugin folder names referenced in a WordPress page */
export function wordpressAssets(html: string): { themes: string[]; plugins: string[]; signals: string[] } {
  const themes = new Set<string>();
  const plugins = new Set<string>();
  // Paths may be escaped in inline JSON (\/wp-content\/themes\/...)
  const src = html.replace(/\\\//g, '/');
  for (const m of src.matchAll(/\/wp-content\/themes\/([a-z0-9_.-]+)\//gi)) themes.add(m[1]);
  for (const m of src.matchAll(/\/wp-content\/plugins\/([a-z0-9_.-]+)\//gi)) plugins.add(m[1]);
  const signals: string[] = [];
  if (/\/wp-content\//i.test(src)) signals.push('/wp-content/ paths');
  if (/\/wp-includes\//i.test(src)) signals.push('/wp-includes/ paths');
  if (/<link[^>]+rel=["']https:\/\/api\.w\.org\/["']/i.test(src)) signals.push('WordPress REST API link');
  if (/<meta[^>]+name=["']generator["'][^>]+WordPress/i.test(src)) signals.push('Generator meta tag');
  return { themes: [...themes], plugins: [...plugins], signals };
}
