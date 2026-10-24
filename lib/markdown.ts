import { Marked, type Tokens } from 'marked';

/**
 * Markdown for articles and pages written in the admin panel. Safe to put straight into the page:
 * raw HTML in the text is shown as text, only http(s), mailto and same-site links are kept,
 * and links to other sites open in a new tab.
 */

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A link or image address that is safe to use, or null */
export function safeHref(href: string | null | undefined): string | null {
  if (!href) return null;
  const h = href.trim();
  if (/^(https?:|mailto:)/i.test(h)) return h;
  if (/^\/(?![/\\])/.test(h) || h.startsWith('#')) return h;
  return null;
}

/** "What it does" -> "what-it-does", for heading anchors */
export const headingId = (text: string) =>
  text
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z]+;/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'section';

const marked = new Marked({
  gfm: true,
  breaks: false,
  renderer: {
    // Section headings get an id, so the "On this page" list can link to them
    heading({ tokens, depth }: Tokens.Heading) {
      const text = this.parser.parseInline(tokens);
      return depth === 2 || depth === 3 ? `<h${depth} id="${headingId(text)}">${text}</h${depth}>\n` : `<h${depth}>${text}</h${depth}>\n`;
    },
    // Any HTML typed into the text is shown, not run
    html({ text }: Tokens.HTML | Tokens.Tag) {
      return escapeHtml(text);
    },
    link({ href, title, tokens }: Tokens.Link) {
      const text = this.parser.parseInline(tokens);
      const safe = safeHref(href);
      if (!safe) return text;
      const external = /^https?:/i.test(safe);
      return `<a href="${escapeHtml(safe)}"${title ? ` title="${escapeHtml(title)}"` : ''}${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${text}</a>`;
    },
    image({ href, title, text }: Tokens.Image) {
      const safe = safeHref(href);
      if (!safe || safe.startsWith('mailto:')) return escapeHtml(text);
      return `<img src="${escapeHtml(safe)}" alt="${escapeHtml(text)}"${title ? ` title="${escapeHtml(title)}"` : ''} loading="lazy" decoding="async">`;
    },
  },
});

export function renderMarkdown(md: string): string {
  return marked.parse(md ?? '', { async: false }) as string;
}

/** The ## headings, for an "On this page" list */
export function markdownHeadings(md: string): { id: string; title: string }[] {
  return marked
    .lexer(md ?? '')
    .filter((t): t is Tokens.Heading => t.type === 'heading' && t.depth === 2)
    .map((t) => ({ id: headingId(marked.parseInline(t.text, { async: false }) as string), title: t.text.replace(/[*_`]/g, '') }));
}

/** Plain text from Markdown, for word counts and descriptions */
export const markdownText = (md: string) =>
  (md ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s*(?:[-*+]|\d+\.)\s+/gm, '')
    .replace(/[*_`~]+/g, '')
    .replace(/[#>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Reading time at about 230 words a minute, at least 1 */
export const readingTime = (text: string) => Math.max(1, Math.round(text.split(/\s+/).filter(Boolean).length / 230));
