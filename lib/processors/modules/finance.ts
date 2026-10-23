import { z } from 'zod';
import { defineProcessor, ProcessorMap, ToolError, table, optionalText, bool } from '../define';
import { CURRENCY_CODES, compactMoney, formatMoney, type Currency } from '@/lib/money';
import { CII, TAX_YEAR, TDS_NO_PAN_RATE, TDS_RULES, capitalGains, gratuity, hraExemption, incomeTax, taxableIncome, type AgeGroup, type AssetType } from '@/lib/india-tax';
import {
  annuityCost,
  annuityPayout,
  balanceTransfer,
  debtPayoff,
  emi,
  flatToReducing,
  inflationLinkedIncome,
  lifeCover,
  loanEligibility,
  prepayment,
  retirementPlan,
  sipForTarget,
  ulip,
  withdrawalPlan,
  yearsToTarget,
} from '@/lib/finance-math';
import { sip } from '@/lib/invest-math';

/**
 * Loans, tax & salary, retirement, personal finance and insurance calculators (Batch C3). Browser-side.
 * Tax calculators follow Indian rules (lib/india-tax.ts) and always use rupees.
 */

const n = (min: number, max: number, label: string) =>
  z.preprocess(
    (v) => (v === '' || v == null ? undefined : Number(v)),
    z.number({ required_error: `Enter ${label}`, invalid_type_error: `Enter ${label}` }).finite(`Enter ${label}`).min(min, `${label[0].toUpperCase()}${label.slice(1)} must be at least ${min.toLocaleString('en-IN')}`).max(max, `${label[0].toUpperCase()}${label.slice(1)} can be at most ${max.toLocaleString('en-IN')}`)
  );
const opt = (min = 0, max = 1e13) => z.preprocess((v) => (v === '' || v == null ? undefined : Number(v)), z.number().finite().min(min).max(max).optional());
const currencyField = z.enum(CURRENCY_CODES).optional().default('INR');
const pct = (v: number, d = 2) => `${Number(v.toFixed(d)).toLocaleString('en-US')}%`;
const inr = (v: number) => formatMoney(v, 'INR', 0);
const mo = (c: Currency) => (v: number) => formatMoney(v, c, 0);
const months = (m: number) => {
  const y = Math.floor(m / 12);
  const r = Math.round(m % 12);
  return [y && `${y} year${y === 1 ? '' : 's'}`, r && `${r} month${r === 1 ? '' : 's'}`].filter(Boolean).join(' ') || '0 months';
};

const AGE: Record<string, AgeGroup> = { below60: 'below60', senior: 'senior', superSenior: 'superSenior' };

export const processors: ProcessorMap = {
  // ---------- Loans ----------
  'flat-vs-reducing-rate-calculator': defineProcessor(
    z.object({ principal: n(1, 1e11, 'the loan amount'), flatRate: n(0.01, 50, 'the flat rate'), years: n(0.25, 30, 'the term'), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const count = Math.round(o.years * 12);
      const f = flatToReducing(o.principal, o.flatRate, count);
      return {
        result: `A ${pct(o.flatRate)} flat rate equals about ${pct(f.reducingRate)} on a reducing balance`,
        stats: { 'Equivalent reducing rate': pct(f.reducingRate), 'Monthly EMI': m(f.payment), 'Total interest': m(f.totalInterest), 'Flat rate quoted': pct(o.flatRate) },
        steps: [
          `Flat interest = P × flat rate × years = ${m(o.principal)} × ${o.flatRate}% × ${o.years} = ${m(f.totalInterest)}`,
          `EMI = (P + interest) ÷ months = (${m(o.principal)} + ${m(f.totalInterest)}) ÷ ${count} = ${m(f.payment)}`,
          `The reducing-balance rate that gives the same EMI is found by trial: ${pct(f.reducingRate, 3)}`,
        ],
        note: 'Flat rates look cheaper because interest is charged on the full loan even as you repay it. Always compare loans on the reducing (effective) rate.',
        chart: { type: 'donut', items: [{ label: 'Principal', value: o.principal }, { label: 'Interest', value: f.totalInterest }], format: 'money' },
      };
    }
  ),

  'loan-balance-transfer-calculator': defineProcessor(
    z.object({ outstanding: n(1, 1e11, 'the outstanding loan'), oldRate: n(0, 40, 'the current rate'), newRate: n(0, 40, 'the new rate'), years: n(0.5, 30, 'the remaining term'), fees: opt(0), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const b = balanceTransfer({ outstanding: o.outstanding, oldPct: o.oldRate, newPct: o.newRate, months: Math.round(o.years * 12), fees: o.fees ?? 0 });
      return {
        result: b.netSaving > 0 ? `Switching saves about ${m(b.netSaving)}` : 'Switching does not save money after fees',
        stats: { 'Net saving': m(b.netSaving), 'EMI now': m(b.oldEmi), 'EMI after switching': m(b.newEmi), 'Interest saved': m(b.oldInterest - b.newInterest), 'Fees and charges': m(o.fees ?? 0), ...(Number.isFinite(b.breakEvenMonths) ? { 'Fees recovered in': months(b.breakEvenMonths) } : {}) },
        steps: [`Remaining interest at ${o.oldRate}%: ${m(b.oldInterest)}`, `At ${o.newRate}% for the same term: ${m(b.newInterest)}`, `Saving = ${m(b.oldInterest - b.newInterest)} − fees ${m(o.fees ?? 0)} = ${m(b.netSaving)}`],
        chart: { type: 'bar', labels: ['Current loan', 'After transfer'], series: [{ name: 'Interest left to pay', values: [b.oldInterest, b.newInterest + (o.fees ?? 0)] }], format: 'money' },
        ...(b.netSaving <= 0 ? { note: 'The rate difference is too small to cover the fees. Ask your current lender for a rate cut instead - many will match.' } : {}),
      };
    }
  ),

  'loan-eligibility-calculator': defineProcessor(
    z.object({ income: n(1, 1e10, 'your monthly income'), existingEmi: opt(0), foir: n(10, 80, 'the FOIR'), rate: n(0, 40, 'the interest rate'), years: n(1, 30, 'the loan term'), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const e = loanEligibility({ income: o.income, existingEmi: o.existingEmi ?? 0, foirPct: o.foir, annualPct: o.rate, months: Math.round(o.years * 12) });
      if (e.maxEmi <= 0) throw new ToolError('Your existing EMIs already use up the share of income lenders allow - pay some off first', 'NOT_ELIGIBLE');
      return {
        result: `You could borrow about ${m(e.loan)}`,
        stats: { 'Loan you may get': m(e.loan), 'Maximum EMI': m(e.maxEmi), 'Total EMI share of income': pct(o.foir, 0), 'Total interest': m(e.maxEmi * o.years * 12 - e.loan) },
        steps: [`Lenders allow EMIs of up to ${o.foir}% of income: ${m(o.income)} × ${o.foir}% = ${m((o.income * o.foir) / 100)}`, `Minus existing EMIs ${m(o.existingEmi ?? 0)} = ${m(e.maxEmi)} available`, `Loan that this EMI repays over ${o.years} years at ${o.rate}%: ${m(e.loan)}`],
        chart: { type: 'donut', items: [{ label: 'New EMI', value: e.maxEmi }, { label: 'Existing EMIs', value: o.existingEmi ?? 0 }, { label: 'Rest of income', value: o.income - e.maxEmi - (o.existingEmi ?? 0) }], format: 'money' },
      };
    }
  ),

  'loan-prepayment-calculator': defineProcessor(
    z.object({
      principal: n(1, 1e11, 'the loan amount'),
      rate: n(0, 40, 'the interest rate'),
      years: n(1, 30, 'the loan term'),
      amount: n(0, 1e11, 'the prepayment'),
      afterYears: n(0, 30, 'when you prepay'),
      reduce: z.enum(['tenure', 'emi']).optional().default('tenure'),
      currency: currencyField,
    }),
    (o) => {
      const m = mo(o.currency as Currency);
      const total = Math.round(o.years * 12);
      const after = Math.round(o.afterYears * 12);
      if (after >= total) throw new ToolError('Prepay before the loan ends', 'INVALID_INPUT');
      const p = prepayment({ principal: o.principal, annualPct: o.rate, months: total, amount: o.amount, afterMonth: after, reduce: o.reduce });
      if (o.amount > p.balanceBefore) throw new ToolError(`Only ${m(p.balanceBefore)} is left to pay at that point`, 'INVALID_INPUT');
      return {
        result: `Prepaying saves ${m(p.saved)} in interest`,
        stats: {
          'Interest saved': m(p.saved),
          ...(o.reduce === 'tenure' ? { 'Loan ends earlier by': months(p.monthsSaved), 'New loan term': months(p.newMonths) } : { 'New EMI': m(p.newPayment), 'EMI before': m(p.payment) }),
          'Balance before prepaying': m(p.balanceBefore),
          'Total interest now': m(p.interest),
        },
        steps: [`EMI: ${m(p.payment)}; after ${after} payments ${m(p.balanceBefore)} is still owed`, `Prepay ${m(o.amount)} → balance ${m(p.balanceBefore - o.amount)}`, o.reduce === 'tenure' ? `Keep the same EMI: the loan finishes ${months(p.monthsSaved)} early` : `Keep the same end date: the EMI drops to ${m(p.newPayment)}`, `Interest saved: ${m(p.saved)}`],
        chart: { type: 'bar', labels: ['Without prepayment', 'With prepayment'], series: [{ name: 'Total interest', values: [p.interest + p.saved, p.interest] }], format: 'money' },
      };
    }
  ),

  // ---------- Tax & salary ----------
  'income-tax-calculator': defineProcessor(
    z.object({
      salary: n(0, 1e11, 'your gross salary'),
      otherIncome: opt(0),
      age: z.enum(['below60', 'senior', 'superSenior']).optional().default('below60'),
      deductions80C: opt(0),
      deductions80D: opt(0),
      hraExemption: opt(0),
      homeLoanInterest: opt(0),
      nps80CCD1B: opt(0),
      employerNps: opt(0),
      otherDeductions: opt(0),
    }),
    (o) => {
      const input = { ...o, age: AGE[o.age] };
      const tNew = taxableIncome(input, 'new');
      const tOld = taxableIncome(input, 'old');
      const rNew = incomeTax(tNew.taxable, 'new', input.age);
      const rOld = incomeTax(tOld.taxable, 'old', input.age);
      const best = rNew.total <= rOld.total ? 'New regime' : 'Old regime';
      const bestTax = Math.min(rNew.total, rOld.total);
      const row = (label: string, a: number | string, b: number | string) => [label, typeof a === 'number' ? inr(a) : a, typeof b === 'number' ? inr(b) : b];
      return {
        result: `${best}: ${inr(bestTax)} tax (${TAX_YEAR})`,
        stats: {
          [`Tax under the ${best.toLowerCase()} (better)`]: inr(bestTax),
          'New regime': inr(rNew.total),
          'Old regime': inr(rOld.total),
          'You save by choosing it': inr(Math.abs(rNew.total - rOld.total)),
          'Monthly tax (TDS)': inr(bestTax / 12),
          'Effective tax rate': pct(((best === 'New regime' ? rNew : rOld).total / Math.max(1, o.salary + (o.otherIncome ?? 0))) * 100),
        },
        steps: [
          `New regime: income ${inr(o.salary + (o.otherIncome ?? 0))} − ${inr(tNew.deductions)} (standard deduction${o.employerNps ? ' and employer NPS' : ''}) = taxable ${inr(rNew.taxable)}`,
          `New regime tax: slabs ${inr(rNew.slabTax)}${rNew.rebate ? ` − rebate ${inr(rNew.rebate)}` : ''}${rNew.surcharge ? ` + surcharge ${inr(rNew.surcharge)}` : ''} + 4% cess = ${inr(rNew.total)}`,
          `Old regime: ${inr(o.salary + (o.otherIncome ?? 0))} − deductions ${inr(tOld.deductions)} = taxable ${inr(rOld.taxable)}`,
          `Old regime tax: slabs ${inr(rOld.slabTax)}${rOld.rebate ? ` − rebate ${inr(rOld.rebate)}` : ''}${rOld.surcharge ? ` + surcharge ${inr(rOld.surcharge)}` : ''} + 4% cess = ${inr(rOld.total)}`,
        ],
        chart: { type: 'bar', labels: ['New regime', 'Old regime'], series: [{ name: 'Total tax', values: [rNew.total, rOld.total] }], format: 'money' },
        table: table(['', 'New regime', 'Old regime'], [
          row('Gross income', o.salary + (o.otherIncome ?? 0), o.salary + (o.otherIncome ?? 0)),
          row('Deductions', tNew.deductions, tOld.deductions),
          row('Taxable income', rNew.taxable, rOld.taxable),
          row('Tax on slabs', rNew.slabTax, rOld.slabTax),
          row('Rebate (section 87A)', rNew.rebate, rOld.rebate),
          row('Surcharge', rNew.surcharge, rOld.surcharge),
          row('Health & education cess (4%)', rNew.cess, rOld.cess),
          row('Total tax', rNew.total, rOld.total),
        ]),
        note: `Based on ${TAX_YEAR} rules for resident individuals. Capital gains and other special-rate income are taxed separately.`,
      };
    }
  ),

  'hra-calculator': defineProcessor(
    z.object({ basic: n(0, 1e10, 'your yearly basic + DA'), hra: n(0, 1e10, 'the HRA received'), rent: n(0, 1e10, 'the rent paid'), metro: bool(true) }),
    (o) => {
      const h = hraExemption({ basicDa: o.basic, hra: o.hra, rent: o.rent, metro: o.metro });
      return {
        result: `HRA exemption: ${inr(h.exempt)} a year`,
        stats: { 'HRA exemption': inr(h.exempt), 'Taxable HRA': inr(h.taxable), 'Monthly exemption': inr(h.exempt / 12) },
        steps: ['The exemption is the lowest of these three amounts:', ...Object.entries(h.parts).map(([k, v]) => `${k}: ${inr(v)}`), `Lowest: ${inr(h.exempt)}`],
        table: table(['Rule', 'Amount'], Object.entries(h.parts).map(([k, v]) => [k, inr(v)])),
        note: 'HRA exemption is only available in the old tax regime. Metro cities for HRA are Delhi, Mumbai, Kolkata and Chennai.',
      };
    }
  ),

  'salary-calculator': defineProcessor(
    z.object({
      ctc: n(10000, 1e10, 'your CTC'),
      basicPct: n(20, 80, 'the basic share'),
      metro: bool(true),
      pf: z.enum(['full', 'capped', 'none']).optional().default('full'),
      gratuityInCtc: bool(true),
      professionalTax: opt(0, 2500),
      regime: z.enum(['new', 'old']).optional().default('new'),
      rent: opt(0),
      deductions80C: opt(0),
    }),
    (o) => {
      const basic = (o.ctc * o.basicPct) / 100;
      const pfWage = o.pf === 'capped' ? Math.min(basic, 15000 * 12) : basic;
      const employerPf = o.pf === 'none' ? 0 : pfWage * 0.12;
      const employeePf = employerPf;
      const gratuityAmt = o.gratuityInCtc ? basic * 0.0481 : 0;
      const gross = o.ctc - employerPf - gratuityAmt;
      const hra = basic * (o.metro ? 0.5 : 0.4);
      const special = gross - basic - hra;
      if (special < 0) throw new ToolError('Basic + HRA are more than the CTC allows - lower the basic share', 'INVALID_INPUT');
      const pt = (o.professionalTax ?? 200) * 12;
      const hraEx = o.regime === 'old' && o.rent ? hraExemption({ basicDa: basic, hra, rent: o.rent, metro: o.metro }).exempt : 0;
      const t = taxableIncome({ salary: gross - pt, deductions80C: (o.deductions80C ?? 0) + employeePf, hraExemption: hraEx }, o.regime);
      const tax = incomeTax(t.taxable, o.regime).total;
      const inHand = gross - employeePf - pt - tax;
      return {
        result: `In-hand salary: ${inr(inHand / 12)} a month`,
        stats: { 'Monthly in-hand salary': inr(inHand / 12), 'Yearly in-hand': inr(inHand), 'Gross salary': inr(gross), 'Income tax (yearly)': inr(tax), 'Your PF (yearly)': inr(employeePf) },
        steps: [
          `Basic = ${o.basicPct}% of CTC = ${inr(basic)}; HRA = ${o.metro ? 50 : 40}% of basic = ${inr(hra)}`,
          `Employer PF ${inr(employerPf)}${gratuityAmt ? ` and gratuity (4.81% of basic) ${inr(gratuityAmt)}` : ''} are part of CTC but not paid monthly: gross = ${inr(gross)}`,
          `Deductions: your PF ${inr(employeePf)}, professional tax ${inr(pt)}, income tax (${o.regime} regime) ${inr(tax)}`,
          `In-hand = ${inr(gross)} − ${inr(employeePf + pt + tax)} = ${inr(inHand)} a year`,
        ],
        chart: { type: 'donut', items: [{ label: 'In-hand', value: inHand }, { label: 'Income tax', value: tax }, { label: 'PF (yours + employer)', value: employeePf + employerPf }, { label: 'Gratuity & prof. tax', value: gratuityAmt + pt }], format: 'money', center: { label: 'CTC', value: compactMoney(o.ctc, 'INR') } },
        table: table(['Component', 'Monthly', 'Yearly'], [
          ['Basic', inr(basic / 12), inr(basic)],
          ['HRA', inr(hra / 12), inr(hra)],
          ['Special allowance', inr(special / 12), inr(special)],
          ['Gross salary', inr(gross / 12), inr(gross)],
          ['Employer PF', inr(employerPf / 12), inr(employerPf)],
          ...(gratuityAmt ? [['Gratuity', inr(gratuityAmt / 12), inr(gratuityAmt)]] : []),
          ['CTC', inr(o.ctc / 12), inr(o.ctc)],
          ['− Employee PF', inr(employeePf / 12), inr(employeePf)],
          ['− Professional tax', inr(pt / 12), inr(pt)],
          ['− Income tax', inr(tax / 12), inr(tax)],
          ['In-hand salary', inr(inHand / 12), inr(inHand)],
        ]),
        note: 'Companies structure salaries differently (meal cards, LTA, flexible benefits). Use this as an estimate and check your offer letter.',
      };
    }
  ),

  'tds-calculator': defineProcessor(
    z.object({ type: z.enum(Object.keys(TDS_RULES) as [string, ...string[]]).optional().default('professional'), amount: n(0, 1e12, 'the amount'), pan: bool(true) }),
    (o) => {
      const rule = TDS_RULES[o.type];
      const applies = o.amount > rule.threshold || (o.type === 'property' && o.amount >= rule.threshold);
      const rate = o.pan ? rule.rate : Math.max(rule.rate, TDS_NO_PAN_RATE);
      const tds = applies ? (o.amount * rate) / 100 : 0;
      return {
        result: applies ? `TDS: ${inr(tds)} (${rate}%)` : 'No TDS - the amount is below the threshold',
        stats: { 'TDS to deduct': inr(tds), 'Rate': `${rate}%${!o.pan ? ' (no PAN)' : ''}`, 'Section': rule.section, 'Amount paid after TDS': inr(o.amount - tds), Threshold: rule.thresholdNote },
        steps: applies ? [`${rule.label}: section ${rule.section}, ${rate}%${rule.rateNote ? ` (${rule.rateNote.toLowerCase()})` : ''}`, `TDS = ${inr(o.amount)} × ${rate}% = ${inr(tds)}`] : [`Section ${rule.section} applies only above ${rule.thresholdNote}`],
        table: table(['Payment', 'Section', 'Rate', 'TDS applies above'], Object.values(TDS_RULES).map((r) => [r.label, r.section, `${r.rate}%`, r.thresholdNote])),
        note: `Rates for resident payees, ${TAX_YEAR}. Without a PAN, TDS is generally 20%. Lower-deduction certificates and Form 15G/15H can change this.`,
      };
    }
  ),

  'gratuity-calculator': defineProcessor(
    z.object({ salary: n(1, 1e9, 'your last monthly basic + DA'), years: n(0, 60, 'the years of service'), months: opt(0, 11), covered: bool(true) }),
    (o) => {
      const g = gratuity({ lastSalary: o.salary, years: Math.floor(o.years), months: o.months ?? 0, covered: o.covered });
      return {
        result: g.eligible ? `Gratuity: ${inr(g.amount)}` : 'Not yet eligible - gratuity needs 5 years of continuous service',
        stats: { Gratuity: inr(g.amount), 'Tax-free part': inr(g.taxFree), 'Taxable part': inr(g.amount - g.taxFree), 'Years counted': `${g.years}` },
        steps: [o.covered ? `Covered by the Gratuity Act: more than 6 months counts as a full year → ${g.years} years` : `Not covered: only completed years count → ${g.years} years`, `Gratuity = ${inr(o.salary)} × 15 × ${g.years} ÷ ${o.covered ? 26 : 30} = ${inr(g.amount)}`],
        ...(!g.eligible ? { note: 'Gratuity is paid after 5 years of continuous service (earlier only on death or disability).' } : g.amount > g.taxFree ? { note: 'Gratuity above ₹20 lakh is taxable for private-sector employees.' } : {}),
      };
    }
  ),

  'capital-gains-tax-calculator': defineProcessor(
    z.object({
      asset: z.enum(['equity', 'debt', 'property', 'gold']).optional().default('equity'),
      buy: n(0, 1e12, 'the purchase price'),
      sell: n(0, 1e12, 'the sale price'),
      costs: opt(0),
      monthsHeld: n(0, 1200, 'how long you held it'),
      slab: z.enum(['0', '5', '10', '15', '20', '25', '30']).optional().default('30'),
      boughtBefore: bool(false),
      buyYear: opt(2001, 2025),
      sellYear: opt(2001, 2025),
      exemptionUsed: opt(0, 125000),
    }),
    (o) => {
      const r = capitalGains({ asset: o.asset as AssetType, buy: o.buy, sell: o.sell, costs: o.costs, monthsHeld: o.monthsHeld, slabRatePct: Number(o.slab), boughtBefore2024July: o.boughtBefore, buyFy: o.buyYear, sellFy: o.sellYear, exemptionUsed: o.exemptionUsed });
      const kind = r.gain <= 0 ? 'Capital loss' : r.isLong ? 'Long-term capital gain' : 'Short-term capital gain';
      return {
        result: `${kind}: ${inr(Math.abs(r.gain))}; tax ${inr(r.total)}`,
        stats: { 'Tax payable': inr(r.total), [kind]: inr(Math.abs(r.gain)), 'Taxable gain': inr(r.taxableGain), 'Tax rate': `${r.rate}%${o.asset === 'debt' || (!r.isLong && o.asset !== 'equity') ? ' (your slab)' : ''}`, 'Cess (4%)': inr(r.cess) },
        steps: [
          `Gain = sale ${inr(o.sell)} − cost ${inr(o.buy)}${o.costs ? ` − expenses ${inr(o.costs)}` : ''} = ${inr(r.gain)}`,
          `Held ${o.monthsHeld} months → ${r.isLong ? 'long-term' : 'short-term'}${o.asset === 'debt' ? ' (debt funds: always slab rate)' : ''}`,
          ...(r.gain > 0 ? [`Tax = ${inr(r.taxableGain)} × ${r.rate}% = ${inr(r.tax)}, plus 4% cess = ${inr(r.total)}`] : []),
          ...(r.indexed ? [`With indexation (CII ${CII[o.buyYear!]} → ${CII[o.sellYear!]}): gain ${inr(r.indexed.gain)}, tax at 20% = ${inr(r.indexed.tax)}`] : []),
        ],
        note: [...r.notes, `${TAX_YEAR} rules for resident individuals on sales after 23 July 2024. Surcharge for very high incomes is not included.`].join(' '),
      };
    }
  ),

  // ---------- Retirement & goals ----------
  'retirement-calculator': defineProcessor(
    z.object({
      age: n(18, 80, 'your age'),
      retireAge: n(30, 85, 'the retirement age'),
      lifeExpectancy: n(50, 110, 'the life expectancy'),
      expenses: n(1, 1e9, 'your monthly expenses'),
      inflation: n(0, 20, 'inflation'),
      preReturn: n(0, 30, 'the return before retirement'),
      postReturn: n(0, 30, 'the return after retirement'),
      savings: opt(0),
      currency: currencyField,
    }),
    (o) => {
      if (o.retireAge <= o.age || o.lifeExpectancy <= o.retireAge) throw new ToolError('Ages must go in order: now < retirement < life expectancy', 'INVALID_INPUT');
      const m = mo(o.currency as Currency);
      const p = retirementPlan({ age: o.age, retireAge: o.retireAge, lifeExpectancy: o.lifeExpectancy, monthlyExpenses: o.expenses, inflationPct: o.inflation, preReturnPct: o.preReturn, postReturnPct: o.postReturn, savings: o.savings ?? 0 });
      return {
        result: `You need about ${m(p.corpus)} at ${o.retireAge}`,
        stats: { 'Retirement corpus needed': m(p.corpus), 'Monthly SIP needed': m(p.monthlySip), 'Monthly expenses at retirement': m(p.expenseAtRetirement), 'Your savings will grow to': m(p.savingsFuture), 'Shortfall to build': m(p.gap) },
        steps: [
          `Expenses at ${o.retireAge}: ${m(o.expenses)} × (1 + ${o.inflation}%)^${p.yearsToRetire} = ${m(p.expenseAtRetirement)} a month`,
          `Corpus to pay that, rising ${o.inflation}% a year, for ${p.yearsInRetirement} years while earning ${o.postReturn}%: ${m(p.corpus)}`,
          `Savings of ${m(o.savings ?? 0)} grow at ${o.preReturn}% to ${m(p.savingsFuture)}; the gap of ${m(p.gap)} needs a SIP of ${m(p.monthlySip)} a month`,
        ],
        chart: { type: 'donut', items: [{ label: 'From current savings', value: Math.min(p.savingsFuture, p.corpus) }, { label: 'To build', value: p.gap }], format: 'money', center: { label: 'Corpus', value: compactMoney(p.corpus, o.currency as Currency) } },
      };
    }
  ),

  'retirement-income-calculator': defineProcessor(
    z.object({ corpus: n(1, 1e13, 'your corpus'), years: n(1, 60, 'the years it must last'), rate: n(0, 30, 'the expected return'), inflation: n(0, 20, 'inflation'), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const rising = inflationLinkedIncome(o.corpus, o.years, o.rate, o.inflation);
      const level = annuityPayout(o.corpus, o.rate, o.years);
      return {
        result: `About ${m(rising)} a month, rising with inflation`,
        stats: { 'Monthly income (rising yearly)': m(rising), 'Monthly income (fixed)': m(level), 'Income in the final year': m(rising * (1 + o.inflation / 100) ** (o.years - 1)), 'Lasts for': `${o.years} years` },
        steps: [`A fixed income that uses up the corpus in ${o.years} years at ${o.rate}%: ${m(level)} a month`, `An income that rises ${o.inflation}% a year starts lower: ${m(rising)} a month, but keeps its buying power`],
        chart: { type: 'line', labels: Array.from({ length: Math.ceil(o.years) }, (_, y) => `Y${y + 1}`), series: [{ name: 'Rising income (monthly)', values: Array.from({ length: Math.ceil(o.years) }, (_, y) => rising * (1 + o.inflation / 100) ** y) }, { name: 'Fixed income (monthly)', values: Array.from({ length: Math.ceil(o.years) }, () => level) }], format: 'money' },
      };
    }
  ),

  'annuity-calculator': defineProcessor(
    z.object({ solve: z.enum(['payout', 'cost']).optional().default('payout'), amount: n(1, 1e13, 'the amount'), rate: n(0, 30, 'the interest rate'), years: n(1, 60, 'the number of years'), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      if (o.solve === 'payout') {
        const p = annuityPayout(o.amount, o.rate, o.years);
        return {
          result: `${m(p)} a month for ${o.years} years`,
          stats: { 'Monthly payout': m(p), 'Total received': m(p * o.years * 12), 'Interest earned': m(p * o.years * 12 - o.amount) },
          steps: [`Payout = PV × r ÷ (1 − (1 + r)^−n) with r = ${o.rate}% ÷ 12 and n = ${Math.round(o.years * 12)}`, `= ${m(p)} a month`],
          chart: { type: 'donut', items: [{ label: 'Your money back', value: o.amount }, { label: 'Interest', value: p * o.years * 12 - o.amount }], format: 'money' },
        };
      }
      const cost = annuityCost(o.amount, o.rate, o.years);
      return {
        result: `You need ${m(cost)} today`,
        stats: { 'Lump sum needed': m(cost), 'Total you will receive': m(o.amount * o.years * 12), 'Interest that pays for it': m(o.amount * o.years * 12 - cost) },
        steps: [`PV = payment × (1 − (1 + r)^−n) ÷ r = ${m(o.amount)} × ${((1 - (1 + o.rate / 1200) ** -(o.years * 12)) / (o.rate / 1200 || 1)).toFixed(2)} = ${m(cost)}`],
        chart: { type: 'donut', items: [{ label: 'Lump sum', value: cost }, { label: 'Interest', value: o.amount * o.years * 12 - cost }], format: 'money' },
      };
    }
  ),

  'safe-withdrawal-rate-calculator': defineProcessor(
    z.object({ corpus: n(1, 1e13, 'your corpus'), rate: n(0.5, 20, 'the withdrawal rate'), returnRate: n(0, 30, 'the expected return'), inflation: n(0, 20, 'inflation'), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const w = withdrawalPlan(o.corpus, o.rate, o.returnRate, o.inflation);
      const rows = w.rows.filter((_, k) => k < 50);
      return {
        result: w.lastsYears ? `At ${o.rate}%, the money lasts about ${w.lastsYears} years` : `At ${o.rate}%, the money lasts more than ${rows.length} years`,
        stats: { 'Lasts for': w.lastsYears ? `${w.lastsYears} years` : `${rows.length}+ years`, 'First-year income': m(w.firstYear), 'Monthly in year 1': m(w.firstYear / 12), 'Balance after 30 years': m(w.rows[29]?.balance ?? 0) },
        steps: [`Year 1 withdrawal: ${o.rate}% of ${m(o.corpus)} = ${m(w.firstYear)}`, `Each later year the withdrawal rises ${o.inflation}% while the rest earns ${o.returnRate}%`, w.lastsYears ? `The balance runs out in year ${w.lastsYears}` : 'The balance never runs out in the period shown'],
        chart: { type: 'line', labels: ['Start', ...rows.map((r) => `Y${r.year}`)], series: [{ name: 'Balance', values: [o.corpus, ...rows.map((r) => r.balance)] }], format: 'money' },
        table: table(['Year', 'Withdrawn', 'Balance at year end'], rows.map((r) => [r.year, m(r.withdrawal), m(r.balance)])),
      };
    }
  ),

  'fire-calculator': defineProcessor(
    z.object({ expenses: n(1, 1e10, 'your yearly expenses'), swr: n(1, 10, 'the withdrawal rate'), savings: opt(0), monthly: opt(0), rate: n(0, 30, 'the expected return'), age: opt(16, 90), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const target = o.expenses / (o.swr / 100);
      const yrs = yearsToTarget(o.savings ?? 0, o.monthly ?? 0, o.rate, target);
      return {
        result: `Your FIRE number: ${m(target)}`,
        stats: { 'FIRE number': m(target), 'Time to reach it': yrs === null ? 'Not within 80 years' : yrs === 0 ? 'Already there!' : months(Math.round(yrs * 12)), ...(o.age && yrs !== null ? { 'Age at FIRE': `${Math.floor(o.age + yrs)}` } : {}), Multiple: `${(100 / o.swr).toFixed(1)}× your yearly expenses`, 'Progress so far': pct(((o.savings ?? 0) / target) * 100, 1) },
        steps: [`FIRE number = yearly expenses ÷ withdrawal rate = ${m(o.expenses)} ÷ ${o.swr}% = ${m(target)}`, yrs === null ? 'At this saving rate the target is not reached within 80 years' : `Saving ${m(o.monthly ?? 0)} a month on top of ${m(o.savings ?? 0)} at ${o.rate}% reaches it in ${months(Math.round((yrs ?? 0) * 12))}`],
        chart: { type: 'donut', items: [{ label: 'Saved', value: Math.min(o.savings ?? 0, target) }, { label: 'Still to go', value: Math.max(0, target - (o.savings ?? 0)) }], format: 'money' },
        note: 'Use today\'s expenses and a return after inflation (for example 6-7% if you expect 12% with 5-6% inflation), so the FIRE number is in today\'s money.',
      };
    }
  ),

  'coast-fire-calculator': defineProcessor(
    z.object({ age: n(16, 80, 'your age'), retireAge: n(30, 90, 'the retirement age'), expenses: n(1, 1e10, 'your yearly expenses'), swr: n(1, 10, 'the withdrawal rate'), rate: n(0, 20, 'the real return'), savings: opt(0), currency: currencyField }),
    (o) => {
      if (o.retireAge <= o.age) throw new ToolError('The retirement age must be after your current age', 'INVALID_INPUT');
      const m = mo(o.currency as Currency);
      const target = o.expenses / (o.swr / 100);
      const coast = target / (1 + o.rate / 100) ** (o.retireAge - o.age);
      const reached = (o.savings ?? 0) >= coast;
      return {
        result: reached ? 'You have reached Coast FIRE' : `Coast FIRE number: ${m(coast)}`,
        stats: { 'Coast FIRE number today': m(coast), 'FIRE number at retirement': m(target), Status: reached ? '✓ Reached - you could stop saving for retirement' : `${m(coast - (o.savings ?? 0))} to go`, 'Your savings grow to': m((o.savings ?? 0) * (1 + o.rate / 100) ** (o.retireAge - o.age)) },
        steps: [`FIRE number = ${m(o.expenses)} ÷ ${o.swr}% = ${m(target)}`, `Coast number = FIRE number ÷ (1 + ${o.rate}%)^${o.retireAge - o.age} = ${m(coast)}`, 'With this much invested now, growth alone reaches the FIRE number by retirement'],
        chart: { type: 'donut', items: [{ label: 'Saved', value: Math.min(o.savings ?? 0, coast) }, { label: 'To reach Coast FIRE', value: Math.max(0, coast - (o.savings ?? 0)) }], format: 'money' },
      };
    }
  ),

  'financial-freedom-calculator': defineProcessor(
    z.object({ expenses: n(1, 1e9, 'your monthly expenses'), savings: opt(0), monthly: opt(0), rate: n(0, 30, 'the expected return'), inflation: n(0, 20, 'inflation'), age: opt(16, 90), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const real = ((1 + o.rate / 100) / (1 + o.inflation / 100) - 1) * 100;
      if (real <= 0) throw new ToolError('The return must be higher than inflation for your money to support you indefinitely', 'INVALID_INPUT');
      // Corpus whose real return alone covers expenses, in today's money
      const target = (o.expenses * 12) / (real / 100);
      const yrs = yearsToTarget(o.savings ?? 0, o.monthly ?? 0, real, target);
      return {
        result: `Financial freedom at ${m(target)} (today's money)`,
        stats: { 'Freedom number (today\'s money)': m(target), 'Time to reach it': yrs === null ? 'Not within 80 years' : yrs === 0 ? 'Already there!' : months(Math.round(yrs * 12)), ...(o.age && yrs !== null ? { 'Age': `${Math.floor(o.age + yrs)}` } : {}), 'Real return': pct(real) },
        steps: [`Real return = (1 + ${o.rate}%) ÷ (1 + ${o.inflation}%) − 1 = ${pct(real)}`, `Freedom number = yearly expenses ÷ real return = ${m(o.expenses * 12)} ÷ ${pct(real)} = ${m(target)}`, 'At this size, the returns above inflation pay your expenses and the capital is never used up'],
        chart: { type: 'donut', items: [{ label: 'Saved', value: Math.min(o.savings ?? 0, target) }, { label: 'Still to go', value: Math.max(0, target - (o.savings ?? 0)) }], format: 'money' },
      };
    }
  ),

  'child-education-calculator': defineProcessor(
    z.object({ cost: n(1, 1e11, "today's cost"), years: n(1, 25, 'the years until it is needed'), inflation: n(0, 20, 'education inflation'), rate: n(0, 30, 'the expected return'), savings: opt(0), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const future = o.cost * (1 + o.inflation / 100) ** o.years;
      const grown = (o.savings ?? 0) * (1 + o.rate / 100) ** o.years;
      const gap = Math.max(0, future - grown);
      const monthly = sipForTarget(gap, o.rate, o.years);
      const lump = gap / (1 + o.rate / 100) ** o.years;
      return {
        result: `Save ${m(monthly)} a month for a ${m(future)} goal`,
        stats: { 'Monthly SIP needed': m(monthly), 'Cost when needed': m(future), 'Or invest once today': m(lump), 'Savings will grow to': m(grown) },
        steps: [`Future cost = ${m(o.cost)} × (1 + ${o.inflation}%)^${o.years} = ${m(future)}`, `Existing savings grow to ${m(grown)}, leaving ${m(gap)}`, `SIP that reaches ${m(gap)} in ${o.years} years at ${o.rate}%: ${m(monthly)} a month`],
        chart: { type: 'bar', labels: ['Cost today', 'Cost when needed'], series: [{ name: 'Cost', values: [o.cost, future] }], format: 'money' },
      };
    }
  ),

  'wealth-growth-calculator': defineProcessor(
    z.object({ current: opt(0), monthly: opt(0), stepUp: opt(0, 50), rate: n(0, 30, 'the expected return'), years: n(1, 50, 'the years'), inflation: opt(0, 20), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const s = sip(o.monthly ?? 0, o.rate, o.years, { stepUpPct: o.stepUp ?? 0 });
      const lump = (o.current ?? 0) * (1 + o.rate / 100) ** o.years;
      const total = s.value + lump;
      const invested = s.invested + (o.current ?? 0);
      const real = o.inflation ? total / (1 + o.inflation / 100) ** o.years : null;
      return {
        result: `Your wealth could grow to ${m(total)}`,
        stats: { 'Projected wealth': m(total), 'Total invested': m(invested), 'Growth': m(total - invested), ...(real !== null ? { "In today's money": m(real) } : {}) },
        steps: [`Current investments: ${m(o.current ?? 0)} × (1 + ${o.rate}%)^${o.years} = ${m(lump)}`, `Monthly investing${o.stepUp ? ` (rising ${o.stepUp}% a year)` : ''}: ${m(s.value)}`, `Total: ${m(total)}`],
        chart: { type: 'bar', labels: s.rows.map((r) => `Y${r.year}`), series: [{ name: 'Invested', values: s.rows.map((r) => r.invested + (o.current ?? 0)) }, { name: 'Growth', values: s.rows.map((r) => r.value - r.invested + (o.current ?? 0) * ((1 + o.rate / 100) ** r.year - 1)) }], stacked: true, format: 'money' },
      };
    }
  ),

  'asset-allocation-calculator': defineProcessor(
    z.object({ age: n(16, 100, 'your age'), risk: z.enum(['conservative', 'moderate', 'aggressive']).optional().default('moderate'), amount: opt(0), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const base = { conservative: 100, moderate: 110, aggressive: 120 }[o.risk];
      const equity = Math.min(90, Math.max(10, base - o.age));
      const gold = o.risk === 'aggressive' ? 5 : 10;
      const debt = 100 - equity - gold;
      const amt = o.amount ?? 0;
      return {
        result: `Equity ${equity}% · Debt ${debt}% · Gold ${gold}%`,
        stats: { 'Equity (shares, equity funds)': `${equity}%${amt ? ` - ${m((amt * equity) / 100)}` : ''}`, 'Debt (FDs, bonds, PPF, debt funds)': `${debt}%${amt ? ` - ${m((amt * debt) / 100)}` : ''}`, 'Gold': `${gold}%${amt ? ` - ${m((amt * gold) / 100)}` : ''}` },
        steps: [`Rule of thumb: equity % = ${base} − age (${o.risk}), kept between 10% and 90%: ${base} − ${o.age} = ${equity}%`, `Gold ${gold}% for diversification; the rest (${debt}%) in debt for stability`],
        chart: { type: 'donut', items: [{ label: 'Equity', value: equity }, { label: 'Debt', value: debt }, { label: 'Gold', value: gold }], format: 'percent' },
        note: 'A starting point, not personal advice. Your goals, time horizon and other assets (like a home or EPF) matter too.',
      };
    }
  ),

  // ---------- Personal finance ----------
  'budget-calculator': defineProcessor(
    z.object({ income: n(1, 1e10, 'your monthly take-home pay'), needsPct: n(0, 100, 'the needs share'), wantsPct: n(0, 100, 'the wants share'), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const savingsPct = 100 - o.needsPct - o.wantsPct;
      if (savingsPct < 0) throw new ToolError('Needs and wants add up to more than 100%', 'INVALID_INPUT');
      return {
        result: `Needs ${m((o.income * o.needsPct) / 100)} · Wants ${m((o.income * o.wantsPct) / 100)} · Savings ${m((o.income * savingsPct) / 100)}`,
        stats: { [`Savings & debt repayment (${savingsPct}%)`]: m((o.income * savingsPct) / 100), [`Needs (${o.needsPct}%)`]: m((o.income * o.needsPct) / 100), [`Wants (${o.wantsPct}%)`]: m((o.income * o.wantsPct) / 100), 'Savings in a year': m((o.income * savingsPct * 12) / 100) },
        steps: [`Needs: ${m(o.income)} × ${o.needsPct}% - rent, groceries, bills, EMIs, insurance`, `Wants: ${m(o.income)} × ${o.wantsPct}% - eating out, shopping, trips`, `Savings: ${m(o.income)} × ${savingsPct}% - investments, emergency fund, extra loan payments`],
        chart: { type: 'donut', items: [{ label: 'Needs', value: o.needsPct }, { label: 'Wants', value: o.wantsPct }, { label: 'Savings', value: savingsPct }], format: 'percent' },
      };
    }
  ),

  'emergency-fund-calculator': defineProcessor(
    z.object({ expenses: n(1, 1e9, 'your monthly essential expenses'), monthsCover: n(1, 24, 'the months of cover'), saved: opt(0), monthly: opt(0), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const target = o.expenses * o.monthsCover;
      const gap = Math.max(0, target - (o.saved ?? 0));
      const time = o.monthly ? Math.ceil(gap / o.monthly) : null;
      return {
        result: `Emergency fund target: ${m(target)}`,
        stats: { 'Emergency fund target': m(target), 'Still to save': m(gap), ...(time !== null ? { 'Time to build it': gap ? months(time) : 'Done!' } : {}), 'Covers': `${o.monthsCover} months of expenses` },
        steps: [`Target = ${m(o.expenses)} × ${o.monthsCover} months = ${m(target)}`, ...(o.saved ? [`Minus what you have: ${m(target)} − ${m(o.saved)} = ${m(gap)}`] : []), ...(time ? [`Saving ${m(o.monthly!)} a month: ${months(time)}`] : [])],
        chart: { type: 'donut', items: [{ label: 'Saved', value: Math.min(o.saved ?? 0, target) }, { label: 'Still to save', value: gap }], format: 'money' },
      };
    }
  ),

  'savings-calculator': defineProcessor(
    z.object({ income: n(1, 1e10, 'your monthly income'), expenses: n(0, 1e10, 'your monthly expenses'), rate: opt(0, 30), years: opt(1, 50), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const saving = o.income - o.expenses;
      const rate = (saving / o.income) * 100;
      const yrs = o.years ?? 10;
      const grow = saving > 0 ? sip(saving, o.rate ?? 7, yrs) : null;
      return {
        result: saving >= 0 ? `You save ${m(saving)} a month (${pct(rate, 1)})` : `You overspend by ${m(-saving)} a month`,
        stats: { 'Monthly savings': m(saving), 'Savings rate': pct(rate, 1), 'Yearly savings': m(saving * 12), ...(grow ? { [`Invested for ${yrs} years at ${o.rate ?? 7}%`]: m(grow.value) } : {}) },
        steps: [`Savings = income − expenses = ${m(o.income)} − ${m(o.expenses)} = ${m(saving)}`, `Savings rate = ${m(saving)} ÷ ${m(o.income)} = ${pct(rate, 1)}`],
        ...(grow ? { chart: { type: 'bar' as const, labels: grow.rows.map((r) => `Y${r.year}`), series: [{ name: 'Saved', values: grow.rows.map((r) => r.invested) }, { name: 'Growth', values: grow.rows.map((r) => r.value - r.invested) }], stacked: true, format: 'money' as const } } : {}),
        note: rate < 20 && saving >= 0 ? 'A savings rate of 20% or more is a common goal. Trimming a few "wants" usually gets you there.' : undefined,
      };
    }
  ),

  'net-worth-calculator': defineProcessor(
    z.object({
      cash: opt(0), investments: opt(0), retirement: opt(0), property: opt(0), vehicles: opt(0), otherAssets: opt(0),
      homeLoan: opt(0), otherLoans: opt(0), cards: opt(0), otherDebts: opt(0),
      currency: currencyField,
    }),
    (o) => {
      const m = mo(o.currency as Currency);
      const assets: [string, number][] = [['Cash & bank', o.cash ?? 0], ['Investments', o.investments ?? 0], ['Retirement (EPF, PPF, NPS)', o.retirement ?? 0], ['Property', o.property ?? 0], ['Vehicles', o.vehicles ?? 0], ['Other assets', o.otherAssets ?? 0]];
      const debts: [string, number][] = [['Home loan', o.homeLoan ?? 0], ['Other loans', o.otherLoans ?? 0], ['Credit cards', o.cards ?? 0], ['Other debts', o.otherDebts ?? 0]];
      const a = assets.reduce((s, [, v]) => s + v, 0);
      const d = debts.reduce((s, [, v]) => s + v, 0);
      const liquid = (o.cash ?? 0) + (o.investments ?? 0);
      return {
        result: `Net worth: ${m(a - d)}`,
        stats: { 'Net worth': m(a - d), 'Total assets': m(a), 'Total liabilities': m(d), 'Debt-to-asset ratio': a ? pct((d / a) * 100, 1) : '—', 'Liquid assets': m(liquid) },
        steps: [`Assets: ${assets.filter(([, v]) => v).map(([k, v]) => `${k} ${m(v)}`).join(' + ') || '0'} = ${m(a)}`, `Liabilities: ${debts.filter(([, v]) => v).map(([k, v]) => `${k} ${m(v)}`).join(' + ') || '0'} = ${m(d)}`, `Net worth = ${m(a)} − ${m(d)} = ${m(a - d)}`],
        chart: { type: 'donut', items: assets.filter(([, v]) => v > 0).map(([label, value]) => ({ label, value })), format: 'money', center: { label: 'Net worth', value: compactMoney(a - d, o.currency as Currency) } },
        table: table(['Item', 'Amount'], [...assets.filter(([, v]) => v).map(([k, v]) => [k, m(v)]), ...debts.filter(([, v]) => v).map(([k, v]) => [`− ${k}`, m(v)]), ['Net worth', m(a - d)]]),
      };
    }
  ),

  'savings-goal-calculator': defineProcessor(
    z.object({ goal: n(1, 1e13, 'your goal'), years: n(0.25, 50, 'the time'), rate: opt(0, 30), saved: opt(0), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const r = o.rate ?? 0;
      const grown = (o.saved ?? 0) * (1 + r / 100) ** o.years;
      const gap = Math.max(0, o.goal - grown);
      const monthly = sipForTarget(gap, r, o.years);
      return {
        result: `Save ${m(monthly)} a month`,
        stats: { 'Monthly saving needed': m(monthly), 'Total you will put in': m(monthly * Math.round(o.years * 12) + (o.saved ?? 0)), 'Growth earned': m(Math.max(0, o.goal - monthly * Math.round(o.years * 12) - (o.saved ?? 0))), 'Current savings grow to': m(grown) },
        steps: [`Current savings ${m(o.saved ?? 0)} grow to ${m(grown)} at ${r}%`, `Still needed: ${m(o.goal)} − ${m(grown)} = ${m(gap)}`, `Monthly saving at ${r}% for ${o.years} years: ${m(monthly)}`],
        chart: { type: 'donut', items: [{ label: 'Your savings', value: monthly * Math.round(o.years * 12) + (o.saved ?? 0) }, { label: 'Growth', value: Math.max(0, o.goal - monthly * Math.round(o.years * 12) - (o.saved ?? 0)) }], format: 'money' },
      };
    }
  ),

  'debt-payoff-calculator': defineProcessor(
    z.object({ debts: optionalText(), budget: n(1, 1e10, 'your monthly budget'), currency: currencyField }),
    (o) => {
      const m = mo(o.currency as Currency);
      const debts = o.debts
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .map((line, k) => {
          const parts = line.split(',').map((s) => s.trim());
          const nums = parts.slice(-3).map((s) => Number(s.replace(/[%₹$€£\s]/g, '').replace(/,/g, '')));
          if (parts.length < 4 || nums.some((v) => !Number.isFinite(v) || v < 0)) throw new ToolError(`Line ${k + 1}: write "name, balance, interest %, minimum payment"`, 'INVALID_LINE');
          return { name: parts.slice(0, -3).join(',') || `Debt ${k + 1}`, balance: nums[0], ratePct: nums[1], minPayment: nums[2] };
        });
      if (!debts.length) throw new ToolError('Enter each debt on its own line', 'MISSING_INPUT');
      const a = debtPayoff(debts, o.budget, 'avalanche');
      const s = debtPayoff(debts, o.budget, 'snowball');
      if (!a || !s) throw new ToolError(`Your budget must cover the minimum payments (${m(debts.reduce((x, d) => x + d.minPayment, 0))})`, 'BUDGET_TOO_LOW');
      if (!a.finished) throw new ToolError('At this budget the debts are never repaid - the interest is too high. Increase the monthly budget.', 'NEVER');
      return {
        result: `Debt-free in ${months(a.months)} (avalanche)`,
        stats: { 'Debt-free in (avalanche)': months(a.months), 'Interest (avalanche)': m(a.interest), 'Debt-free in (snowball)': months(s.months), 'Interest (snowball)': m(s.interest), 'Avalanche saves': m(s.interest - a.interest) },
        steps: ['Pay the minimum on every debt each month, and put everything left on one debt:', 'Avalanche: the highest interest rate first (cheapest overall). Snowball: the smallest balance first (quick wins).', 'When a debt is cleared, its payment rolls over to the next one'],
        table: table(['Avalanche order', 'Cleared after', 'Snowball order', 'Cleared after (snowball)'], a.paidOff.map((p, k) => [p.name, months(p.month), s.paidOff[k]?.name ?? '', s.paidOff[k] ? months(s.paidOff[k].month) : ''])),
        chart: { type: 'bar', labels: ['Avalanche', 'Snowball'], series: [{ name: 'Total interest', values: [a.interest, s.interest] }], format: 'money' },
      };
    }
  ),

  // ---------- Insurance ----------
  'term-insurance-calculator': defineProcessor(
    z.object({
      income: n(1, 1e11, 'your yearly income'),
      age: n(18, 70, 'your age'),
      retireAge: n(30, 75, 'the retirement age'),
      personalPct: n(0, 80, 'your own expenses share'),
      growth: opt(0, 20),
      discount: opt(0, 20),
      liabilities: opt(0),
      goals: opt(0),
      existingCover: opt(0),
      savings: opt(0),
      currency: currencyField,
    }),
    (o) => {
      if (o.retireAge <= o.age) throw new ToolError('The retirement age must be after your current age', 'INVALID_INPUT');
      const m = mo(o.currency as Currency);
      const l = lifeCover({ annualIncome: o.income, personalExpensePct: o.personalPct, age: o.age, retireAge: o.retireAge, incomeGrowthPct: o.growth ?? 0, discountPct: o.discount ?? 0, liabilities: o.liabilities ?? 0, goals: o.goals ?? 0, existingCover: o.existingCover ?? 0, savings: o.savings ?? 0 });
      return {
        result: `Recommended cover: ${m(Math.ceil(l.recommended / 100000) * 100000)}`,
        stats: { 'Recommended term cover': m(Math.ceil(l.recommended / 100000) * 100000), 'Value of income to replace': m(l.incomeValue), 'Plus loans and goals': m((o.liabilities ?? 0) + (o.goals ?? 0)), 'Minus existing cover and savings': m((o.existingCover ?? 0) + (o.savings ?? 0)), 'As a multiple of income': `${(l.recommended / o.income).toFixed(1)}×` },
        steps: [`Income your family would lose each year: ${m(o.income)} × (1 − ${o.personalPct}% you spend on yourself) = ${m(o.income * (1 - o.personalPct / 100))}`, `Over ${l.years} working years${o.growth ? `, rising ${o.growth}%` : ''}${o.discount ? `, discounted at ${o.discount}%` : ''}: ${m(l.incomeValue)}`, `+ loans ${m(o.liabilities ?? 0)} + goals ${m(o.goals ?? 0)} − existing cover ${m(o.existingCover ?? 0)} − savings ${m(o.savings ?? 0)} = ${m(l.recommended)}`],
        chart: { type: 'donut', items: [{ label: 'Income replacement', value: l.incomeValue }, { label: 'Loans', value: o.liabilities ?? 0 }, { label: 'Goals', value: o.goals ?? 0 }], format: 'money' },
        note: 'A common shortcut is 10-15 times your yearly income. Term insurance is the cheapest way to buy this cover.',
      };
    }
  ),

  'ulip-calculator': defineProcessor(
    z.object({ premium: n(1, 1e10, 'the yearly premium'), payYears: n(1, 40, 'the premium paying term'), termYears: n(5, 50, 'the policy term'), rate: n(0, 30, 'the expected return'), allocation: n(0, 50, 'the allocation charge'), fmc: n(0, 5, 'the fund management charge'), other: n(0, 30, 'other charges') }),
    (o) => {
      if (o.termYears < o.payYears) throw new ToolError('The policy term cannot be shorter than the paying term', 'INVALID_INPUT');
      const u = ulip({ premium: o.premium, payYears: o.payYears, termYears: o.termYears, returnPct: o.rate, allocationChargePct: o.allocation, fmcPct: o.fmc, otherChargesPct: o.other });
      const withoutCharges = ulip({ premium: o.premium, payYears: o.payYears, termYears: o.termYears, returnPct: o.rate, allocationChargePct: 0, fmcPct: 0, otherChargesPct: 0 }).fund;
      return {
        result: `Fund value at maturity: ${inr(u.fund)}`,
        stats: { 'Fund value at maturity': inr(u.fund), 'Premiums paid': inr(u.paid), 'Net yearly return after charges': pct(u.netReturn), 'Charges over the term': inr(u.charges), 'Lost to charges vs. no charges': inr(withoutCharges - u.fund) },
        steps: [`Each paying year, ${inr(o.premium)} minus allocation (year 1: ${o.allocation}%) and other charges (${o.other}%) is invested`, `The fund grows ${o.rate}% a year, less a ${o.fmc}% fund management charge`, `Net effect: your premiums earn ${pct(u.netReturn)} a year instead of ${o.rate}%`],
        chart: { type: 'line', labels: u.rows.map((r) => `Y${r.year}`), series: [{ name: 'Fund value', values: u.rows.map((r) => r.fund) }, { name: 'Premiums paid', values: u.rows.map((r) => r.paid) }], format: 'money' },
        table: table(['Year', 'Premiums paid', 'Charges so far', 'Fund value'], u.rows.map((r) => [r.year, inr(r.paid), inr(r.charges), inr(r.fund)])),
        note: 'Charges differ by policy - check the benefit illustration in your policy document. ULIPs have a 5-year lock-in.',
      };
    }
  ),
};

