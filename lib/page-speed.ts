import { tags } from './html-meta';

/**
 * Page Speed Test helpers: reading Google PageSpeed Insights (Lighthouse) results, counting
 * render-blocking files and estimating load times from page weight. Pure functions, unit-tested.
 */

export interface PsiMetric {
  name: string;
  value: string;
  score: number | null;
}

export interface PsiField {
  name: string;
  value: string;
  rating: string;
}

export interface PsiSummary {
  score: number;
  metrics: PsiMetric[];
  field: PsiField[];
  fieldOverall?: string;
  opportunities: { title: string; saving: string }[];
  lighthouseVersion?: string;
}

interface PsiAudit {
  title?: string;
  score?: number | null;
  displayValue?: string;
  scoreDisplayMode?: string;
  metricSavings?: Record<string, number>;
  details?: { type?: string; overallSavingsMs?: number; overallSavingsBytes?: number };
}

interface PsiResponse {
  lighthouseResult?: {
    lighthouseVersion?: string;
    categories?: { performance?: { score?: number | null } };
    audits?: Record<string, PsiAudit>;
  };
  loadingExperience?: { overall_category?: string; metrics?: Record<string, { percentile?: number; category?: string }> };
}

const LAB: [string, string][] = [
  ['first-contentful-paint', 'First Contentful Paint'],
  ['largest-contentful-paint', 'Largest Contentful Paint'],
  ['total-blocking-time', 'Total Blocking Time'],
  ['cumulative-layout-shift', 'Cumulative Layout Shift'],
  ['speed-index', 'Speed Index'],
];

const FIELD: [string, string, (p: number) => string][] = [
  ['LARGEST_CONTENTFUL_PAINT_MS', 'Largest Contentful Paint (LCP)', (p) => `${(p / 1000).toFixed(1)} s`],
  ['INTERACTION_TO_NEXT_PAINT', 'Interaction to Next Paint (INP)', (p) => `${p} ms`],
  ['CUMULATIVE_LAYOUT_SHIFT_SCORE', 'Cumulative Layout Shift (CLS)', (p) => (p / 100).toFixed(2)],
  ['FIRST_CONTENTFUL_PAINT_MS', 'First Contentful Paint (FCP)', (p) => `${(p / 1000).toFixed(1)} s`],
  ['EXPERIMENTAL_TIME_TO_FIRST_BYTE', 'Time to First Byte (TTFB)', (p) => `${(p / 1000).toFixed(2)} s`],
];

const RATING: Record<string, string> = { FAST: 'Good', AVERAGE: 'Needs improvement', SLOW: 'Poor' };

/** Summarises a PageSpeed Insights v5 response */
export function summarisePsi(data: PsiResponse): PsiSummary {
  const lr = data.lighthouseResult ?? {};
  const audits = lr.audits ?? {};
  const metrics = LAB.filter(([id]) => audits[id]).map(([id, name]) => ({ name, value: audits[id].displayValue ?? '—', score: audits[id].score ?? null }));
  const field = FIELD.filter(([id]) => data.loadingExperience?.metrics?.[id]?.percentile !== undefined).map(([id, name, fmt]) => {
    const m = data.loadingExperience!.metrics![id];
    return { name, value: fmt(m.percentile!), rating: RATING[m.category ?? ''] ?? m.category ?? '' };
  });
  // Failing audits that would save time, biggest saving first (Lighthouse 10-12 "opportunities" and "insights")
  const savingOf = (a: PsiAudit) => a.details?.overallSavingsMs ?? (a.metricSavings ? (a.metricSavings.LCP ?? 0) + (a.metricSavings.FCP ?? 0) + (a.metricSavings.TBT ?? 0) : 0);
  const opportunities = Object.entries(audits)
    .filter(([id, a]) => !LAB.some(([m]) => m === id) && typeof a.score === 'number' && a.score < 0.9 && (savingOf(a) > 0 || (a.details?.overallSavingsBytes ?? 0) > 0))
    .sort((a, b) => savingOf(b[1]) - savingOf(a[1]) || (b[1].details?.overallSavingsBytes ?? 0) - (a[1].details?.overallSavingsBytes ?? 0))
    .slice(0, 8)
    .map(([, a]) => ({
      title: a.title ?? 'Improvement',
      saving: a.displayValue || (savingOf(a) ? `~${(savingOf(a) / 1000).toFixed(1)} s` : a.details?.overallSavingsBytes ? `~${Math.round(a.details.overallSavingsBytes / 1024)} KB` : ''),
    }));
  return {
    score: Math.round((lr.categories?.performance?.score ?? 0) * 100),
    metrics,
    field,
    fieldOverall: data.loadingExperience?.overall_category ? RATING[data.loadingExperience.overall_category] : undefined,
    opportunities,
    lighthouseVersion: lr.lighthouseVersion,
  };
}

/** Scripts and stylesheets in <head> that stop the page from showing until they have downloaded */
export function renderBlocking(html: string): { scripts: number; stylesheets: number } {
  const head = html.split(/<\/head>/i)[0] ?? '';
  const scripts = tags(head, 'script').filter((s) => s.src && !('async' in s) && !('defer' in s) && s.type !== 'module').length;
  const stylesheets = tags(head, 'link').filter((l) => (l.rel ?? '').toLowerCase().split(/\s+/).includes('stylesheet') && (!l.media || /^(all|screen)/i.test(l.media))).length;
  return { scripts, stylesheets };
}

export const CONNECTIONS = [
  { name: 'Fast broadband', mbps: 50, rttMs: 20 },
  { name: '4G mobile', mbps: 9, rttMs: 85 },
  { name: 'Slow 3G', mbps: 0.4, rttMs: 400 },
];

/**
 * Rough full-load time: the first byte, the bytes at the connection's speed, plus round trips
 * for requests (browsers fetch about 6 files at a time per server).
 */
export function estimateLoadSeconds(bytes: number, requests: number, ttfbMs: number, conn: { mbps: number; rttMs: number }) {
  const transfer = (bytes * 8) / (conn.mbps * 1_000_000);
  const roundTrips = Math.ceil(requests / 6) * conn.rttMs;
  return Math.round((ttfbMs + conn.rttMs * 3 + roundTrips) / 100) / 10 + Math.round(transfer * 10) / 10;
}
