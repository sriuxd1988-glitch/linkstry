/**
 * Money formatting for calculators: the visitor's currency with its own digit grouping
 * (₹11,20,179 in India, $1,120,179 in the US) and short forms like ₹11.2 L or $1.1M.
 */

export const CURRENCIES = {
  INR: { name: 'Indian rupee', symbol: '₹', locale: 'en-IN' },
  USD: { name: 'US dollar', symbol: '$', locale: 'en-US' },
  EUR: { name: 'Euro', symbol: '€', locale: 'en-IE' },
  GBP: { name: 'British pound', symbol: '£', locale: 'en-GB' },
  AUD: { name: 'Australian dollar', symbol: 'A$', locale: 'en-AU' },
  CAD: { name: 'Canadian dollar', symbol: 'C$', locale: 'en-CA' },
  AED: { name: 'UAE dirham', symbol: 'AED', locale: 'en-AE' },
  SGD: { name: 'Singapore dollar', symbol: 'S$', locale: 'en-SG' },
  JPY: { name: 'Japanese yen', symbol: '¥', locale: 'ja-JP' },
} as const;

export type Currency = keyof typeof CURRENCIES;
export const CURRENCY_CODES = Object.keys(CURRENCIES) as [Currency, ...Currency[]];

export const isCurrency = (v: unknown): v is Currency => typeof v === 'string' && v in CURRENCIES;

/** "₹11,20,179.45" - two decimals unless the currency has none (yen) or `decimals` says otherwise */
export function formatMoney(n: number, currency: Currency = 'USD', decimals?: number): string {
  const c = CURRENCIES[currency];
  const digits = decimals ?? (currency === 'JPY' ? 0 : 2);
  const s = new Intl.NumberFormat(c.locale, { style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
  // Some locales put a narrow no-break space between symbol and number; keep plain characters for copying
  return s.replace(/\u00a0|\u202f/g, ' ');
}

/** Grouped number without a symbol, in the currency's style: 1,120,179 or 11,20,179 */
export function formatGrouped(n: number, currency: Currency = 'USD', decimals = 0): string {
  return n.toLocaleString(CURRENCIES[currency].locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/** Short form for charts and tiles: ₹11.2 L, ₹1.5 Cr, $1.12M, €850K */
export function compactMoney(n: number, currency: Currency = 'USD'): string {
  const c = CURRENCIES[currency];
  const sign = n < 0 ? '-' : '';
  const a = Math.abs(n);
  // Up to 3 significant digits, without trailing zeros after the point (1.50 -> 1.5, but 100 stays 100)
  const trim = (x: number) => {
    // Large crore amounts keep their thousands separator: ₹10,164 Cr
    if (x >= 1000) return Math.round(x).toLocaleString(currency === 'INR' ? 'en-IN' : 'en-US');
    const s = x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2);
    return s.includes('.') ? s.replace(/\.?0+$/, '') : s;
  };
  if (currency === 'INR') {
    if (a >= 1e7) return `${sign}${c.symbol}${trim(a / 1e7)} Cr`;
    if (a >= 1e5) return `${sign}${c.symbol}${trim(a / 1e5)} L`;
    if (a >= 1e3) return `${sign}${c.symbol}${trim(a / 1e3)}K`;
    return `${sign}${c.symbol}${trim(a)}`;
  }
  for (const [div, suffix] of [
    [1e12, 'T'],
    [1e9, 'B'],
    [1e6, 'M'],
    [1e3, 'K'],
  ] as const) {
    if (a >= div) return `${sign}${c.symbol}${trim(a / div)}${suffix}`;
  }
  return `${sign}${c.symbol}${trim(a)}`;
}

/** Best guess of the visitor's currency from their time zone and language */
export function guessCurrency(timeZone?: string, language?: string): Currency {
  const tz = timeZone ?? '';
  const lang = (language ?? '').toLowerCase();
  if (tz === 'Asia/Kolkata' || tz === 'Asia/Calcutta' || lang.endsWith('-in')) return 'INR';
  if (tz === 'Europe/London' || lang === 'en-gb') return 'GBP';
  if (tz.startsWith('Australia/') || lang === 'en-au') return 'AUD';
  if (tz === 'Asia/Dubai' || lang.endsWith('-ae')) return 'AED';
  if (tz === 'Asia/Singapore' || lang.endsWith('-sg')) return 'SGD';
  if (tz === 'Asia/Tokyo' || lang.startsWith('ja')) return 'JPY';
  if (tz.startsWith('America/Toronto') || tz.startsWith('America/Vancouver') || lang === 'en-ca' || lang === 'fr-ca') return 'CAD';
  if (tz.startsWith('Europe/')) return 'EUR';
  return 'USD';
}
