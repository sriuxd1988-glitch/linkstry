/**
 * Checks one page's search title and description against what Google shows and rewards. Used by the admin SEO page.
 */

export interface SeoPageInput {
  /** The title as search engines see it, including " | Site name" */
  fullTitle: string;
  description: string;
  /** The keyword the page should rank for */
  keyword?: string;
  robots?: string;
}

export type SeoIssue = { level: 'error' | 'warn'; text: string };

/** Google shows about 60 characters of a title and 160 of a description */
export const LIMITS = { title: 60, descMin: 110, descMax: 160 };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function auditPage(p: SeoPageInput): SeoIssue[] {
  const issues: SeoIssue[] = [];
  const t = p.fullTitle.trim();
  const d = p.description.trim();
  if (p.robots?.includes('noindex')) issues.push({ level: 'warn', text: 'Hidden from search results' });
  if (!t) issues.push({ level: 'error', text: 'No title' });
  else if (t.length > LIMITS.title + 10) issues.push({ level: 'error', text: `Title is ${t.length} characters; Google cuts it off after about ${LIMITS.title}` });
  else if (t.length > LIMITS.title) issues.push({ level: 'warn', text: `Title is ${t.length} characters; the end may be cut off` });
  else if (t.length < 25) issues.push({ level: 'warn', text: `Title is only ${t.length} characters; add what makes the page worth clicking` });
  if (!d) issues.push({ level: 'error', text: 'No description' });
  else if (d.length > LIMITS.descMax) issues.push({ level: 'warn', text: `Description is ${d.length} characters; Google shows about ${LIMITS.descMax}` });
  else if (d.length < LIMITS.descMin) issues.push({ level: 'warn', text: `Description is only ${d.length} characters; aim for ${LIMITS.descMin}-${LIMITS.descMax}` });
  if (p.keyword) {
    const k = norm(p.keyword);
    if (t && !norm(t).includes(k)) issues.push({ level: 'warn', text: `Title doesn’t contain the main keyword “${p.keyword}”` });
    if (d && !norm(d).includes(k) && !norm(t).includes(k)) issues.push({ level: 'warn', text: `Neither the title nor the description mentions “${p.keyword}”` });
  }
  return issues;
}

/** 0-100: the share of pages with no problems, errors counting double */
export function seoScore(results: SeoIssue[][]): number {
  if (!results.length) return 100;
  const penalty = results.reduce((n, r) => n + Math.min(2, r.reduce((m, i) => m + (i.level === 'error' ? 2 : 1), 0)), 0);
  return Math.max(0, Math.round(100 - (penalty / (results.length * 2)) * 100));
}
