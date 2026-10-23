/**
 * Calculator inputs in the page address, so "Copy link" shares the exact calculation:
 * /tools/loan-emi-calculator?principal=500000&rate=9&tenure=5&currency=INR
 */

type Value = string | number | boolean | undefined | null;

/** Query string for the given input keys (empty values are left out) */
export function encodeInputs(keys: string[], input: Record<string, unknown>): string {
  const params = new URLSearchParams();
  for (const key of keys) {
    const v = input[key] as Value;
    if (v === undefined || v === null || v === '' || (typeof v === 'number' && !Number.isFinite(v))) continue;
    params.set(key, String(v));
  }
  return params.toString();
}

/**
 * Reads known keys back from a query string. Numbers stay strings for the processor to coerce,
 * except "true"/"false", which become booleans for checkboxes.
 */
export function decodeInputs(search: string, keys: string[], booleanKeys: string[] = []): Record<string, string | boolean> {
  const params = new URLSearchParams(search);
  const out: Record<string, string | boolean> = {};
  for (const key of keys) {
    const v = params.get(key);
    if (v === null) continue;
    // Keep shared links sane: long values are cut, as no calculator needs more
    const value = v.slice(0, 5000);
    out[key] = booleanKeys.includes(key) ? value === 'true' : value;
  }
  return out;
}

const DATE_TOKEN = /^today([+-]\d{1,5})?$/;

/** Date defaults like "today" or "today+100" become a real date (YYYY-MM-DD) in the visitor's time zone */
export function resolveDateToken(value: unknown, now = new Date()): string | null {
  if (typeof value !== 'string') return null;
  const m = value.match(DATE_TOKEN);
  if (!m) return null;
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + Number(m[1] ?? 0));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
