import { z } from 'zod';
import { defineProcessor, ProcessorMap, ToolError, table, optionalText, bool } from '../define';
import { CURRENCY_CODES, formatMoney, type Currency } from '@/lib/money';
import { emi } from '@/lib/emi';
import {
  IT_ACT_RATES,
  PAY_PERIODS,
  apr,
  averageReturns,
  bondPrice,
  bondYield,
  cardPaymentFor,
  cardPayoff,
  convertPay,
  debtCost,
  depreciation,
  educationLoan,
  futureValue,
  homeAffordability,
  irr,
  loanForEmi,
  loanMonths,
  loanRate,
  ltvLimit,
  npv,
  payback,
  presentValue,
  rentalProperty,
  solve,
  solveTvm,
  type DepMethod,
} from '@/lib/tvm-math';

/**
 * Finance calculators from the calculator.net comparison (Batch N2): time value of money, loan solvers,
 * affordability, credit cards, bonds, depreciation and cash-flow analysis. Browser-side.
 */

const n = (min: number, max: number, label: string) =>
  z.preprocess(
    (v) => (v === '' || v == null ? undefined : Number(v)),
    z.number({ required_error: `Enter ${label}`, invalid_type_error: `Enter ${label}` }).finite(`Enter ${label}`).min(min, `${label[0].toUpperCase()}${label.slice(1)} must be at least ${min.toLocaleString('en-IN')}`).max(max, `${label[0].toUpperCase()}${label.slice(1)} can be at most ${max.toLocaleString('en-IN')}`)
  );
const opt = (min = -1e13, max = 1e13) => z.preprocess((v) => (v === '' || v == null ? undefined : Number(v)), z.number().finite().min(min).max(max).optional());
const currencyField = z.enum(CURRENCY_CODES).optional().default('INR');
const pct = (v: number, d = 2) => `${Number(v.toFixed(d)).toLocaleString('en-US')}%`;
const f = (v: number, d = 2) => Number(v.toFixed(d)).toLocaleString('en-IN', { maximumFractionDigits: d });
const mo = (c: Currency, d = 2) => (v: number) => formatMoney(v, c, d);
const signed = (m: (v: number) => string) => (v: number) => (v < 0 ? `−${m(-v)}` : m(v));
const months = (m: number) => {
  const t = Math.ceil(m - 1e-9);
  const y = Math.floor(t / 12);
  const r = t % 12;
  return [y && `${y} year${y === 1 ? '' : 's'}`, r && `${r} month${r === 1 ? '' : 's'}`].filter(Boolean).join(' ') || '0 months';
};
const lines = (text: string) =>
  text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
const numbers = (text: string, label: string) => {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  const vals = parts.map((p) => Number(p.replace(/[%₹$€£]/g, '')));
  const bad = vals.findIndex((v) => !Number.isFinite(v));
  if (bad >= 0) throw new ToolError(`"${parts[bad]}" is not a number`, 'INVALID_INPUT');
  if (!vals.length) throw new ToolError(`Enter ${label}`, 'MISSING_INPUT');
  return vals;
};

export const processors: ProcessorMap = {
  // ---------- Time value of money ----------
  'finance-calculator': defineProcessor(
    z.object({ solve: z.enum(['fv', 'pmt', 'pv', 'n', 'i']).optional().default('pmt'), n: opt(0, 10000), rate: opt(-99, 1000), pv: opt(), pmt: opt(), fv: opt(), perYear: z.enum(['1', '2', '4', '12']).optional().default('12'), due: z.enum(['end', 'begin']).optional().default('end'), currency: currencyField }),
    (o) => {
      const m = signed(mo(o.currency as Currency));
      const per = Number(o.perYear);
      const due = o.due === 'begin' ? 1 : 0;
      const need: Record<string, string> = { n: 'the number of periods', rate: 'the interest rate', pv: 'the present value', pmt: 'the payment', fv: 'the future value' };
      const unknown = o.solve === 'i' ? 'rate' : o.solve;
      for (const k of ['n', 'rate', 'pv', 'pmt', 'fv'] as const) if (k !== unknown && o[k] === undefined) throw new ToolError(`Enter ${need[k]} (use 0 if there is none)`, 'MISSING_INPUT');
      const i = (o.rate ?? 0) / 100 / per;
      const vals = { n: o.n ?? 0, i, pv: o.pv ?? 0, pmt: o.pmt ?? 0, fv: o.fv ?? 0, due } as const;
      const x = solveTvm(o.solve, vals);
      if (x === null || !Number.isFinite(x)) throw new ToolError('No answer fits these numbers - check the signs: money you receive is positive, money you pay is negative', 'NO_SOLUTION');
      const label: Record<string, string> = { fv: 'Future value (FV)', pmt: 'Payment each period (PMT)', pv: 'Present value (PV)', n: 'Number of periods (N)', i: 'Interest rate (I/Y)' };
      const shown = o.solve === 'i' ? pct(x * 100 * per, 4) : o.solve === 'n' ? `${f(x, 2)} periods (${f(x / per, 2)} years)` : m(x);
      const full = { ...vals, [o.solve]: x };
      return {
        result: `${label[o.solve]} = ${shown}`,
        stats: { [label[o.solve]]: shown, 'Rate per period': pct(full.i * 100, 4), Periods: f(full.n, 2), 'Total payments': m(full.pmt * full.n), 'Payments at': due ? 'Start of each period' : 'End of each period' },
        steps: ['PV × (1 + i)ⁿ + PMT × (1 + i × due) × ((1 + i)ⁿ − 1) ÷ i + FV = 0', `i = ${o.solve === 'i' ? pct(full.i * 100, 4) : `${o.rate}% ÷ ${per}`}, n = ${f(full.n, 4)}`, o.solve === 'i' ? 'The rate is found by trying values until the equation balances' : `Solving for ${o.solve.toUpperCase()}: ${shown}`],
        note: 'Signs follow financial-calculator rules: money you receive (a loan, a withdrawal) is positive; money you pay out (a deposit, an EMI) is negative.',
      };
    }
  ),

  'present-value-calculator': defineProcessor(
    z.object({ fv: opt(0), pmt: opt(0), rate: n(-50, 100, 'the discount rate'), years: n(0, 200, 'the number of years'), perYear: z.enum(['1', '2', '4', '12']).optional().default('1'), due: z.enum(['end', 'begin']).optional().default('end'), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      if (!o.fv && !o.pmt) throw new ToolError('Enter a future amount, a regular payment, or both', 'MISSING_INPUT');
      const per = Number(o.perYear);
      const i = o.rate / 100 / per;
      const nper = Math.round(o.years * per);
      const pvLump = (o.fv ?? 0) / (1 + i) ** nper;
      const pvStream = presentValue(0, o.pmt ?? 0, i, nper, o.due === 'begin' ? 1 : 0);
      const pv = pvLump + pvStream;
      const nominal = (o.fv ?? 0) + (o.pmt ?? 0) * nper;
      return {
        result: `Present value ${m(pv)}`,
        stats: { 'Present value': m(pv), ...(o.fv ? { 'Of the future amount': m(pvLump) } : {}), ...(o.pmt ? { 'Of the payments': m(pvStream) } : {}), 'Total received (not discounted)': m(nominal), 'Discount': m(nominal - pv) },
        steps: [...(o.fv ? [`PV of ${m(o.fv)} = ${m(o.fv)} ÷ (1 + ${f(i * 100, 4)}%)^${nper} = ${m(pvLump)}`] : []), ...(o.pmt ? [`PV of ${nper} payments of ${m(o.pmt)} = PMT × (1 − (1 + i)⁻ⁿ) ÷ i${o.due === 'begin' ? ' × (1 + i)' : ''} = ${m(pvStream)}`] : []), `Total = ${m(pv)}`],
        chart: { type: 'donut', items: [{ label: 'Present value', value: pv }, { label: 'Discount (time value)', value: Math.max(0, nominal - pv) }], format: 'money' },
      };
    }
  ),

  'future-value-calculator': defineProcessor(
    z.object({ pv: opt(0), pmt: opt(0), rate: n(-50, 100, 'the interest rate'), years: n(0, 200, 'the number of years'), perYear: z.enum(['1', '2', '4', '12']).optional().default('12'), due: z.enum(['end', 'begin']).optional().default('end'), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency, 0);
      if (!o.pv && !o.pmt) throw new ToolError('Enter a starting amount, a regular deposit, or both', 'MISSING_INPUT');
      const per = Number(o.perYear);
      const i = o.rate / 100 / per;
      const nper = Math.round(o.years * per);
      const due = o.due === 'begin' ? 1 : 0;
      const fv = futureValue(o.pv ?? 0, o.pmt ?? 0, i, nper, due);
      const invested = (o.pv ?? 0) + (o.pmt ?? 0) * nper;
      const rows = Array.from({ length: Math.ceil(o.years) }, (_, k) => {
        const p = Math.min((k + 1) * per, nper);
        return { year: k + 1, value: futureValue(o.pv ?? 0, o.pmt ?? 0, i, p, due), invested: (o.pv ?? 0) + (o.pmt ?? 0) * p };
      });
      return {
        result: `Future value ${m(fv)}`,
        stats: { 'Future value': m(fv), 'Total invested': m(invested), 'Interest earned': m(fv - invested) },
        steps: [`FV = PV × (1 + i)ⁿ + PMT × ((1 + i)ⁿ − 1) ÷ i${due ? ' × (1 + i)' : ''}`, `i = ${o.rate}% ÷ ${per}, n = ${nper}`, `= ${m(fv)}`],
        table: table(['Year', 'Invested', 'Value'], rows.map((r) => [r.year, m(r.invested), m(r.value)])),
        chart: { type: 'bar', labels: rows.map((r) => String(r.year)), series: [{ name: 'Invested', values: rows.map((r) => r.invested) }, { name: 'Growth', values: rows.map((r) => r.value - r.invested) }], stacked: true, format: 'money', xTitle: 'Years' },
      };
    }
  ),

  'investment-calculator': defineProcessor(
    z.object({ solve: z.enum(['end', 'contribution', 'rate', 'start', 'years']).optional().default('end'), start: opt(0), contribution: opt(0), frequency: z.enum(['12', '1']).optional().default('12'), rate: opt(-50, 100), years: opt(0, 100), end: opt(0), due: z.enum(['begin', 'end']).optional().default('end'), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency, 0);
      const per = Number(o.frequency);
      const due = o.due === 'begin' ? 1 : 0;
      const need = { start: 'the starting amount', contribution: 'the regular contribution', rate: 'the return rate', years: 'the number of years', end: 'the target amount' };
      for (const k of Object.keys(need) as (keyof typeof need)[]) if (k !== o.solve && o[k] === undefined) throw new ToolError(`Enter ${need[k]}`, 'MISSING_INPUT');
      let { start = 0, contribution = 0, rate = 0, years = 0, end = 0 } = o;
      const i = () => rate / 100 / per;
      const np = () => Math.round(years * per);
      if (o.solve === 'end') end = futureValue(start, contribution, i(), np(), due);
      else if (o.solve === 'contribution') {
        const pmt = solveTvm('pmt', { n: np(), i: i(), pv: -start, fv: end, due });
        contribution = -(pmt ?? 0);
        if (contribution < 0) contribution = 0;
      } else if (o.solve === 'start') start = Math.max(0, -(solveTvm('pv', { n: np(), i: i(), pmt: -contribution, fv: end, due }) ?? 0));
      else if (o.solve === 'years') {
        const nn = solveTvm('n', { i: i(), pv: -start, pmt: -contribution, fv: end, due });
        if (nn === null || nn < 0) throw new ToolError('The target cannot be reached with these amounts', 'NO_SOLUTION');
        years = nn / per;
      } else {
        const r = solve((x) => futureValue(start, contribution, x / 100 / per, np(), due) - end, -99, 1000);
        if (r === null) throw new ToolError('No return rate reaches that target', 'NO_SOLUTION');
        rate = r;
      }
      const total = futureValue(start, contribution, i(), Math.round(years * per), due);
      const invested = start + contribution * Math.round(years * per);
      const headline: Record<string, [string, string]> = { end: ['End balance', m(total)], contribution: [`Contribution needed each ${per === 12 ? 'month' : 'year'}`, m(contribution)], rate: ['Return needed', pct(rate)], start: ['Starting amount needed', m(start)], years: ['Time needed', months(years * 12)] };
      const rows = Array.from({ length: Math.ceil(years) }, (_, k) => {
        const p = Math.min((k + 1) * per, Math.round(years * per));
        return [k + 1, m(start + contribution * p), m(futureValue(start, contribution, i(), p, due))];
      });
      return {
        result: `${headline[o.solve][0]}: ${headline[o.solve][1]}`,
        stats: { [headline[o.solve][0]]: headline[o.solve][1], 'End balance': m(total), 'Total invested': m(invested), 'Total growth': m(total - invested), 'Starting amount': m(start), [`Contribution each ${per === 12 ? 'month' : 'year'}`]: m(contribution), 'Return rate': pct(rate), Years: f(years, 2) },
        steps: ['End balance = start × (1 + i)ⁿ + contribution × ((1 + i)ⁿ − 1) ÷ i', `i = ${pct(rate)} ÷ ${per}; n = ${f(years * per, 1)} periods`, o.solve === 'rate' || o.solve === 'years' ? `Solved by trying values until the end balance matches ${m(end)}` : `${headline[o.solve][0]} = ${headline[o.solve][1]}`],
        table: table(['Year', 'Invested', 'Balance'], rows),
        chart: { type: 'donut', items: [{ label: 'Starting amount', value: start }, { label: 'Contributions', value: contribution * Math.round(years * per) }, { label: 'Growth', value: Math.max(0, total - invested) }], format: 'money' },
      };
    }
  ),

  // ---------- Loans ----------
  'loan-tenure-rate-calculator': defineProcessor(
    z.object({ solve: z.enum(['tenure', 'rate', 'amount']).optional().default('tenure'), principal: opt(0), rate: opt(0, 100), payment: opt(0), months: opt(1, 600), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      if (o.solve === 'tenure') {
        if (!o.principal || o.rate === undefined || !o.payment) throw new ToolError('Enter the loan amount, interest rate and EMI', 'MISSING_INPUT');
        const t = loanMonths(o.principal, o.rate, o.payment);
        if (t === null) throw new ToolError(`This EMI does not even cover the monthly interest (${m((o.principal * o.rate) / 1200)}) - the loan would never be repaid`, 'NEVER');
        const nper = Math.ceil(t - 1e-9);
        return {
          result: `Repaid in ${months(t)}`,
          stats: { 'Loan term': months(t), 'Number of EMIs': String(nper), 'Total interest': m(o.payment * t - o.principal), 'Total paid': m(o.payment * t) },
          steps: ['n = −ln(1 − P × r ÷ EMI) ÷ ln(1 + r)', `r = ${o.rate}% ÷ 12; n = ${f(t, 2)} months`, nper > t + 1e-6 ? 'The last EMI is smaller than the others' : 'Every EMI is the same'],
          chart: { type: 'donut', items: [{ label: 'Principal', value: o.principal }, { label: 'Interest', value: o.payment * t - o.principal }], format: 'money' },
        };
      }
      if (o.solve === 'rate') {
        if (!o.principal || !o.payment || !o.months) throw new ToolError('Enter the loan amount, EMI and number of months', 'MISSING_INPUT');
        const r = loanRate(o.principal, o.payment, o.months);
        if (r === null) throw new ToolError('The EMIs add up to less than the loan - check the numbers', 'INVALID_INPUT');
        return {
          result: `Interest rate ${pct(r)} a year`,
          stats: { 'Interest rate (yearly)': pct(r), 'Monthly rate': pct(r / 12, 4), 'Effective annual rate': pct(((1 + r / 1200) ** 12 - 1) * 100), 'Total interest': m(o.payment * o.months - o.principal) },
          steps: [`Find r so that EMI(${m(o.principal)}, r, ${o.months} months) = ${m(o.payment)}`, `Solved by trying values: ${pct(r, 4)}`],
          chart: { type: 'donut', items: [{ label: 'Principal', value: o.principal }, { label: 'Interest', value: o.payment * o.months - o.principal }], format: 'money' },
        };
      }
      if (o.rate === undefined || !o.payment || !o.months) throw new ToolError('Enter the interest rate, EMI and number of months', 'MISSING_INPUT');
      const p = loanForEmi(o.payment, o.rate, o.months);
      return {
        result: `You can borrow ${m(p)}`,
        stats: { 'Loan amount': m(p), 'Total interest': m(o.payment * o.months - p), 'Total paid': m(o.payment * o.months) },
        steps: ['P = EMI × (1 − (1 + r)⁻ⁿ) ÷ r', `= ${m(o.payment)} × (1 − (1 + ${f(o.rate / 12, 4)}%)^−${o.months}) ÷ ${f(o.rate / 12, 4)}% = ${m(p)}`],
        chart: { type: 'donut', items: [{ label: 'Principal', value: p }, { label: 'Interest', value: o.payment * o.months - p }], format: 'money' },
      };
    }
  ),

  'apr-calculator': defineProcessor(
    z.object({ principal: n(1, 1e11, 'the loan amount'), rate: n(0, 100, 'the interest rate'), tenure: n(1, 50, 'the loan term'), feePct: opt(0, 20), otherFees: opt(0), feeGst: bool(true), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const months = Math.round(o.tenure * 12);
      const fees = ((o.principal * (o.feePct ?? 0)) / 100 + (o.otherFees ?? 0)) * (o.feeGst ? 1.18 : 1);
      if (fees >= o.principal) throw new ToolError('Fees cannot be more than the loan', 'INVALID_INPUT');
      const a = apr({ principal: o.principal, annualPct: o.rate, months, fees });
      return {
        result: `APR ${pct(a.apr ?? o.rate)} (vs ${pct(o.rate)} quoted)`,
        stats: { 'APR (true yearly cost)': pct(a.apr ?? o.rate), 'Quoted interest rate': pct(o.rate), 'Fees and charges': m(fees), EMI: m(a.payment), 'Total cost of the loan': m(a.totalCost), 'Effective annual rate (with fees)': a.effectiveApr === null ? '-' : pct(a.effectiveApr) },
        steps: [`EMI on the full ${m(o.principal)} at ${o.rate}%: ${m(a.payment)}`, `But you only receive ${m(o.principal - fees)} after ${m(fees)} of fees${o.feeGst ? ' (incl. 18% GST)' : ''}`, `APR = the rate at which ${months} EMIs of ${m(a.payment)} repay ${m(o.principal - fees)}: ${pct(a.apr ?? 0)}`],
        chart: { type: 'donut', items: [{ label: 'Interest', value: a.payment * months - o.principal }, { label: 'Fees', value: fees }], format: 'money' },
        note: 'Indian lenders must show the APR in the Key Fact Statement (RBI, 2024) - compare loans on APR, not the headline rate.',
      };
    }
  ),

  'credit-card-payoff-calculator': defineProcessor(
    z.object({ balance: n(1, 1e10, 'the balance'), monthlyRate: n(0, 10, 'the monthly interest rate'), mode: z.enum(['payment', 'months']).optional().default('payment'), payment: opt(0), months: opt(1, 360), gst: bool(true), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const gst = o.gst ? 18 : 0;
      let payment = o.payment ?? 0;
      if (o.mode === 'months') {
        if (!o.months) throw new ToolError('Enter how many months you want to clear it in', 'MISSING_INPUT');
        payment = cardPaymentFor(o.balance, o.monthlyRate, gst, Math.round(o.months));
      } else if (!payment) throw new ToolError('Enter how much you will pay each month', 'MISSING_INPUT');
      const plan = cardPayoff({ balance: o.balance, monthlyPct: o.monthlyRate, payment, gstPct: gst });
      if (!Number.isFinite(plan.months)) throw new ToolError(`This payment does not cover the interest - pay more than ${m((o.balance * o.monthlyRate * (1 + gst / 100)) / 100)} a month`, 'NEVER');
      const minimum = cardPayoff({ balance: o.balance, monthlyPct: o.monthlyRate, payment: 0, gstPct: gst, minPct: 5, minFloor: 200 });
      return {
        result: o.mode === 'months' ? `Pay ${m(payment)} a month` : `Debt-free in ${months(plan.months)}`,
        stats: { ...(o.mode === 'months' ? { 'Monthly payment needed': m(payment) } : { 'Time to clear': months(plan.months) }), 'Interest paid': m(plan.interest), ...(gst ? { 'GST on interest': m(plan.gst) } : {}), 'Total paid': m(o.balance + plan.interest + plan.gst), 'Yearly interest rate': pct(o.monthlyRate * 12, 1), 'Paying only the minimum due takes': Number.isFinite(minimum.months) ? `${months(minimum.months)} and costs ${m(minimum.interest + minimum.gst)}` : 'forever' },
        steps: [`Each month: interest = balance × ${o.monthlyRate}%${gst ? ', plus 18% GST on that interest' : ''}`, `Your payment covers that, and the rest reduces the balance`, `Minimum due is usually 5% of the outstanding (at least ₹200), so it barely reduces the balance`],
        table: table(['Month', 'Interest', ...(gst ? ['GST'] : []), 'Paid', 'Balance'], plan.rows.slice(0, 60).map((r) => [r.month, m(r.interest), ...(gst ? [m(r.gst)] : []), m(r.paid), m(r.balance)])),
        chart: { type: 'bar', labels: ['Your plan', 'Minimum due only'], series: [{ name: 'Interest and GST', values: [plan.interest + plan.gst, Number.isFinite(minimum.months) ? minimum.interest + minimum.gst : 0] }], format: 'money' },
        note: 'Indian credit cards charge about 3-3.75% a month (36-45% a year) on unpaid balances - more than almost any loan. A personal loan or EMI conversion is usually cheaper.',
      };
    }
  ),

  'debt-consolidation-calculator': defineProcessor(
    z.object({ debts: optionalText(), rate: n(0, 60, 'the new loan rate'), years: n(0.5, 30, 'the new loan term'), feePct: opt(0, 20), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const debts = lines(o.debts).map((line, k) => {
        const parts = line.split(',').map((s) => s.trim());
        const nums = parts.slice(-3).map((s) => Number(s.replace(/[%₹$,\s]/g, '')));
        if (parts.length < 4 || nums.some((v) => !Number.isFinite(v) || v < 0)) throw new ToolError(`Line ${k + 1}: write "name, balance, interest %, monthly payment"`, 'INVALID_LINE');
        return { name: parts.slice(0, -3).join(','), balance: nums[0], ratePct: nums[1], payment: nums[2] };
      });
      if (!debts.length) throw new ToolError('Enter each debt on its own line', 'MISSING_INPUT');
      const costs = debts.map((d) => ({ d, c: debtCost(d) }));
      const never = costs.find((x) => !x.c);
      if (never) throw new ToolError(`${never.d.name}: the payment does not cover the interest`, 'NEVER');
      const total = debts.reduce((s, d) => s + d.balance, 0);
      const fee = (total * (o.feePct ?? 0)) / 100;
      const loan = total + fee;
      const months = Math.round(o.years * 12);
      const newEmi = emi(loan, o.rate, months);
      const newInterest = newEmi * months - loan;
      const oldInterest = costs.reduce((s, x) => s + x.c!.interest, 0);
      const oldPayment = debts.reduce((s, d) => s + d.payment, 0);
      const oldMonths = Math.max(...costs.map((x) => x.c!.months));
      const saving = oldInterest - newInterest - fee;
      return {
        result: saving > 0 ? `Consolidating saves ${m(saving)}` : `Consolidating costs ${m(-saving)} more`,
        stats: { [saving >= 0 ? 'Total saving' : 'Extra cost']: m(Math.abs(saving)), 'New EMI': m(newEmi), 'Current monthly payments': m(oldPayment), 'Interest now': m(oldInterest), 'Interest + fees after consolidating': m(newInterest + fee), 'Debt-free in (now)': `${oldMonths} months`, 'Debt-free in (new loan)': `${months} months` },
        steps: [`Total owed ${m(total)}${fee ? ` + ${m(fee)} fee` : ''} = new loan ${m(loan)}`, `New EMI at ${o.rate}% for ${months} months: ${m(newEmi)}`, `Interest on current debts if you keep paying them: ${m(oldInterest)}`],
        table: table(['Debt', 'Balance', 'Rate', 'Payment', 'Months left', 'Interest left'], costs.map(({ d, c }) => [d.name, m(d.balance), pct(d.ratePct, 1), m(d.payment), String(c!.months), m(c!.interest)])),
        chart: { type: 'bar', labels: ['Keep current debts', 'Consolidate'], series: [{ name: 'Interest and fees', values: [oldInterest, newInterest + fee] }], format: 'money' },
        note: saving > 0 && newEmi < oldPayment ? 'A lower EMI over a longer term can still cost more overall - compare the total interest, not just the EMI.' : 'Close the old cards and accounts after consolidating, or the debt can build up again.',
      };
    }
  ),

  'education-loan-calculator': defineProcessor(
    z.object({ principal: n(1, 1e9, 'the loan amount'), rate: n(0, 30, 'the interest rate'), studyYears: n(0, 8, 'the course length'), graceMonths: opt(0, 24), repayYears: n(1, 20, 'the repayment term'), payInterest: bool(false), slab: z.enum(['0', '5', '10', '15', '20', '25', '30']).optional().default('30') }),
    (o) => {
      const m = mo('INR');
      const e = educationLoan({ principal: o.principal, annualPct: o.rate, studyYears: o.studyYears, graceMonths: o.graceMonths ?? 6, repayYears: o.repayYears, payInterest: o.payInterest, taxSlabPct: Number(o.slab) });
      return {
        result: `EMI ${m(e.payment)} from month ${e.moratorium + 1}`,
        stats: { 'EMI after the moratorium': m(e.payment), ...(o.payInterest ? { 'Interest to pay monthly while studying': m(e.studyMonthly) } : { 'Balance when EMIs start': m(e.startBalance) }), 'Moratorium (course + grace)': `${e.moratorium} months`, 'Interest during moratorium': m(e.moratoriumInterest), 'Total interest': m(e.totalInterest), 'Tax saved under section 80E': m(e.taxSaved) },
        steps: [`Simple interest while studying: ${m(o.principal)} × ${o.rate}% × ${e.moratorium} months ÷ 12 = ${m(e.moratoriumInterest)}`, o.payInterest ? 'You pay that interest each month, so the loan stays at the original amount' : `It is added to the loan: ${m(e.startBalance)} when EMIs start`, `EMI over ${o.repayYears} years at ${o.rate}% = ${m(e.payment)}`, `Section 80E (old regime): all interest paid in the first 8 years of repayment is deductible - saving about ${m(e.taxSaved)} at a ${o.slab}% slab`],
        table: table(['Repayment year', 'Interest paid', '80E deduction'], e.yearly.map((v, k) => [k + 1, m(v), k < e.repayYearsInWindow ? m(v) : '-'])),
        chart: { type: 'donut', items: [{ label: 'Loan', value: o.principal }, { label: 'Interest while studying', value: e.moratoriumInterest }, { label: 'Interest during repayment', value: e.repayInterest }], format: 'money' },
        note: 'Paying the interest while you study (even part of it) keeps the loan from growing. Section 80E applies only in the old tax regime, for loans from approved banks and institutions.',
      };
    }
  ),

  'debt-to-income-calculator': defineProcessor(
    z.object({ income: n(1, 1e10, 'your monthly income'), homeEmi: opt(0), carEmi: opt(0), personalEmi: opt(0), cardMinimum: opt(0), otherEmi: opt(0), rent: opt(0), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const debts = (o.homeEmi ?? 0) + (o.carEmi ?? 0) + (o.personalEmi ?? 0) + (o.cardMinimum ?? 0) + (o.otherEmi ?? 0);
      const dti = (debts * 100) / o.income;
      const housing = (((o.homeEmi ?? 0) + (o.rent ?? 0)) * 100) / o.income;
      const rating = dti <= 35 ? 'Healthy' : dti <= 50 ? 'Manageable - lenders may limit new loans' : 'High - most lenders will decline new loans';
      return {
        result: `Debt-to-income ratio ${pct(dti, 1)}`,
        stats: { 'Debt-to-income (DTI / FOIR)': pct(dti, 1), Assessment: rating, 'Total EMIs a month': m(debts), 'Housing cost ratio': pct(housing, 1), 'Room for new EMIs (at 50% FOIR)': m(Math.max(0, o.income * 0.5 - debts)) },
        steps: [`DTI = total monthly debt payments ÷ monthly income`, `= ${m(debts)} ÷ ${m(o.income)} = ${pct(dti, 1)}`],
        chart: { type: 'scale', value: Math.min(dti, 80), min: 0, max: 80, valueLabel: pct(dti, 0), bands: [{ label: 'Healthy', from: 0, to: 35, tone: 'good' }, { label: 'Stretched', from: 35, to: 50, tone: 'warn' }, { label: 'Too high', from: 50, to: 80, tone: 'bad' }] },
        note: 'Indian banks call this FOIR and usually cap it at 40-60% of net income, depending on how much you earn.',
      };
    }
  ),

  // ---------- Income ----------
  'salary-converter': defineProcessor(
    z.object({ amount: n(0, 1e11, 'the pay'), per: z.enum(['hour', 'day', 'week', 'biweek', 'semimonth', 'month', 'quarter', 'year']).optional().default('month'), hoursPerWeek: n(1, 168, 'hours a week'), daysPerWeek: n(1, 7, 'days a week'), unpaidDays: opt(0, 365), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const c = convertPay({ amount: o.amount, per: o.per, hoursPerWeek: o.hoursPerWeek, daysPerWeek: o.daysPerWeek, unpaidDays: o.unpaidDays ?? 0 });
      const adj = Boolean(o.unpaidDays);
      return {
        result: `${m(c.year.unadjusted)} a year = ${m(c.month.unadjusted)} a month = ${m(c.hour.unadjusted)} an hour`,
        stats: { Yearly: m(c.year.unadjusted), Monthly: m(c.month.unadjusted), Weekly: m(c.week.unadjusted), Daily: m(c.day.unadjusted), Hourly: m(c.hour.unadjusted) },
        steps: [`Yearly = ${m(o.amount)} × ${f(PAY_PERIODS[o.per].perYear(o.hoursPerWeek, o.daysPerWeek), 0)} ${PAY_PERIODS[o.per].label.toLowerCase()} periods = ${m(c.year.unadjusted)}`, `Based on ${o.hoursPerWeek} hours and ${o.daysPerWeek} days a week, 52 weeks a year`, ...(adj ? [`Adjusted for ${o.unpaidDays} unpaid days: × (${o.daysPerWeek * 52} − ${o.unpaidDays}) ÷ ${o.daysPerWeek * 52}`] : [])],
        table: table(['Period', 'Pay', ...(adj ? ['After unpaid days'] : [])], Object.entries(PAY_PERIODS).map(([k, p]) => [p.label, m(c[k].unadjusted), ...(adj ? [m(c[k].adjusted)] : [])])),
      };
    }
  ),

  // ---------- Investing ----------
  'bond-calculator': defineProcessor(
    z.object({ solve: z.enum(['price', 'yield']).optional().default('price'), face: n(1, 1e12, 'the face value'), coupon: n(0, 100, 'the coupon rate'), years: n(0.1, 100, 'the years to maturity'), freq: z.enum(['1', '2', '4', '12']).optional().default('2'), ytm: opt(-50, 200), price: opt(0), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const freq = Number(o.freq);
      let y = o.ytm;
      if (o.solve === 'yield') {
        if (!o.price) throw new ToolError('Enter the market price', 'MISSING_INPUT');
        y = bondYield({ face: o.face, couponPct: o.coupon, years: o.years, freq, price: o.price }) ?? undefined;
        if (y === undefined) throw new ToolError('No yield matches that price', 'NO_SOLUTION');
      } else if (y === undefined) throw new ToolError('Enter the yield to maturity', 'MISSING_INPUT');
      const b = bondPrice({ face: o.face, couponPct: o.coupon, years: o.years, freq, yieldPct: y });
      const premium = b.price - o.face;
      return {
        result: o.solve === 'price' ? `Bond price ${m(b.price)}` : `Yield to maturity ${pct(y, 3)}`,
        stats: { [o.solve === 'price' ? 'Price' : 'Yield to maturity']: o.solve === 'price' ? m(b.price) : pct(y, 3), [o.solve === 'price' ? 'Yield to maturity' : 'Price']: o.solve === 'price' ? pct(y, 3) : m(b.price), 'Current yield': pct(b.currentYield, 3), [premium >= 0 ? 'Premium over face value' : 'Discount to face value']: m(Math.abs(premium)), 'Coupon each payment': m(b.coupon), 'Macaulay duration': `${f(b.macaulay, 2)} years`, 'Modified duration': f(b.modified, 2) },
        steps: [`${b.periods} coupons of ${m(b.coupon)} plus ${m(o.face)} at maturity`, `Price = Σ coupon ÷ (1 + y)ᵗ + face ÷ (1 + y)ⁿ, with y = ${pct(y, 3)} ÷ ${freq}`, `A modified duration of ${f(b.modified, 2)} means the price moves about ${f(b.modified, 2)}% for each 1% change in yield`],
        note: premium > 0 ? 'The bond trades above face value because its coupon is higher than current yields.' : premium < 0 ? 'The bond trades below face value because its coupon is lower than current yields.' : 'Coupon equals yield, so the bond trades at face value.',
      };
    }
  ),

  'average-return-calculator': defineProcessor(
    z.object({ returns: z.string({ required_error: 'Enter yearly returns' }).trim().min(1, 'Enter yearly returns'), amount: opt(0), currency: currencyField }),
    (o) => {
      const r = numbers(o.returns, 'yearly returns');
      if (r.some((x) => x <= -100)) throw new ToolError('A return of −100% or worse wipes out the investment', 'INVALID_INPUT');
      const a = averageReturns(r);
      const m = mo(o.currency as Currency, 0);
      let value = o.amount ?? 10000;
      const rows = r.map((x, k) => {
        value *= 1 + x / 100;
        return [k + 1, pct(x), m(value)];
      });
      return {
        result: `Average ${pct(a.geometric)} a year (compound)`,
        stats: { 'Compound annual return (geometric)': pct(a.geometric), 'Simple average (arithmetic)': pct(a.arithmetic), 'Total return': pct(a.total), Volatility: pct(a.sd), 'Best year': pct(a.best), 'Worst year': pct(a.worst) },
        steps: [`Arithmetic mean = sum ÷ ${r.length} = ${pct(a.arithmetic)}`, `Geometric = (Π (1 + r))^(1/${r.length}) − 1 = ${pct(a.geometric)}`, 'The geometric figure is what your money actually earned each year on average'],
        table: table(['Year', 'Return', `Value of ${m(o.amount ?? 10000)}`], rows),
        chart: { type: 'bar', labels: r.map((_, k) => String(k + 1)), series: [{ name: 'Return %', values: r }], format: 'percent', xTitle: 'Year' },
        note: 'A +50% year followed by −50% averages 0% but loses 25% of your money - always use the compound (geometric) average for investments.',
      };
    }
  ),

  'npv-irr-calculator': defineProcessor(
    z.object({ initial: n(0, 1e13, 'the initial investment'), flows: z.string({ required_error: 'Enter the cash flows' }).trim().min(1, 'Enter the cash flows'), rate: n(-50, 100, 'the discount rate'), currency: currencyField }),
    (o) => {
      const m = signed(mo(o.currency as Currency, 0));
      const cf = [-o.initial, ...numbers(o.flows, 'the cash flows')];
      const v = npv(o.rate, cf);
      const r = irr(cf);
      const pb = payback(cf);
      const dpb = payback(cf, o.rate);
      const pvIn = cf.slice(1).reduce((s, x, t) => s + x / (1 + o.rate / 100) ** (t + 1), 0);
      let cum = 0;
      return {
        result: `NPV ${m(v)}${r !== null ? `, IRR ${pct(r)}` : ''}`,
        stats: { 'Net present value (NPV)': m(v), 'Internal rate of return (IRR)': r === null ? 'Not defined' : pct(r), Decision: v >= 0 ? 'Worth doing at this discount rate' : 'Earns less than the discount rate', 'Profitability index': o.initial ? f(pvIn / o.initial, 2) : '-', Payback: pb === null ? 'Not within these years' : `${f(pb, 2)} years`, 'Discounted payback': dpb === null ? 'Not within these years' : `${f(dpb, 2)} years` },
        steps: [`NPV = Σ cash flowₜ ÷ (1 + ${o.rate}%)ᵗ = ${m(v)}`, 'IRR is the discount rate that makes NPV exactly 0', v >= 0 ? `Positive NPV: the project beats a ${o.rate}% return` : `Negative NPV: the project earns less than ${o.rate}%`],
        table: table(['Year', 'Cash flow', 'Present value', 'Cumulative'], cf.map((x, t) => {
          cum += x;
          return [t, m(x), m(x / (1 + o.rate / 100) ** t), m(cum)];
        })),
        chart: { type: 'bar', labels: cf.map((_, t) => String(t)), series: [{ name: 'Cash flow', values: cf }], format: 'money', xTitle: 'Year' },
      };
    }
  ),

  'payback-period-calculator': defineProcessor(
    z.object({ initial: n(1, 1e13, 'the initial investment'), mode: z.enum(['equal', 'list']).optional().default('equal'), yearly: opt(0), years: opt(1, 100), flows: optionalText(), rate: opt(-50, 100), currency: currencyField }),
    (o) => {
      const m = signed(mo(o.currency as Currency, 0));
      let inflows: number[];
      if (o.mode === 'equal') {
        if (!o.yearly) throw new ToolError('Enter the yearly cash flow', 'MISSING_INPUT');
        inflows = Array(Math.round(o.years ?? 10)).fill(o.yearly);
      } else inflows = numbers(o.flows, 'the yearly cash flows');
      const cf = [-o.initial, ...inflows];
      const pb = payback(cf);
      const dpb = o.rate ? payback(cf, o.rate) : null;
      let cum = 0;
      let dcum = 0;
      return {
        result: pb === null ? 'Not paid back within these years' : `Paid back in ${f(pb, 2)} years`,
        stats: { 'Payback period': pb === null ? 'Not within these years' : `${f(pb, 2)} years`, ...(o.rate ? { 'Discounted payback': dpb === null ? 'Not within these years' : `${f(dpb, 2)} years` } : {}), 'Total returned': m(inflows.reduce((s, x) => s + x, 0)), 'Net gain': m(inflows.reduce((s, x) => s + x, 0) - o.initial) },
        steps: ['Add up each year\'s cash flow until the investment is recovered', 'Within the last year, assume the money comes in evenly', ...(o.rate ? [`Discounted payback uses each year's cash ÷ (1 + ${o.rate}%)ᵗ`] : [])],
        table: table(['Year', 'Cash flow', 'Cumulative', ...(o.rate ? ['Discounted cumulative'] : [])], cf.map((x, t) => {
          cum += x;
          dcum += x / (1 + (o.rate ?? 0) / 100) ** t;
          return [t, m(x), m(cum), ...(o.rate ? [m(dcum)] : [])];
        })),
        chart: { type: 'line', labels: cf.map((_, t) => String(t)), series: [{ name: 'Cumulative cash', values: cf.reduce<number[]>((a, x) => [...a, (a[a.length - 1] ?? 0) + x], []) }], format: 'money', xTitle: 'Years' },
      };
    }
  ),

  // ---------- Business ----------
  'depreciation-calculator': defineProcessor(
    z.object({ cost: n(1, 1e12, 'the cost'), salvage: opt(0), life: n(1, 100, 'the useful life'), method: z.enum(['slm', 'wdv', 'ddb', 'syd']).optional().default('slm'), asset: z.enum([...(Object.keys(IT_ACT_RATES) as [string, ...string[]]), 'custom']).optional().default('custom'), wdvRate: opt(0, 100), halfYear: bool(false), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency, 0);
      const salvage = o.salvage ?? 0;
      if (salvage >= o.cost) throw new ToolError('The salvage value must be less than the cost', 'INVALID_INPUT');
      const rate = o.method === 'wdv' ? (o.asset !== 'custom' ? IT_ACT_RATES[o.asset][1] : o.wdvRate) : undefined;
      const d = depreciation({ cost: o.cost, salvage, life: o.life, method: o.method as DepMethod, wdvRatePct: rate, halfFirstYear: o.halfYear });
      const name: Record<string, string> = { slm: 'Straight line', wdv: 'Written-down value', ddb: 'Double declining balance', syd: 'Sum of years\' digits' };
      return {
        result: `Year 1 depreciation ${m(d.rows[0].dep)}`,
        stats: { 'First-year depreciation': m(d.rows[0].dep), 'Total depreciation': m(d.total), 'Book value at the end': m(d.bookValue), Method: name[o.method], ...(o.method === 'wdv' ? { 'Rate used': pct(d.wdvRate, 2) } : {}) },
        steps: [o.method === 'slm' ? `(Cost − salvage) ÷ life = (${m(o.cost)} − ${m(salvage)}) ÷ ${o.life} = ${m((o.cost - salvage) / o.life)} a year` : o.method === 'wdv' ? `Each year: ${pct(d.wdvRate, 2)} of the value left at the start of the year` : o.method === 'ddb' ? `Each year: 2 ÷ ${o.life} = ${pct(200 / o.life, 1)} of the value left, switching to straight line when that is larger` : `Year k: (cost − salvage) × (years left) ÷ ${(o.life * (o.life + 1)) / 2}`, ...(o.halfYear ? ['Half the first year\'s depreciation (asset used for less than 180 days)'] : [])],
        table: table(['Year', 'Opening value', 'Depreciation', 'Closing value'], d.rows.map((r) => [r.year, m(r.opening), m(r.dep), m(r.closing)])),
        chart: { type: 'line', labels: ['0', ...d.rows.map((r) => String(r.year))], series: [{ name: 'Book value', values: [o.cost, ...d.rows.map((r) => r.closing)] }], format: 'money', xTitle: 'Years' },
        note: 'Under the Income-tax Act, assets are depreciated by block at fixed WDV rates (computers 40%, machinery and cars 15%, furniture 10%), with half the rate if the asset is used for less than 180 days in the first year. Companies Act depreciation uses useful lives from Schedule II.',
      };
    }
  ),

  // ---------- Property ----------
  'home-affordability-calculator': defineProcessor(
    z.object({ income: n(1, 1e10, 'your monthly income'), existingEmi: opt(0), foir: n(10, 80, 'the FOIR'), rate: n(0, 30, 'the interest rate'), years: n(1, 30, 'the loan term'), down: n(0, 1e11, 'your down payment savings'), costsPct: opt(0, 20), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency, 0);
      const h = homeAffordability({ income: o.income, existingEmi: o.existingEmi ?? 0, foirPct: o.foir, annualPct: o.rate, months: Math.round(o.years * 12), down: o.down, costsPct: o.costsPct ?? 7 });
      if (h.maxEmi <= 0) throw new ToolError('Your existing EMIs already use up the share of income lenders allow', 'NOT_ELIGIBLE');
      return {
        result: `You can afford a home of about ${m(h.price)}`,
        stats: { 'Home price you can afford': m(h.price), 'Home loan': m(h.loan), EMI: m(h.emi), 'Down payment': m(o.down - h.costs), 'Stamp duty and costs': m(h.costs), 'Limited by': h.limitedBy === 'income' ? 'Your income (EMI limit)' : 'Your down payment (bank loan-to-value limit)', 'Biggest loan your income supports': m(h.maxLoan) },
        steps: [`Maximum EMI = ${m(o.income)} × ${o.foir}% − existing EMIs ${m(o.existingEmi ?? 0)} = ${m(h.maxEmi)}`, `That EMI supports a loan of ${m(h.maxLoan)} at ${o.rate}% over ${o.years} years`, `RBI lets banks lend at most 90% of the home value up to ₹30 lakh, 80% up to ₹75 lakh and 75% above`, `Your ${m(o.down)} must also pay stamp duty and fees (${o.costsPct ?? 7}%)`],
        chart: { type: 'donut', items: [{ label: 'Home loan', value: h.loan }, { label: 'Down payment', value: Math.max(0, o.down - h.costs) }], format: 'money' },
        note: h.limitedBy === 'income' ? 'Saving a bigger down payment will not raise the budget much - your income is the limit.' : 'Your down payment is the limit: banks will not lend more than the loan-to-value cap, so saving more raises your budget fastest.',
      };
    }
  ),

  'rent-affordability-calculator': defineProcessor(
    z.object({ income: n(1, 1e10, 'your monthly income'), debts: opt(0), rentPct: opt(10, 60), totalPct: opt(20, 80), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency, 0);
      const byRule = (o.income * (o.rentPct ?? 30)) / 100;
      const byDebt = (o.income * (o.totalPct ?? 40)) / 100 - (o.debts ?? 0);
      const rent = Math.max(0, Math.min(byRule, byDebt));
      return {
        result: `Aim for rent up to ${m(rent)} a month`,
        stats: { 'Comfortable rent': m(rent), [`${o.rentPct ?? 30}% of income`]: m(byRule), 'Allowing for your EMIs': m(Math.max(0, byDebt)), 'Yearly rent': m(rent * 12), 'Security deposit (2-3 months, typical)': `${m(rent * 2)} - ${m(rent * 3)}` },
        steps: [`Rule of thumb: rent ≤ ${o.rentPct ?? 30}% of take-home pay = ${m(byRule)}`, `Rent + EMIs ≤ ${o.totalPct ?? 40}% of pay: ${m((o.income * (o.totalPct ?? 40)) / 100)} − ${m(o.debts ?? 0)} = ${m(byDebt)}`, `The lower of the two: ${m(rent)}`],
        table: table(['Share of income', 'Rent'], [20, 25, 30, 35, 40].map((p) => [`${p}%`, m((o.income * p) / 100)])),
        note: 'Security deposits are commonly 2-3 months of rent in most cities (up to 6-10 months in Bengaluru). Rent paid can also lower your tax through HRA in the old regime.',
      };
    }
  ),

  'down-payment-calculator': defineProcessor(
    z.object({ price: n(1, 1e12, 'the home price'), downPct: n(0, 100, 'the down payment'), costsPct: opt(0, 20), saved: opt(0), monthly: opt(0), rate: opt(0, 30), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency, 0);
      const down = (o.price * o.downPct) / 100;
      const costs = (o.price * (o.costsPct ?? 7)) / 100;
      const upfront = down + costs;
      const loan = o.price - down;
      const ltvMin = (1 - ltvLimit(loan)) * 100;
      const gap = Math.max(0, upfront - (o.saved ?? 0));
      let time: string | null = null;
      if (gap > 0 && o.monthly) {
        const nn = solveTvm('n', { i: (o.rate ?? 0) / 1200, pv: -(o.saved ?? 0), pmt: -o.monthly, fv: upfront, due: 0 });
        time = nn === null ? null : months(nn);
      }
      return {
        result: `Down payment ${m(down)}, ${m(upfront)} up front in all`,
        stats: { 'Down payment': m(down), 'Stamp duty, registration and fees': m(costs), 'Total needed up front': m(upfront), 'Home loan': m(loan), 'Minimum down payment banks need': `${f(ltvMin, 0)}% (${m((o.price * ltvMin) / 100)})`, ...(o.saved !== undefined ? { 'Still to save': m(gap) } : {}), ...(time ? { 'Time to save it': time } : {}) },
        steps: [`Down payment = ${m(o.price)} × ${o.downPct}% = ${m(down)}`, `Plus about ${o.costsPct ?? 7}% for stamp duty, registration and fees = ${m(costs)}`, `RBI loan-to-value rules: for a loan of ${m(loan)} you must pay at least ${f(ltvMin, 0)}% yourself`],
        chart: { type: 'donut', items: [{ label: 'Loan', value: loan }, { label: 'Down payment', value: down }, { label: 'Costs', value: costs }], format: 'money' },
        ...(o.downPct < ltvMin ? { note: `Banks will not fund ${f(100 - o.downPct, 0)}% of a home at this price - raise the down payment to at least ${f(ltvMin, 0)}%.` } : {}),
      };
    }
  ),

  'rental-property-calculator': defineProcessor(
    z.object({ price: n(1, 1e12, 'the price'), downPct: n(0, 100, 'the down payment'), rate: n(0, 30, 'the loan rate'), years: n(1, 30, 'the loan term'), buyCostsPct: opt(0, 20), rent: n(0, 1e9, 'the monthly rent'), vacancyPct: opt(0, 100), maintenancePct: opt(0, 20), tax: opt(0), insurance: opt(0), managementPct: opt(0, 50), rentRise: opt(-20, 50), appreciation: opt(-20, 50), hold: n(1, 40, 'the holding period'), sellCostsPct: opt(0, 20), currency: currencyField }),
    (o) => {
      const m = signed(mo(o.currency as Currency, 0));
      const r = rentalProperty({ price: o.price, downPct: o.downPct, annualPct: o.rate, years: o.years, buyCostsPct: o.buyCostsPct ?? 7, rent: o.rent, vacancyPct: o.vacancyPct ?? 5, maintenancePct: o.maintenancePct ?? 0.5, tax: o.tax ?? 0, insurance: o.insurance ?? 0, managementPct: o.managementPct ?? 0, rentRise: o.rentRise ?? 5, appreciation: o.appreciation ?? 5, hold: Math.round(o.hold), sellCostsPct: o.sellCostsPct ?? 2 });
      return {
        result: `Cash flow ${m(r.monthlyCashFlow)} a month, IRR ${r.irr === null ? '-' : pct(r.irr)}`,
        stats: { 'Monthly cash flow (year 1)': m(r.monthlyCashFlow), 'IRR over the holding period': r.irr === null ? '-' : pct(r.irr), 'Cap rate': pct(r.capRate), 'Cash-on-cash return': pct(r.cashOnCash), 'Cash invested up front': m(r.cashIn), 'EMI': m(r.payment), 'Sale proceeds after loan': m(r.saleProceeds) },
        steps: [`Up front: ${m(r.down)} down payment + ${o.buyCostsPct ?? 7}% buying costs = ${m(r.cashIn)}`, 'Each year: rent after vacancy − maintenance, tax, insurance and management − EMIs = cash flow', `Cap rate = net operating income ÷ price = ${pct(r.capRate)}`, `IRR includes selling after ${Math.round(o.hold)} years and repaying the loan`],
        table: table(['Year', 'Rent received', 'Expenses', 'EMIs', 'Cash flow', 'Property value'], r.rows.map((y) => [y.year, m(y.income), m(y.expenses), m(y.emi), m(y.cashFlow), m(y.value)])),
        chart: { type: 'bar', labels: r.rows.map((y) => String(y.year)), series: [{ name: 'Cash flow', values: r.rows.map((y) => y.cashFlow) }], format: 'money', xTitle: 'Year' },
        note: 'Rental income is taxed after a 30% standard deduction and home-loan interest (up to ₹2 lakh of loss can be set off against other income). Taxes are not included here.',
      };
    }
  ),
};

