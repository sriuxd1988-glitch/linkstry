/**
 * Loans, retirement and personal-finance maths (Batch C3). Pure functions, unit-tested.
 */
import { emi } from './emi';

export { emi };

/** Months to repay a balance with a fixed payment (Infinity if the payment never covers the interest) */
export function monthsToRepay(balance: number, annualPct: number, payment: number): number {
  const r = annualPct / 1200;
  if (!r) return Math.ceil(balance / payment);
  if (payment <= balance * r) return Infinity;
  // Tiny float errors must not add a whole extra month
  return Math.ceil(-Math.log(1 - (balance * r) / payment) / Math.log(1 + r) - 1e-9);
}

/** Balance left after k payments */
export function balanceAfter(principal: number, annualPct: number, payment: number, k: number): number {
  const r = annualPct / 1200;
  if (!r) return Math.max(0, principal - payment * k);
  return Math.max(0, principal * (1 + r) ** k - payment * (((1 + r) ** k - 1) / r));
}

/** Total interest paid on an amortising loan */
export function totalInterest(principal: number, annualPct: number, months: number): number {
  return emi(principal, annualPct, months) * months - principal;
}

/** Flat-rate loan: interest on the full amount for the whole term; and the reducing rate with the same EMI */
export function flatToReducing(principal: number, flatPct: number, months: number) {
  const totalInterestFlat = (principal * flatPct * months) / 1200;
  const payment = (principal + totalInterestFlat) / months;
  // Bisection on the reducing rate whose EMI equals the flat-rate EMI
  let lo = 0;
  let hi = 200;
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2;
    if (emi(principal, mid, months) > payment) hi = mid;
    else lo = mid;
  }
  return { payment, totalInterest: totalInterestFlat, reducingRate: (lo + hi) / 2 };
}

/** Prepayment: one lump sum after `afterMonth` payments, then either the term or the EMI shrinks */
export function prepayment(o: { principal: number; annualPct: number; months: number; amount: number; afterMonth: number; reduce: 'tenure' | 'emi' }) {
  const payment = emi(o.principal, o.annualPct, o.months);
  const baseInterest = payment * o.months - o.principal;
  const paidSoFar = payment * o.afterMonth;
  const balance = balanceAfter(o.principal, o.annualPct, payment, o.afterMonth);
  const after = Math.max(0, balance - o.amount);
  const left = o.months - o.afterMonth;
  if (o.reduce === 'tenure') {
    const m = after > 0 ? monthsToRepay(after, o.annualPct, payment) : 0;
    const lastPayments = m ? payment * (m - 1) + balanceAfter(after, o.annualPct, payment, m - 1) * (1 + o.annualPct / 1200) : 0;
    const interest = paidSoFar + o.amount + lastPayments - o.principal;
    return { payment, newPayment: payment, newMonths: o.afterMonth + m, interest, saved: baseInterest - interest, balanceBefore: balance, monthsSaved: left - m };
  }
  const newPayment = after > 0 ? emi(after, o.annualPct, left) : 0;
  const interest = paidSoFar + o.amount + newPayment * left - o.principal;
  return { payment, newPayment, newMonths: o.months, interest, saved: baseInterest - interest, balanceBefore: balance, monthsSaved: 0 };
}

/** Balance transfer: interest left at the old rate vs the new rate (same remaining term), minus fees */
export function balanceTransfer(o: { outstanding: number; oldPct: number; newPct: number; months: number; fees: number }) {
  const oldEmi = emi(o.outstanding, o.oldPct, o.months);
  const newEmi = emi(o.outstanding, o.newPct, o.months);
  const oldInterest = oldEmi * o.months - o.outstanding;
  const newInterest = newEmi * o.months - o.outstanding;
  return { oldEmi, newEmi, oldInterest, newInterest, netSaving: oldInterest - newInterest - o.fees, breakEvenMonths: oldEmi > newEmi ? Math.ceil(o.fees / (oldEmi - newEmi)) : Infinity };
}

/** Loan eligibility: the EMI a lender allows (FOIR share of income minus existing EMIs) and the loan it repays */
export function loanEligibility(o: { income: number; existingEmi: number; foirPct: number; annualPct: number; months: number }) {
  const maxEmi = Math.max(0, (o.income * o.foirPct) / 100 - o.existingEmi);
  const r = o.annualPct / 1200;
  const loan = r ? (maxEmi * ((1 + r) ** o.months - 1)) / (r * (1 + r) ** o.months) : maxEmi * o.months;
  return { maxEmi, loan };
}

/** Present value of a payment that grows each year (real-terms annuity), paid monthly */
export function corpusForExpenses(monthlyExpenseAtStart: number, years: number, returnPct: number, inflationPct: number): number {
  // Monthly real rate from yearly return and inflation
  const real = (1 + returnPct / 100) / (1 + inflationPct / 100) - 1;
  const i = (1 + real) ** (1 / 12) - 1;
  const n = Math.round(years * 12);
  // Withdrawals at the start of each month
  return i ? monthlyExpenseAtStart * ((1 - (1 + i) ** -n) / i) * (1 + i) : monthlyExpenseAtStart * n;
}

/** Monthly SIP needed (start of month, monthly compounding at rate ÷ 12) to reach a target */
export function sipForTarget(target: number, annualPct: number, years: number): number {
  const i = annualPct / 1200;
  const n = Math.round(years * 12);
  if (n <= 0) return target;
  return i ? target / ((((1 + i) ** n - 1) / i) * (1 + i)) : target / n;
}

/** Retirement corpus needed and the monthly SIP to build it */
export function retirementPlan(o: { age: number; retireAge: number; lifeExpectancy: number; monthlyExpenses: number; inflationPct: number; preReturnPct: number; postReturnPct: number; savings: number }) {
  const yearsToRetire = Math.max(0, o.retireAge - o.age);
  const yearsInRetirement = Math.max(0, o.lifeExpectancy - o.retireAge);
  const expenseAtRetirement = o.monthlyExpenses * (1 + o.inflationPct / 100) ** yearsToRetire;
  const corpus = corpusForExpenses(expenseAtRetirement, yearsInRetirement, o.postReturnPct, o.inflationPct);
  const savingsFuture = o.savings * (1 + o.preReturnPct / 100) ** yearsToRetire;
  const gap = Math.max(0, corpus - savingsFuture);
  return { yearsToRetire, yearsInRetirement, expenseAtRetirement, corpus, savingsFuture, gap, monthlySip: sipForTarget(gap, o.preReturnPct, yearsToRetire) };
}

/** Level monthly payout from a lump sum over n years (annuity certain), and the reverse */
export function annuityPayout(principal: number, annualPct: number, years: number): number {
  return emi(principal, annualPct, Math.round(years * 12));
}
export function annuityCost(monthly: number, annualPct: number, years: number): number {
  const r = annualPct / 1200;
  const n = Math.round(years * 12);
  return r ? (monthly * (1 - (1 + r) ** -n)) / r : monthly * n;
}

/** Monthly income from a corpus that rises with inflation and lasts `years` */
export function inflationLinkedIncome(corpus: number, years: number, returnPct: number, inflationPct: number): number {
  return corpus / corpusForExpenses(1, years, returnPct, inflationPct);
}

/** Withdraw a % of the corpus in year 1, raise it with inflation, and see how long it lasts (yearly steps) */
export function withdrawalPlan(corpus: number, ratePct: number, returnPct: number, inflationPct: number, maxYears = 60) {
  let balance = corpus;
  let w = (corpus * ratePct) / 100;
  const rows: { year: number; withdrawal: number; balance: number }[] = [];
  let lasts: number | null = null;
  for (let y = 1; y <= maxYears; y++) {
    const take = Math.min(w, balance);
    balance = (balance - take) * (1 + returnPct / 100);
    rows.push({ year: y, withdrawal: take, balance });
    if (balance <= 0.5 && lasts === null) {
      lasts = y;
      break;
    }
    w *= 1 + inflationPct / 100;
  }
  return { firstYear: (corpus * ratePct) / 100, rows, lastsYears: lasts };
}

/** Years until a growing portfolio reaches a target (monthly saving, yearly compounding approximated monthly) */
export function yearsToTarget(current: number, monthly: number, annualPct: number, target: number, maxYears = 80): number | null {
  const i = annualPct / 1200;
  let v = current;
  for (let m = 1; m <= maxYears * 12; m++) {
    v = (v + monthly) * (1 + i);
    if (v >= target) return m / 12;
  }
  return current >= target ? 0 : null;
}

export interface Debt {
  name: string;
  balance: number;
  ratePct: number;
  minPayment: number;
}

/**
 * Pays off several debts with a fixed monthly budget: minimums on all, the extra on one debt -
 * highest rate first (avalanche) or smallest balance first (snowball). Freed-up payments roll over.
 */
export function debtPayoff(debts: Debt[], monthlyBudget: number, method: 'avalanche' | 'snowball') {
  const list = debts.map((d) => ({ ...d }));
  const minTotal = list.reduce((s, d) => s + d.minPayment, 0);
  if (monthlyBudget < minTotal) return null;
  let month = 0;
  let interest = 0;
  const paidOff: { name: string; month: number }[] = [];
  while (list.some((d) => d.balance > 0.005) && month < 1200) {
    month++;
    for (const d of list) if (d.balance > 0) {
      const int = (d.balance * d.ratePct) / 1200;
      d.balance += int;
      interest += int;
    }
    let budget = monthlyBudget;
    for (const d of list) if (d.balance > 0) {
      const pay = Math.min(d.minPayment, d.balance);
      d.balance -= pay;
      budget -= pay;
    }
    const order = list.filter((d) => d.balance > 0).sort((a, b) => (method === 'avalanche' ? b.ratePct - a.ratePct : a.balance - b.balance));
    for (const d of order) {
      if (budget <= 0) break;
      const pay = Math.min(budget, d.balance);
      d.balance -= pay;
      budget -= pay;
    }
    for (const d of list) if (d.balance <= 0.005 && !paidOff.some((p) => p.name === d.name)) {
      d.balance = 0;
      paidOff.push({ name: d.name, month });
    }
  }
  return { months: month, interest, paidOff, finished: !list.some((d) => d.balance > 0.005) };
}

/** Human life value: present value of the income your family would lose, plus debts, minus existing cover and savings */
export function lifeCover(o: { annualIncome: number; personalExpensePct: number; age: number; retireAge: number; incomeGrowthPct: number; discountPct: number; liabilities: number; goals: number; existingCover: number; savings: number }) {
  const years = Math.max(0, o.retireAge - o.age);
  const g = o.incomeGrowthPct / 100;
  const d = o.discountPct / 100;
  let pv = 0;
  for (let y = 1; y <= years; y++) pv += (o.annualIncome * (1 - o.personalExpensePct / 100) * (1 + g) ** (y - 1)) / (1 + d) ** y;
  const need = pv + o.liabilities + o.goals;
  return { incomeValue: pv, need, recommended: Math.max(0, need - o.existingCover - o.savings), years };
}

/** ULIP: premiums invested after allocation and yearly charges; fund value at maturity and the net yearly return */
export function ulip(o: { premium: number; payYears: number; termYears: number; returnPct: number; allocationChargePct: number; fmcPct: number; otherChargesPct: number }) {
  let fund = 0;
  let charges = 0;
  const rows: { year: number; paid: number; charges: number; fund: number }[] = [];
  for (let y = 1; y <= o.termYears; y++) {
    const paying = y <= o.payYears;
    const premium = paying ? o.premium : 0;
    // Premium allocation charge in the first year; policy admin/mortality charges as a % of premium each paying year
    const allocation = y === 1 ? (premium * o.allocationChargePct) / 100 : 0;
    const other = paying ? (premium * o.otherChargesPct) / 100 : 0;
    fund += premium - allocation - other;
    const growth = fund * (o.returnPct / 100);
    const fmc = (fund + growth) * (o.fmcPct / 100);
    fund = fund + growth - fmc;
    charges += allocation + other + fmc;
    rows.push({ year: y, paid: o.premium * Math.min(y, o.payYears), charges, fund });
  }
  // Net yearly return: the rate at which the premiums would grow to the same fund value
  const paid = o.premium * o.payYears;
  let lo = -0.99;
  let hi = 1;
  const fv = (r: number) => {
    let v = 0;
    for (let y = 1; y <= o.termYears; y++) v = (v + (y <= o.payYears ? o.premium : 0)) * (1 + r);
    return v;
  };
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2;
    if (fv(mid) > fund) hi = mid;
    else lo = mid;
  }
  return { fund, paid, charges, netReturn: ((lo + hi) / 2) * 100, rows };
}

export interface AmortRow {
  month: number;
  interest: number;
  principal: number;
  extra: number;
  balance: number;
}

/**
 * Month-by-month schedule for a fixed EMI, with optional prepayments that shorten the loan:
 * an extra amount every month, an extra amount every 12th payment, and a one-time amount with a given payment.
 */
export function amortize(o: { principal: number; annualPct: number; months: number; extraMonthly?: number; extraYearly?: number; oneTime?: number; oneTimeMonth?: number }) {
  const payment = emi(o.principal, o.annualPct, o.months);
  const r = o.annualPct / 1200;
  const rows: AmortRow[] = [];
  let balance = o.principal;
  for (let m = 1; m <= o.months && balance > 0.005; m++) {
    const interest = balance * r;
    const principal = Math.min(balance, payment - interest);
    balance -= principal;
    let extra = (o.extraMonthly ?? 0) + (m % 12 === 0 ? o.extraYearly ?? 0 : 0) + (m === (o.oneTimeMonth ?? 0) ? o.oneTime ?? 0 : 0);
    extra = Math.min(extra, balance);
    balance -= extra;
    rows.push({ month: m, interest, principal, extra, balance: Math.max(0, balance) });
  }
  return { payment, rows, months: rows.length, totalInterest: rows.reduce((s, x) => s + x.interest, 0), totalExtra: rows.reduce((s, x) => s + x.extra, 0) };
}
