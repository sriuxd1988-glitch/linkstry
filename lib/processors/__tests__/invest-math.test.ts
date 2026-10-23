import { describe, expect, it } from 'vitest';
import { apy, cagr, compoundYearly, epf, expenseRatioImpact, fixedDeposit, inflation, kvpMonthsToDouble, lumpsum, nps, ppf, recurringDeposit, regularIncome, sharesForTarget, sip, sipFormula, ssy, stockAverage, swp, xirr } from '@/lib/invest-math';

const round = (n: number) => Math.round(n);

describe('Investing maths', () => {
  it('matches the standard SIP figures', () => {
    // 5,000 a month, 12%, 10 years: the AMC/Groww convention and the compounded-rate convention
    expect(round(sip(5000, 12, 10).value)).toBe(1161695);
    expect(round(sip(5000, 12, 10, { mode: 'effective' }).value)).toBe(1120179);
    expect(sip(5000, 12, 10).invested).toBe(600000);
    expect(round(sipFormula(5000, 0.01, 120))).toBe(1161695);
    expect(sip(5000, 12, 10).rows).toHaveLength(10);
    expect(sip(1000, 0, 1).value).toBe(12000);
  });

  it('steps up the SIP each year', () => {
    const s = sip(10000, 12, 2, { stepUpPct: 10 });
    expect(s.invested).toBe(120000 + 132000);
    expect(s.lastInstalment).toBeCloseTo(11000);
    expect(s.value).toBeGreaterThan(sip(10000, 12, 2).value);
  });

  it('grows a lump sum and measures CAGR', () => {
    expect(round(lumpsum(100000, 12, 10).value)).toBe(310585);
    expect(cagr(100, 200, 5)).toBeCloseTo(14.87, 2);
    expect(cagr(0, 200, 5)).toBeNaN();
  });

  it('runs a withdrawal plan until the money lasts or runs out', () => {
    const lasting = swp(1000000, 5000, 8, 10);
    expect(lasting.lastsMonths).toBeNull();
    expect(lasting.withdrawn).toBe(600000);
    expect(lasting.balance).toBeGreaterThan(1000000);
    const short = swp(100000, 10000, 0, 2);
    expect(short.lastsMonths).toBe(10);
    expect(short.withdrawn).toBe(100000);
  });

  it('solves XIRR for dated cash flows', () => {
    expect(xirr([{ date: new Date('2020-01-01'), amount: -10000 }, { date: new Date('2021-12-31'), amount: 12100 }])).toBeCloseTo(10, 1);
    const monthly = Array.from({ length: 12 }, (_, k) => ({ date: new Date(2024, k, 1), amount: -1000 }));
    const r = xirr([...monthly, { date: new Date(2025, 0, 1), amount: 13000 }]);
    expect(r).toBeGreaterThan(14);
    expect(r).toBeLessThan(16);
    expect(xirr([{ date: new Date('2020-01-01'), amount: -100 }])).toBeNaN();
  });

  it('measures inflation, expense ratios and stock averages', () => {
    expect(round(inflation(100000, 6, 10).futureCost)).toBe(179085);
    expect(round(inflation(100000, 6, 10).purchasingPower)).toBe(55839);
    const e = expenseRatioImpact(100000, 12, 20, 0.5, 1.5);
    expect(round(e.a)).toBe(round(lumpsum(100000, 11.5, 20).value));
    expect(round(e.difference)).toBe(round(lumpsum(100000, 11.5, 20).value - lumpsum(100000, 10.5, 20).value));
    expect(stockAverage([{ qty: 10, price: 100 }, { qty: 10, price: 80 }])).toEqual({ qty: 20, cost: 1800, average: 90 });
    expect(sharesForTarget(20, 90, 70, 80)).toBe(20);
    expect(sharesForTarget(20, 90, 100, 80)).toBeNull();
  });
});

describe('Indian savings schemes', () => {
  it('fixed and recurring deposits', () => {
    expect(round(fixedDeposit(100000, 7, 5, 4).value)).toBe(141478);
    expect(fixedDeposit(100000, 7, 1, 4).effectiveYield).toBeCloseTo(7.186, 2);
    // India Post 5-year RD, 1,000 a month at 6.7%
    expect(round(recurringDeposit(1000, 6.7, 60).value)).toBe(71366);
  });

  it('PPF, SSY, NSC and KVP', () => {
    expect(round(ppf(150000, 7.1).value)).toBe(4068209);
    expect(ppf(150000, 7.1).invested).toBe(2250000);
    const s = ssy(150000, 8.2);
    expect(s.invested).toBe(2250000);
    expect(s.rows).toHaveLength(21);
    expect(round(s.value)).toBe(7182119);
    expect(compoundYearly(1000, 7.7, 5).value).toBeCloseTo(1449.03, 2);
    expect(kvpMonthsToDouble(7.5)).toBe(115);
  });

  it('regular income schemes', () => {
    expect(regularIncome(3000000, 8.2, 5, 4)).toEqual({ payout: 61500, yearly: 246000, total: 1230000, payments: 20 });
    expect(regularIncome(900000, 7.4, 5, 12).payout).toBe(5550);
  });

  it('EPF splits the employer share around the pension cap', () => {
    const e = epf({ basic: 15000, age: 59, retireAge: 60, salaryGrowthPct: 0, annualPct: 0 });
    expect(e.employeeTotal).toBe(21600);
    expect(e.employerTotal).toBeCloseTo((1800 - 1249.5) * 12, 6);
    const high = epf({ basic: 50000, age: 59, retireAge: 60, salaryGrowthPct: 0, annualPct: 0 });
    expect(high.employerTotal).toBeCloseTo((6000 - 1249.5) * 12, 6);
    expect(epf({ basic: 30000, age: 30, retireAge: 58, salaryGrowthPct: 5, annualPct: 8.25 }).rows).toHaveLength(28);
  });

  it('NPS splits the corpus into lump sum and pension', () => {
    const n = nps({ monthly: 5000, age: 30, annualPct: 10, annuityPct: 40, annuityRatePct: 6 });
    expect(n.years).toBe(30);
    expect(n.annuityCorpus).toBeCloseTo(n.value * 0.4, 6);
    expect(n.monthlyPension).toBeCloseTo((n.value * 0.4 * 0.06) / 12, 6);
  });

  it('APY follows the official contribution chart', () => {
    expect(apy(18, 1000)).toEqual({ monthly: 42, years: 42, totalPaid: 42 * 12 * 42, corpus: 170000 });
    expect(apy(40, 5000)?.monthly).toBe(1454);
    expect(apy(30, 3000)?.monthly).toBe(347);
    expect(apy(41, 1000)).toBeNull();
  });
});

import { processors as invest } from '@/lib/processors/modules/invest';
import { run, fail } from './helpers';

describe('Investment calculators', () => {
  it('SIP in rupees with steps, chart and yearly table', async () => {
    const out = await run(invest, 'sip-calculator', { monthly: 5000, rate: 12, years: 10, currency: 'INR' });
    expect(out.stats['Maturity value']).toBe('₹11,61,695.38');
    expect(out.stats['Invested amount']).toBe('₹6,00,000.00');
    expect(out.steps[2]).toContain('₹11,61,695.38');
    expect(out.chart.series.map((s: { name: string }) => s.name)).toEqual(['Invested', 'Returns']);
    expect(out.table.rows).toHaveLength(10);
  });

  it('SWP says when the money runs out', async () => {
    const out = await run(invest, 'swp-calculator', { corpus: 5000000, withdrawal: 50000, rate: 8, years: 30, currency: 'INR' });
    expect(out.stats['Money runs out after']).toBe('13 years 8 months');
    expect(out.note).toMatch(/larger than the returns/);
  });

  it('XIRR reads dated lines and rejects bad ones', async () => {
    const out = await run(invest, 'xirr-calculator', { flows: '2022-01-10, -50000\n10/03/2023, -30000\n2025-01-10, 1,00,000', currency: 'INR' });
    expect(out.stats.XIRR).toMatch(/^9\.\d+%$/);
    expect(await fail(invest, 'xirr-calculator', { flows: '2022-01-10, -50000' })).toMatch(/at least two/);
    expect(await fail(invest, 'xirr-calculator', { flows: 'yesterday, 5' })).toMatch(/Line 1/);
  });

  it('stock average with a target', async () => {
    const out = await run(invest, 'stock-average-calculator', { lots: '50, 240', price: 180, target: 200, currency: 'INR' });
    expect(out.stats['Average buy price']).toBe('₹240.00');
    expect(out.stats['To average ₹200.00']).toBe('Buy 100 more at ₹180.00 (₹18,000.00)');
  });

  it('scheme limits and rules', async () => {
    expect(await fail(invest, 'ppf-calculator', { yearly: 200000, rate: 7.1 })).toMatch(/at most 1,50,000/);
    expect(await fail(invest, 'scss-calculator', { amount: 1500500, rate: 8.2 })).toMatch(/multiples of ₹1,000/);
    expect(await fail(invest, 'pomis-calculator', { amount: 1200000, rate: 7.4, account: 'single' })).toMatch(/at most ₹9,00,000/);
    expect(await fail(invest, 'apy-calculator', { age: 45 })).toMatch(/at most 40/);
    const apyOut = await run(invest, 'apy-calculator', { age: 25, pension: '5000' });
    expect(apyOut.stats['Monthly contribution']).toBe('₹376');
    expect((await run(invest, 'kvp-calculator', { amount: 100000, rate: 7.5 })).stats['Matures in']).toBe('9 years 7 months');
    expect((await run(invest, 'pomis-calculator', { amount: 900000, rate: 7.4 })).stats['Monthly income']).toBe('₹5,550.00');
  });

  it('FD payout and cumulative modes', async () => {
    const cum = await run(invest, 'fd-calculator', { amount: 100000, rate: 7, years: 5, currency: 'INR' });
    expect(cum.stats['Maturity amount']).toBe('₹1,41,477.82');
    const monthly = await run(invest, 'fd-calculator', { amount: 1000000, rate: 7, years: 5, payout: 'monthly', currency: 'INR' });
    expect(monthly.stats.Payments).toBe(60);
    expect(await fail(invest, 'fd-calculator', { amount: 1000, rate: 7, years: 0, months: 0 })).toMatch(/deposit period/);
  });
});
