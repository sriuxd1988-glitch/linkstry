/**
 * Time value of money and other finance maths for Batch N2. Pure functions, unit-tested.
 */
import { emi } from './emi';

/** Find x in [lo, hi] where f(x) = 0 by bisection (f must change sign over the range) */
export function solve(f: (x: number) => number, lo: number, hi: number, iterations = 200): number | null {
  let a = lo;
  let b = hi;
  let fa = f(a);
  const fb = f(b);
  if (!Number.isFinite(fa) || !Number.isFinite(fb) || fa * fb > 0) return null;
  for (let k = 0; k < iterations; k++) {
    const m = (a + b) / 2;
    const fm = f(m);
    if (Math.abs(fm) < 1e-10 || b - a < 1e-14) return m;
    if (fa * fm <= 0) b = m;
    else {
      a = m;
      fa = fm;
    }
  }
  return (a + b) / 2;
}

// ---------- Time value of money ----------
// Financial-calculator sign convention: money you receive is positive, money you pay out is negative.
// PV + PMT × (1 + i × due) × ((1 + i)^n − 1) ÷ i × ... : PV(1+i)^n + PMT(1+i·due)((1+i)^n − 1)/i + FV = 0

export interface Tvm {
  n: number;
  /** Rate per period, as a fraction */
  i: number;
  pv: number;
  pmt: number;
  fv: number;
  /** Payments at the start of each period (1) or the end (0) */
  due: 0 | 1;
}

const annuityFactor = (i: number, n: number) => (i === 0 ? n : ((1 + i) ** n - 1) / i);
const balance = (t: Tvm) => t.pv * (1 + t.i) ** t.n + t.pmt * (1 + t.i * t.due) * annuityFactor(t.i, t.n) + t.fv;

/** Solve for one of n, i, pv, pmt or fv given the other four (the unknown one can be left out) */
export function solveTvm(unknown: keyof Omit<Tvm, 'due'>, t: Partial<Tvm> & { due: 0 | 1 }): number | null {
  const x = { n: 0, i: 0, pv: 0, pmt: 0, fv: 0, ...t } as Tvm;
  switch (unknown) {
    case 'fv':
      return -(x.pv * (1 + x.i) ** x.n + x.pmt * (1 + x.i * x.due) * annuityFactor(x.i, x.n));
    case 'pv':
      return -(x.fv + x.pmt * (1 + x.i * x.due) * annuityFactor(x.i, x.n)) / (1 + x.i) ** x.n;
    case 'pmt':
      return -(x.fv + x.pv * (1 + x.i) ** x.n) / ((1 + x.i * x.due) * annuityFactor(x.i, x.n));
    case 'n': {
      if (x.i === 0) return x.pmt ? -(x.pv + x.fv) / x.pmt : null;
      const a = x.pmt * (1 + x.i * x.due);
      const v = (a - x.fv * x.i) / (a + x.pv * x.i);
      return v > 0 ? Math.log(v) / Math.log(1 + x.i) : null;
    }
    case 'i':
      return solve((i) => balance({ ...x, i }), -0.9999, 10);
  }
}

/** Future value of a lump sum plus regular deposits (amounts you invest are positive) */
export const futureValue = (pv: number, pmt: number, i: number, n: number, due: 0 | 1 = 0) => pv * (1 + i) ** n + pmt * (1 + i * due) * annuityFactor(i, n);
/** Present value of a future lump sum plus a stream of payments */
export const presentValue = (fv: number, pmt: number, i: number, n: number, due: 0 | 1 = 0) => fv / (1 + i) ** n + (i === 0 ? pmt * n : pmt * (1 + i * due) * ((1 - (1 + i) ** -n) / i));

// ---------- Loans ----------

/** Months to repay a loan with a given EMI (null if the EMI never covers the interest) */
export function loanMonths(principal: number, annualPct: number, payment: number) {
  const r = annualPct / 1200;
  if (r === 0) return principal / payment;
  if (payment <= principal * r) return null;
  return -Math.log(1 - (principal * r) / payment) / Math.log(1 + r);
}
/** Yearly interest rate (%) implied by a loan, its EMI and the number of months */
export function loanRate(principal: number, payment: number, months: number) {
  if (payment * months < principal) return null;
  if (Math.abs(payment * months - principal) < 1e-9) return 0;
  const r = solve((x) => emi(principal, x, months) - payment, 1e-9, 1000);
  return r;
}
/** Loan you can take for an EMI */
export const loanForEmi = (payment: number, annualPct: number, months: number) => presentValue(0, payment, annualPct / 1200, months);

/** APR: the rate at which the EMIs repay only the money you actually received after fees */
export function apr(o: { principal: number; annualPct: number; months: number; fees: number }) {
  const payment = emi(o.principal, o.annualPct, o.months);
  const rate = loanRate(o.principal - o.fees, payment, o.months);
  const ear = (pct: number) => ((1 + pct / 1200) ** 12 - 1) * 100;
  return { payment, apr: rate, effectiveRate: ear(o.annualPct), effectiveApr: rate === null ? null : ear(rate), totalCost: payment * o.months - o.principal + o.fees };
}

/** Credit card payoff by a fixed payment, with GST (18% in India) on the interest */
export function cardPayoff(o: { balance: number; monthlyPct: number; payment: number; gstPct: number; minPct?: number; minFloor?: number; maxMonths?: number }) {
  let bal = o.balance;
  let interest = 0;
  let gst = 0;
  let months = 0;
  const rows: { month: number; interest: number; gst: number; paid: number; balance: number }[] = [];
  while (bal > 0.005 && months < (o.maxMonths ?? 600)) {
    months++;
    const int = (bal * o.monthlyPct) / 100;
    const tax = (int * o.gstPct) / 100;
    const due = bal + int + tax;
    // Either a fixed payment, or the card's minimum due: a share of the amount due with a floor
    const pay = Math.min(due, o.minPct !== undefined ? Math.max((due * o.minPct) / 100, o.minFloor ?? 0) : o.payment);
    if (pay <= int + tax) return { months: Infinity, interest, gst, rows };
    bal = due - pay;
    interest += int;
    gst += tax;
    rows.push({ month: months, interest: int, gst: tax, paid: pay, balance: bal });
  }
  return { months: bal > 0.005 ? Infinity : months, interest, gst, rows };
}

/** Payment that clears a card in a number of months (interest plus GST compound monthly) */
export const cardPaymentFor = (balance: number, monthlyPct: number, gstPct: number, months: number) => emi(balance, monthlyPct * 12 * (1 + gstPct / 100), months);

export interface DebtLine {
  name: string;
  balance: number;
  ratePct: number;
  payment: number;
}
/** Months and interest to clear one debt with its own payment */
export function debtCost(d: DebtLine) {
  const months = loanMonths(d.balance, d.ratePct, d.payment);
  if (months === null) return null;
  const n = Math.ceil(months - 1e-9);
  // Interest = everything paid minus the balance (the last payment is smaller)
  let bal = d.balance;
  let interest = 0;
  for (let m = 0; m < n && bal > 0.005; m++) {
    const int = (bal * d.ratePct) / 1200;
    interest += int;
    bal = Math.max(0, bal + int - d.payment);
  }
  return { months: n, interest };
}

export function educationLoan(o: { principal: number; annualPct: number; studyYears: number; graceMonths: number; repayYears: number; payInterest: boolean; taxSlabPct: number }) {
  const moratorium = Math.round(o.studyYears * 12 + o.graceMonths);
  // Simple interest during the moratorium (most Indian banks); either paid monthly or added to the loan
  const moratoriumInterest = (o.principal * o.annualPct * moratorium) / 1200;
  const startBalance = o.payInterest ? o.principal : o.principal + moratoriumInterest;
  const months = Math.round(o.repayYears * 12);
  const payment = emi(startBalance, o.annualPct, months);
  // Interest paid in each of the first 8 repayment years (section 80E deduction, no upper limit)
  let bal = startBalance;
  const yearly: number[] = [];
  for (let y = 0; y < Math.ceil(months / 12); y++) {
    let int = 0;
    for (let m = 0; m < 12 && y * 12 + m < months; m++) {
      const im = (bal * o.annualPct) / 1200;
      int += im;
      bal = Math.max(0, bal + im - payment);
    }
    yearly.push(int);
  }
  const repayInterest = yearly.reduce((s, v) => s + v, 0);
  // The 8-year window starts in the year interest is first paid - while studying, if you pay it then
  const repayYearsInWindow = o.payInterest ? Math.max(0, 8 - Math.ceil(moratorium / 12)) : 8;
  const deductible = yearly.slice(0, repayYearsInWindow).reduce((s, v) => s + v, 0) + (o.payInterest ? moratoriumInterest : 0);
  return { moratorium, moratoriumInterest, startBalance, payment, months, repayInterest, repayYearsInWindow, totalInterest: repayInterest + moratoriumInterest, yearly, taxSaved: (deductible * o.taxSlabPct * 1.04) / 100, studyMonthly: o.payInterest ? (o.principal * o.annualPct) / 1200 : 0 };
}

// ---------- Investing ----------

/** Bond price from yield to maturity, and yield from price */
export function bondPrice(o: { face: number; couponPct: number; years: number; freq: number; yieldPct: number }) {
  const n = Math.round(o.years * o.freq);
  const c = (o.face * o.couponPct) / 100 / o.freq;
  const y = o.yieldPct / 100 / o.freq;
  let price = 0;
  let weighted = 0;
  for (let t = 1; t <= n; t++) {
    const cf = c + (t === n ? o.face : 0);
    const pv = cf / (1 + y) ** t;
    price += pv;
    weighted += (t / o.freq) * pv;
  }
  const macaulay = weighted / price;
  return { price, coupon: c, periods: n, macaulay, modified: macaulay / (1 + y), currentYield: ((c * o.freq) / price) * 100 };
}
export const bondYield = (o: { face: number; couponPct: number; years: number; freq: number; price: number }) => {
  const r = solve((y) => bondPrice({ ...o, yieldPct: y }).price - o.price, -50, 200);
  return r;
};

export function averageReturns(returnsPct: number[]) {
  const n = returnsPct.length;
  const arithmetic = returnsPct.reduce((s, r) => s + r, 0) / n;
  const growth = returnsPct.reduce((g, r) => g * (1 + r / 100), 1);
  const geometric = (growth ** (1 / n) - 1) * 100;
  const sd = n > 1 ? Math.sqrt(returnsPct.reduce((s, r) => s + (r - arithmetic) ** 2, 0) / (n - 1)) : 0;
  return { arithmetic, geometric, total: (growth - 1) * 100, sd, best: Math.max(...returnsPct), worst: Math.min(...returnsPct) };
}

/** NPV of cash flows at t = 0, 1, 2, ... */
export const npv = (ratePct: number, flows: number[]) => flows.reduce((s, cf, t) => s + cf / (1 + ratePct / 100) ** t, 0);
export function irr(flows: number[]) {
  if (!flows.some((f) => f < 0) || !flows.some((f) => f > 0)) return null;
  return solve((r) => npv(r, flows), -99.9999, 10000);
}
/** Years until cumulative (optionally discounted) cash flows repay the investment, with linear interpolation */
export function payback(flows: number[], ratePct = 0) {
  let cum = 0;
  for (let t = 0; t < flows.length; t++) {
    const cf = flows[t] / (1 + ratePct / 100) ** t;
    const before = cum;
    cum += cf;
    if (t > 0 && before < 0 && cum >= 0) return t - 1 + -before / cf;
  }
  return null;
}

// ---------- Depreciation ----------

export type DepMethod = 'slm' | 'wdv' | 'ddb' | 'syd';
export function depreciation(o: { cost: number; salvage: number; life: number; method: DepMethod; wdvRatePct?: number; halfFirstYear?: boolean }) {
  const rows: { year: number; opening: number; dep: number; closing: number }[] = [];
  let book = o.cost;
  const life = Math.round(o.life);
  const wdvRate = o.wdvRatePct !== undefined ? o.wdvRatePct / 100 : 1 - (o.salvage / o.cost) ** (1 / life);
  const sydTotal = (life * (life + 1)) / 2;
  for (let y = 1; y <= life; y++) {
    let dep: number;
    if (o.method === 'slm') dep = (o.cost - o.salvage) / life;
    else if (o.method === 'syd') dep = ((o.cost - o.salvage) * (life - y + 1)) / sydTotal;
    else if (o.method === 'ddb') {
      dep = book * (2 / life);
      // Switch to straight line when that gives more, never going below salvage
      dep = Math.max(dep, (book - o.salvage) / (life - y + 1));
    } else dep = book * wdvRate;
    if (y === 1 && o.halfFirstYear) dep /= 2;
    if (o.method !== 'wdv' || o.salvage > 0) dep = Math.min(dep, Math.max(0, book - o.salvage));
    rows.push({ year: y, opening: book, dep, closing: book - dep });
    book -= dep;
  }
  return { rows, wdvRate: wdvRate * 100, total: o.cost - book, bookValue: book };
}

/** Indian Income-tax Act block rates (written-down value) for common assets */
export const IT_ACT_RATES: Record<string, [string, number]> = {
  computers: ['Computers, laptops and software', 40],
  plant: ['Plant and machinery (general)', 15],
  vehicles: ['Cars and vehicles (not for hire)', 15],
  furniture: ['Furniture and fittings', 10],
  building: ['Buildings (residential)', 5],
  'building-commercial': ['Buildings (office, factory)', 10],
  intangibles: ['Patents, copyrights, know-how', 25],
};

// ---------- Property ----------

/** RBI loan-to-value limits for home loans */
export const ltvLimit = (loan: number) => (loan <= 3000000 ? 0.9 : loan <= 7500000 ? 0.8 : 0.75);

/** Most expensive home you can buy: the EMI limit, the down payment and the bank's LTV cap all have to fit */
export function homeAffordability(o: { income: number; existingEmi: number; foirPct: number; annualPct: number; months: number; down: number; costsPct: number }) {
  const maxEmi = Math.max(0, (o.income * o.foirPct) / 100 - o.existingEmi);
  const maxLoan = loanForEmi(maxEmi, o.annualPct, o.months);
  const c = o.costsPct / 100;
  // Loan needed for a price: everything above the down payment, which also covers stamp duty and fees
  const loanFor = (price: number) => price * (1 + c) - o.down;
  let best = { price: o.down / (1 + c), limitedBy: 'down payment' as 'income' | 'down payment' };
  // Try each RBI band: the price is capped by the band's top, the income limit and the band's LTV
  for (const [lo, hi, ltv] of [[0, 3000000, 0.9], [3000000, 7500000, 0.8], [7500000, Infinity, 0.75]] as const) {
    const byIncome = (Math.min(hi, maxLoan) + o.down) / (1 + c);
    const byLtv = c + 1 - ltv > 0 ? o.down / (1 + c - ltv) : Infinity;
    const price = Math.min(byIncome, byLtv);
    if (loanFor(price) > lo - 1e-6 && loanFor(price) >= 0 && price > best.price) best = { price, limitedBy: byIncome <= byLtv && maxLoan <= hi ? 'income' : 'down payment' };
  }
  const loan = Math.max(0, loanFor(best.price));
  return { maxEmi, maxLoan, price: best.price, loan, emi: loan ? emi(loan, o.annualPct, o.months) : 0, costs: best.price * c, limitedBy: best.limitedBy, ltv: best.price ? loan / best.price : 0 };
}

export function rentalProperty(o: { price: number; downPct: number; annualPct: number; years: number; buyCostsPct: number; rent: number; vacancyPct: number; maintenancePct: number; tax: number; insurance: number; managementPct: number; rentRise: number; appreciation: number; hold: number; sellCostsPct: number }) {
  const down = (o.price * o.downPct) / 100;
  const loan = o.price - down;
  const months = Math.round(o.years * 12);
  const payment = loan > 0 ? emi(loan, o.annualPct, months) : 0;
  const cashIn = down + (o.price * o.buyCostsPct) / 100;
  const flows: number[] = [-cashIn];
  let rent = o.rent;
  let value = o.price;
  let bal = loan;
  const rows: { year: number; income: number; expenses: number; emi: number; cashFlow: number; value: number; balance: number }[] = [];
  for (let y = 1; y <= o.hold; y++) {
    const income = rent * 12 * (1 - o.vacancyPct / 100);
    const expenses = (value * o.maintenancePct) / 100 + o.tax + o.insurance + (income * o.managementPct) / 100;
    let paid = 0;
    for (let m = 0; m < 12; m++) {
      if (bal <= 0.005) break;
      const int = (bal * o.annualPct) / 1200;
      const p = Math.min(payment, bal + int);
      bal = bal + int - p;
      paid += p;
    }
    const cashFlow = income - expenses - paid;
    value *= 1 + o.appreciation / 100;
    rows.push({ year: y, income, expenses, emi: paid, cashFlow, value, balance: bal });
    flows.push(cashFlow + (y === o.hold ? value * (1 - o.sellCostsPct / 100) - bal : 0));
    rent *= 1 + o.rentRise / 100;
  }
  const first = rows[0];
  const noi = first ? first.income - first.expenses : 0;
  return { down, loan, payment, cashIn, rows, flows, capRate: (noi / o.price) * 100, cashOnCash: first ? (first.cashFlow / cashIn) * 100 : 0, monthlyCashFlow: first ? first.cashFlow / 12 : 0, irr: irr(flows), saleProceeds: rows.length ? rows[rows.length - 1].value * (1 - o.sellCostsPct / 100) - bal : 0 };
}

// ---------- Income ----------

export const PAY_PERIODS: Record<string, { label: string; perYear: (h: number, d: number) => number }> = {
  hour: { label: 'Hourly', perYear: (h) => h * 52 },
  day: { label: 'Daily', perYear: (_h, d) => d * 52 },
  week: { label: 'Weekly', perYear: () => 52 },
  biweek: { label: 'Every two weeks', perYear: () => 26 },
  semimonth: { label: 'Twice a month', perYear: () => 24 },
  month: { label: 'Monthly', perYear: () => 12 },
  quarter: { label: 'Quarterly', perYear: () => 4 },
  year: { label: 'Yearly', perYear: () => 1 },
};

/** Convert pay between periods; unpaid leave and holidays reduce the "adjusted" figures */
export function convertPay(o: { amount: number; per: string; hoursPerWeek: number; daysPerWeek: number; unpaidDays: number }) {
  const yearly = o.amount * PAY_PERIODS[o.per].perYear(o.hoursPerWeek, o.daysPerWeek);
  const workDays = o.daysPerWeek * 52;
  const adjustedYearly = yearly * Math.max(0, (workDays - o.unpaidDays) / workDays);
  return Object.fromEntries(Object.entries(PAY_PERIODS).map(([k, p]) => [k, { unadjusted: yearly / p.perYear(o.hoursPerWeek, o.daysPerWeek), adjusted: adjustedYearly / p.perYear(o.hoursPerWeek, o.daysPerWeek) }])) as Record<string, { unadjusted: number; adjusted: number }>;
}
