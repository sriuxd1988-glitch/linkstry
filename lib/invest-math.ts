/**
 * Investment and Indian savings-scheme maths (Batch C2). Pure functions, unit-tested against published
 * figures. Amounts are plain numbers; formatting happens in the processors.
 */

export interface YearRow {
  year: number;
  invested: number;
  value: number;
  /** Interest or returns earned in that year */
  earned?: number;
}

/** Monthly rate from an annual rate: "nominal" divides by 12 (most AMC calculators), "effective" compounds */
export function monthlyRate(annualPct: number, mode: 'nominal' | 'effective' = 'nominal'): number {
  const r = annualPct / 100;
  return mode === 'effective' ? (1 + r) ** (1 / 12) - 1 : r / 12;
}

/**
 * SIP: a fixed amount at the start of every month (annuity due), optionally raised by stepUpPct each year.
 * With no step-up this equals M = P × ((1+i)^n − 1) ÷ i × (1+i).
 */
export function sip(monthly: number, annualPct: number, years: number, opts: { stepUpPct?: number; mode?: 'nominal' | 'effective' } = {}) {
  const i = monthlyRate(annualPct, opts.mode);
  const months = Math.round(years * 12);
  let value = 0;
  let invested = 0;
  let instalment = monthly;
  const rows: YearRow[] = [];
  for (let m = 1; m <= months; m++) {
    if (m > 1 && (m - 1) % 12 === 0) instalment *= 1 + (opts.stepUpPct ?? 0) / 100;
    value = (value + instalment) * (1 + i);
    invested += instalment;
    if (m % 12 === 0 || m === months) rows.push({ year: Math.ceil(m / 12), invested, value });
  }
  return { value, invested, gain: value - invested, rows, lastInstalment: instalment };
}

/** Closed-form SIP value (no step-up), used in the solution steps */
export const sipFormula = (monthly: number, i: number, n: number) => (i ? monthly * (((1 + i) ** n - 1) / i) * (1 + i) : monthly * n);

/** One-time investment compounding once a year */
export function lumpsum(amount: number, annualPct: number, years: number) {
  const r = annualPct / 100;
  const rows: YearRow[] = [];
  for (let y = 1; y <= Math.ceil(years); y++) rows.push({ year: y, invested: amount, value: amount * (1 + r) ** Math.min(y, years) });
  const value = amount * (1 + r) ** years;
  return { value, gain: value - amount, rows };
}

/**
 * Systematic withdrawal plan: the corpus earns a monthly return; a withdrawal is taken at the start
 * of each month (raised by increasePct each year). Stops if the money runs out.
 */
export function swp(corpus: number, withdrawal: number, annualPct: number, years: number, increasePct = 0) {
  const i = monthlyRate(annualPct);
  const months = Math.round(years * 12);
  let balance = corpus;
  let amount = withdrawal;
  let withdrawn = 0;
  let earned = 0;
  let lastsMonths: number | null = null;
  const rows: { year: number; withdrawn: number; earned: number; balance: number }[] = [];
  let yWithdrawn = 0;
  let yEarned = 0;
  for (let m = 1; m <= months; m++) {
    if (m > 1 && (m - 1) % 12 === 0) amount *= 1 + increasePct / 100;
    const take = Math.min(amount, balance);
    balance -= take;
    withdrawn += take;
    yWithdrawn += take;
    const interest = balance * i;
    balance += interest;
    earned += interest;
    yEarned += interest;
    if (balance <= 0.005 && lastsMonths === null) lastsMonths = m;
    if (m % 12 === 0 || m === months) {
      rows.push({ year: Math.ceil(m / 12), withdrawn: yWithdrawn, earned: yEarned, balance: Math.max(0, balance) });
      yWithdrawn = 0;
      yEarned = 0;
    }
    if (balance <= 0.005) break;
  }
  return { balance: Math.max(0, balance), withdrawn, earned, rows, lastsMonths };
}

/** Compound annual growth rate */
export function cagr(start: number, end: number, years: number): number {
  if (start <= 0 || end < 0 || years <= 0) return NaN;
  return ((end / start) ** (1 / years) - 1) * 100;
}

export interface CashFlow {
  date: Date;
  amount: number;
}

/**
 * XIRR: the annual rate r that makes Σ amount ÷ (1+r)^(days/365) = 0. Money paid in is negative,
 * money received positive. Newton's method with a bisection fallback.
 */
export function xirr(flows: CashFlow[]): number {
  if (flows.length < 2) return NaN;
  if (!flows.some((f) => f.amount < 0) || !flows.some((f) => f.amount > 0)) return NaN;
  const t0 = Math.min(...flows.map((f) => f.date.getTime()));
  const years = flows.map((f) => (f.date.getTime() - t0) / (365 * 86_400_000));
  const npv = (r: number) => flows.reduce((s, f, k) => s + f.amount / (1 + r) ** years[k], 0);
  const dnpv = (r: number) => flows.reduce((s, f, k) => s - (years[k] * f.amount) / (1 + r) ** (years[k] + 1), 0);
  let r = 0.1;
  for (let k = 0; k < 100; k++) {
    const v = npv(r);
    const d = dnpv(r);
    if (!Number.isFinite(v) || !Number.isFinite(d) || d === 0) break;
    const next = r - v / d;
    if (next <= -0.9999) break;
    if (Math.abs(next - r) < 1e-10) return next * 100;
    r = next;
  }
  // Bisection between -99.99% and +1,000,000%
  let lo = -0.9999;
  let hi = 10000;
  if (npv(lo) * npv(hi) > 0) return NaN;
  for (let k = 0; k < 300; k++) {
    const mid = (lo + hi) / 2;
    if (npv(lo) * npv(mid) <= 0) hi = mid;
    else lo = mid;
  }
  return ((lo + hi) / 2) * 100;
}

export type Compounding = 1 | 2 | 4 | 12;

/** Fixed deposit: cumulative maturity, or the regular payout for monthly/quarterly interest options */
export function fixedDeposit(amount: number, annualPct: number, years: number, compounding: Compounding = 4) {
  const r = annualPct / 100;
  const value = amount * (1 + r / compounding) ** (compounding * years);
  const rows: YearRow[] = [];
  for (let y = 1; y <= Math.ceil(years); y++) rows.push({ year: y, invested: amount, value: amount * (1 + r / compounding) ** (compounding * Math.min(y, years)) });
  return { value, interest: value - amount, effectiveYield: ((1 + r / compounding) ** compounding - 1) * 100, rows };
}

/**
 * Recurring deposit, as Indian banks and India Post calculate it: each monthly instalment compounds
 * quarterly for the time it stays in the account.
 */
export function recurringDeposit(monthly: number, annualPct: number, months: number) {
  const r = annualPct / 100;
  let value = 0;
  for (let k = 0; k < months; k++) value += monthly * (1 + r / 4) ** (4 * ((months - k) / 12));
  return { value, invested: monthly * months, interest: value - monthly * months };
}

/** PPF: yearly deposit by 5 April earns the full year's interest, compounded yearly */
export function ppf(yearly: number, annualPct: number, years = 15) {
  const r = annualPct / 100;
  let balance = 0;
  const rows: YearRow[] = [];
  for (let y = 1; y <= years; y++) {
    const interest = (balance + yearly) * r;
    balance += yearly + interest;
    rows.push({ year: y, invested: yearly * y, value: balance, earned: interest });
  }
  return { value: balance, invested: yearly * years, interest: balance - yearly * years, rows };
}

/** Sukanya Samriddhi: deposits for the first 15 years, interest compounding yearly until maturity at 21 years */
export function ssy(yearly: number, annualPct: number) {
  const r = annualPct / 100;
  let balance = 0;
  const rows: YearRow[] = [];
  for (let y = 1; y <= 21; y++) {
    const deposit = y <= 15 ? yearly : 0;
    const interest = (balance + deposit) * r;
    balance += deposit + interest;
    rows.push({ year: y, invested: yearly * Math.min(y, 15), value: balance, earned: interest });
  }
  return { value: balance, invested: yearly * 15, interest: balance - yearly * 15, rows };
}

/** EPS wage ceiling: the employer's 8.33% pension share is capped at 8.33% of 15,000 = 1,250 a month */
export const EPS_WAGE_CEILING = 15000;

/**
 * EPF: employee 12% of basic + DA; employer 12% minus the pension (EPS) share. Interest is worked out
 * monthly on the running balance and credited once a year. Salary rises once a year.
 */
export function epf(o: { basic: number; age: number; retireAge: number; salaryGrowthPct: number; annualPct: number; currentBalance?: number; employeePct?: number }) {
  const years = Math.max(0, o.retireAge - o.age);
  const i = o.annualPct / 100 / 12;
  let balance = o.currentBalance ?? 0;
  let basic = o.basic;
  let employeeTotal = 0;
  let employerTotal = 0;
  let interestTotal = 0;
  const rows: { year: number; age: number; employee: number; employer: number; interest: number; balance: number }[] = [];
  for (let y = 1; y <= years; y++) {
    const employee = basic * ((o.employeePct ?? 12) / 100);
    const eps = Math.min(basic, EPS_WAGE_CEILING) * 0.0833;
    const employer = basic * 0.12 - eps;
    let yearInterest = 0;
    for (let m = 0; m < 12; m++) {
      balance += employee + employer;
      yearInterest += balance * i;
    }
    balance += yearInterest;
    employeeTotal += employee * 12;
    employerTotal += employer * 12;
    interestTotal += yearInterest;
    rows.push({ year: y, age: o.age + y, employee: employee * 12, employer: employer * 12, interest: yearInterest, balance });
    basic *= 1 + o.salaryGrowthPct / 100;
  }
  return { value: balance, employeeTotal, employerTotal, interestTotal, rows };
}

/** NPS: monthly contributions until retirement; part of the corpus buys an annuity (pension), the rest is a lump sum */
export function nps(o: { monthly: number; age: number; retireAge?: number; annualPct: number; contributionGrowthPct?: number; annuityPct?: number; annuityRatePct?: number }) {
  const years = Math.max(0, (o.retireAge ?? 60) - o.age);
  const s = sip(o.monthly, o.annualPct, years, { stepUpPct: o.contributionGrowthPct ?? 0 });
  const annuityShare = (o.annuityPct ?? 40) / 100;
  const annuityCorpus = s.value * annuityShare;
  return {
    ...s,
    years,
    annuityCorpus,
    lumpSum: s.value - annuityCorpus,
    monthlyPension: (annuityCorpus * ((o.annuityRatePct ?? 6) / 100)) / 12,
  };
}

/** Interest paid out regularly on a fixed amount (SCSS quarterly, POMIS monthly) */
export function regularIncome(amount: number, annualPct: number, years: number, perYear: 4 | 12) {
  // Paid in whole paise/cents
  const payout = Math.round(((amount * annualPct) / 100 / perYear) * 100) / 100;
  return { payout, yearly: payout * perYear, total: payout * perYear * years, payments: perYear * years };
}

/** Yearly compounding schemes with a fixed term (NSC 5 years) - the yearly accrued interest is useful for 80C */
export function compoundYearly(amount: number, annualPct: number, years: number) {
  const r = annualPct / 100;
  const rows: YearRow[] = [];
  let value = amount;
  for (let y = 1; y <= years; y++) {
    const earned = value * r;
    value += earned;
    rows.push({ year: y, invested: amount, value, earned });
  }
  return { value, interest: value - amount, rows };
}

/** KVP doubles your money; the doubling time follows from yearly compounding */
export function kvpMonthsToDouble(annualPct: number): number {
  return Math.round((Math.log(2) / Math.log(1 + annualPct / 100)) * 12);
}

/**
 * Atal Pension Yojana monthly contribution chart (PFRDA): rows are entry ages 18-40,
 * columns the guaranteed monthly pension of 1,000 to 5,000.
 */
export const APY_CHART: Record<number, [number, number, number, number, number]> = {
  18: [42, 84, 126, 168, 210],
  19: [46, 92, 138, 183, 228],
  20: [50, 100, 150, 198, 248],
  21: [54, 108, 162, 215, 269],
  22: [59, 117, 177, 234, 292],
  23: [64, 127, 192, 254, 318],
  24: [70, 139, 208, 277, 346],
  25: [76, 151, 226, 301, 376],
  26: [82, 164, 246, 327, 409],
  27: [90, 178, 268, 356, 446],
  28: [97, 194, 292, 388, 485],
  29: [106, 212, 318, 423, 529],
  30: [116, 231, 347, 462, 577],
  31: [126, 252, 379, 504, 630],
  32: [138, 276, 414, 551, 689],
  33: [151, 302, 453, 602, 752],
  34: [165, 330, 495, 659, 824],
  35: [181, 362, 543, 722, 902],
  36: [198, 396, 594, 792, 990],
  37: [218, 436, 654, 870, 1087],
  38: [240, 480, 720, 957, 1196],
  39: [264, 528, 792, 1054, 1318],
  40: [291, 582, 873, 1164, 1454],
};
/** Corpus returned to the nominee for each pension level */
export const APY_CORPUS = [170000, 340000, 510000, 680000, 850000];

export function apy(entryAge: number, pension: 1000 | 2000 | 3000 | 4000 | 5000) {
  const row = APY_CHART[entryAge];
  if (!row) return null;
  const k = pension / 1000 - 1;
  const years = 60 - entryAge;
  return { monthly: row[k], years, totalPaid: row[k] * 12 * years, corpus: APY_CORPUS[k] };
}

/** Future cost of something that costs `amount` today, and what `amount` will be worth */
export function inflation(amount: number, ratePct: number, years: number) {
  const f = (1 + ratePct / 100) ** years;
  return { futureCost: amount * f, purchasingPower: amount / f, lossPct: (1 - 1 / f) * 100 };
}

/** Growth of a lump sum under two expense ratios (e.g. direct vs regular plan) */
export function expenseRatioImpact(amount: number, grossPct: number, years: number, ratioA: number, ratioB: number, monthly = 0) {
  const grow = (ratio: number) => {
    const net = grossPct - ratio;
    return lumpsum(amount, net, years).value + (monthly ? sip(monthly, net, years).value : 0);
  };
  const a = grow(ratioA);
  const b = grow(ratioB);
  const noFee = grow(0);
  return { a, b, difference: a - b, noFee, invested: amount + monthly * 12 * years };
}

export interface Purchase {
  qty: number;
  price: number;
}

/** Average buying price of shares bought in several lots */
export function stockAverage(lots: Purchase[]) {
  const qty = lots.reduce((s, l) => s + l.qty, 0);
  const cost = lots.reduce((s, l) => s + l.qty * l.price, 0);
  return { qty, cost, average: qty ? cost / qty : 0 };
}

/** Shares to buy at `price` to bring the average down (or up) to `target` */
export function sharesForTarget(qty: number, average: number, price: number, target: number): number | null {
  // (qty·avg + x·price) / (qty + x) = target  ->  x = qty (avg − target) / (target − price)
  if (target === price) return null;
  const x = (qty * (average - target)) / (target - price);
  return x > 0 && Number.isFinite(x) ? x : null;
}
