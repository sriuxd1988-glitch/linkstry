/**
 * Probability distributions for the statistics calculators (Batch N3). Pure functions, unit-tested
 * against standard table values. Accuracy is about 1e-12 or better across the ranges used.
 */

// ---------- Special functions ----------

/** ln Γ(x) by the Lanczos approximation (g = 7, n = 9) */
export function lnGamma(x: number): number {
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lnGamma(1 - x);
  x -= 1;
  let a = c[0];
  const t = x + 7.5;
  for (let i = 1; i < 9; i++) a += c[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}

/** Continued fraction for the incomplete beta function (modified Lentz) */
function betacf(a: number, b: number, x: number): number {
  const tiny = 1e-300;
  let c = 1;
  let d = 1 - ((a + b) * x) / (a + 1);
  if (Math.abs(d) < tiny) d = tiny;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= 500; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((a + m2 - 1) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < tiny) d = tiny;
    c = 1 + aa / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (a + b + m) * x) / ((a + m2) * (a + m2 + 1));
    d = 1 + aa * d;
    if (Math.abs(d) < tiny) d = tiny;
    c = 1 + aa / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-15) break;
  }
  return h;
}

/** Regularized incomplete beta I_x(a, b) */
export function betaInc(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const front = Math.exp(lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? (front * betacf(a, b, x)) / a : 1 - (front * betacf(b, a, 1 - x)) / b;
}

/** Regularized lower incomplete gamma P(a, x) */
export function gammaP(a: number, x: number): number {
  if (x <= 0) return 0;
  if (x < a + 1) {
    // Series
    let sum = 1 / a;
    let term = sum;
    for (let n = 1; n < 1000; n++) {
      term *= x / (a + n);
      sum += term;
      if (Math.abs(term) < Math.abs(sum) * 1e-16) break;
    }
    return sum * Math.exp(-x + a * Math.log(x) - lnGamma(a));
  }
  // Continued fraction for Q, then P = 1 − Q
  const tiny = 1e-300;
  let b = x + 1 - a;
  let c = 1 / tiny;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 1000; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < tiny) d = tiny;
    c = b + an / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-16) break;
  }
  return 1 - Math.exp(-x + a * Math.log(x) - lnGamma(a)) * h;
}

// ---------- Distributions ----------

/** erfc(x) to double precision: a power series near 0, the incomplete gamma function elsewhere */
function erfc(x: number): number {
  const z = Math.abs(x);
  let r: number;
  if (z < 0.5) {
    // erf series
    let sum = z;
    let term = z;
    for (let n = 1; n < 60; n++) {
      term *= (-z * z) / n;
      const add = term / (2 * n + 1);
      sum += add;
      if (Math.abs(add) < 1e-17) break;
    }
    r = 1 - (2 / Math.sqrt(Math.PI)) * sum;
  } else {
    // erfc = Q(1/2, z²)
    r = 1 - gammaP(0.5, z * z);
  }
  return x >= 0 ? r : 2 - r;
}

/** Standard normal cumulative distribution Φ(z) */
export const normalCdf = (z: number) => 0.5 * erfc(-z / Math.SQRT2);
export const normalPdf = (z: number) => Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);

/** Inverse standard normal (Acklam's algorithm plus one Newton step) */
export function normalInv(p: number): number {
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const pl = 0.02425;
  let x: number;
  if (p < pl) {
    const q = Math.sqrt(-2 * Math.log(p));
    x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  } else if (p <= 1 - pl) {
    const q = p - 0.5;
    const r = q * q;
    x = ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  } else {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  // One step of Newton's method brings it to full double precision
  const e = normalCdf(x) - p;
  return x - e / normalPdf(x);
}

/** Student's t cumulative distribution P(T ≤ t) */
export function tCdf(t: number, df: number): number {
  const x = df / (df + t * t);
  const tail = 0.5 * betaInc(x, df / 2, 0.5);
  return t >= 0 ? 1 - tail : tail;
}
/** Inverse t (by bisection on the CDF) */
export function tInv(p: number, df: number): number {
  let lo = -1e3;
  let hi = 1e3;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (tCdf(mid, df) < p) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
/** Chi-square cumulative distribution */
export const chiSquareCdf = (x: number, df: number) => gammaP(df / 2, x / 2);
/** F distribution cumulative */
export const fCdf = (x: number, d1: number, d2: number) => (x <= 0 ? 0 : betaInc((d1 * x) / (d1 * x + d2), d1 / 2, d2 / 2));

export type Tails = 'two' | 'left' | 'right';
/** p-value from a cumulative probability; two-tailed tests double the smaller tail */
export function pValue(cdf: number, tails: Tails) {
  if (tails === 'left') return cdf;
  if (tails === 'right') return 1 - cdf;
  return Math.min(1, 2 * Math.min(cdf, 1 - cdf));
}

// ---------- Descriptive statistics ----------

export function describe(xs: number[]) {
  const n = xs.length;
  const sum = xs.reduce((s, x) => s + x, 0);
  const mean = sum / n;
  const ss = xs.reduce((s, x) => s + (x - mean) ** 2, 0);
  const popVar = ss / n;
  const sampleVar = n > 1 ? ss / (n - 1) : NaN;
  return { n, sum, mean, ss, popVar, sampleVar, popSd: Math.sqrt(popVar), sampleSd: Math.sqrt(sampleVar), se: Math.sqrt(sampleVar / n), cv: (Math.sqrt(sampleVar) / mean) * 100 };
}

/** Binomial probability of exactly k successes in n trials */
export function binomialPmf(k: number, n: number, p: number) {
  if (k < 0 || k > n) return 0;
  const lnC = lnGamma(n + 1) - lnGamma(k + 1) - lnGamma(n - k + 1);
  if (p === 0) return k === 0 ? 1 : 0;
  if (p === 1) return k === n ? 1 : 0;
  return Math.exp(lnC + k * Math.log(p) + (n - k) * Math.log(1 - p));
}

/** Sample size for estimating a proportion, with finite population correction */
export function sampleSize(o: { confidence: number; marginPct: number; proportionPct: number; population?: number }) {
  const z = normalInv(1 - (1 - o.confidence / 100) / 2);
  const p = o.proportionPct / 100;
  const e = o.marginPct / 100;
  const n0 = (z * z * p * (1 - p)) / (e * e);
  const n = o.population ? n0 / (1 + (n0 - 1) / o.population) : n0;
  return { z, n0, n: Math.ceil(n - 1e-9) };
}
/** Margin of error for a sample size */
export function marginOfError(o: { confidence: number; n: number; proportionPct: number; population?: number }) {
  const z = normalInv(1 - (1 - o.confidence / 100) / 2);
  const p = o.proportionPct / 100;
  const fpc = o.population && o.population > 1 ? Math.sqrt((o.population - o.n) / (o.population - 1)) : 1;
  return { z, margin: z * Math.sqrt((p * (1 - p)) / o.n) * fpc * 100 };
}
