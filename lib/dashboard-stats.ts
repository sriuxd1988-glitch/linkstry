/**
 * Numbers for the admin dashboard. The helpers here are pure; dashboard-stats-server.ts runs the queries.
 */

const DAY = 86_400_000;

/** The last `days` UTC days ending today, as YYYY-MM-DD */
export function lastDays(days: number, today = new Date()): string[] {
  const end = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return Array.from({ length: days }, (_, i) => new Date(end - (days - 1 - i) * DAY).toISOString().slice(0, 10));
}

/** Per-day counts lined up with `days` (missing days are 0) */
export function fillDays(days: string[], rows: { day: string; count: number }[]): number[] {
  const byDay = new Map(rows.map((r) => [r.day, r.count]));
  return days.map((d) => byDay.get(d) ?? 0);
}

/** "12 Oct" axis labels; only every few are shown when there are many */
export const dayLabel = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** Change from the previous period as a whole percentage, or null when there is nothing to compare with */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / previous) * 100);
}
