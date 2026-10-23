import { describe, expect, it } from 'vitest';
import { emi } from '@/lib/emi';
import {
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
  homeAffordability,
  irr,
  loanForEmi,
  loanMonths,
  loanRate,
  npv,
  payback,
  presentValue,
  rentalProperty,
  solveTvm,
} from '@/lib/tvm-math';

describe('Time value of money', () => {
  it('solves for each variable', () => {
    expect(solveTvm('fv', { n: 10, i: 0.05, pv: -1000, pmt: -100, due: 0 })).toBeCloseTo(2886.68, 2);
    const pmt = solveTvm('pmt', { n: 12, i: 0.01, pv: 100000, fv: 0, due: 0 })!;
    expect(pmt).toBeCloseTo(-8884.88, 2);
    expect(solveTvm('n', { i: 0.01, pv: 100000, pmt, fv: 0, due: 0 })).toBeCloseTo(12, 6);
    expect(solveTvm('i', { n: 12, pv: 100000, pmt, fv: 0, due: 0 })).toBeCloseTo(0.01, 8);
    expect(solveTvm('pv', { n: 10, i: 0.05, pmt: 0, fv: 1000, due: 0 })).toBeCloseTo(-613.91, 2);
    expect(presentValue(1000, 0, 0.05, 10)).toBeCloseTo(613.91, 2);
  });
});

describe('Loans', () => {
  it('finds tenure, rate and amount from an EMI', () => {
    const p = emi(500000, 9, 60);
    expect(loanMonths(500000, 9, p)).toBeCloseTo(60, 6);
    expect(loanRate(500000, p, 60)).toBeCloseTo(9, 6);
    expect(loanForEmi(p, 9, 60)).toBeCloseTo(500000, 4);
    expect(loanMonths(500000, 12, 4000)).toBeNull();
  });

  it('works out APR with fees', () => {
    const a = apr({ principal: 500000, annualPct: 10, months: 36, fees: 10000 });
    expect(emi(490000, a.apr!, 36)).toBeCloseTo(a.payment, 4);
    expect(a.apr!).toBeGreaterThan(11);
    expect(a.effectiveRate).toBeCloseTo(10.47, 2);
  });

  it('pays off credit cards with GST on interest', () => {
    const fixed = cardPayoff({ balance: 100000, monthlyPct: 3.5, payment: 10000, gstPct: 18 });
    expect(fixed.months).toBe(14);
    const pay = cardPaymentFor(100000, 3.5, 18, 12);
    expect(cardPayoff({ balance: 100000, monthlyPct: 3.5, payment: pay, gstPct: 18 }).months).toBe(12);
    const minimum = cardPayoff({ balance: 100000, monthlyPct: 3.5, payment: 0, gstPct: 18, minPct: 5, minFloor: 200 });
    expect(minimum.months).toBeGreaterThan(100);
    expect(minimum.interest).toBeGreaterThan(fixed.interest * 5);
  });

  it('costs each debt and an education loan', () => {
    expect(debtCost({ name: 'x', balance: 100000, ratePct: 12, payment: 100 })).toBeNull();
    expect(debtCost({ name: 'x', balance: 120000, ratePct: 0, payment: 10000 })).toMatchObject({ months: 12, interest: 0 });
    const e = educationLoan({ principal: 1000000, annualPct: 10, studyYears: 2, graceMonths: 12, repayYears: 10, payInterest: false, taxSlabPct: 30 });
    expect(e.moratorium).toBe(36);
    expect(e.moratoriumInterest).toBeCloseTo(300000, 6);
    expect(e.payment).toBeCloseTo(emi(1300000, 10, 120), 6);
  });
});

describe('Investing', () => {
  it('prices bonds and finds their yield', () => {
    expect(bondPrice({ face: 1000, couponPct: 8, years: 10, freq: 1, yieldPct: 8 }).price).toBeCloseTo(1000, 6);
    expect(bondPrice({ face: 1000, couponPct: 8, years: 10, freq: 1, yieldPct: 10 }).price).toBeCloseTo(877.11, 2);
    expect(bondYield({ face: 1000, couponPct: 8, years: 10, freq: 1, price: 877.11 })).toBeCloseTo(10, 3);
  });

  it('averages returns and values cash flows', () => {
    const a = averageReturns([10, -5, 20]);
    expect(a.arithmetic).toBeCloseTo(8.333, 3);
    expect(a.geometric).toBeCloseTo(7.84, 2);
    expect(npv(10, [-1000, 500, 500, 500])).toBeCloseTo(243.43, 2);
    expect(irr([-1000, 500, 500, 500])).toBeCloseTo(23.375, 2);
    expect(payback([-1000, 300, 400, 500])).toBeCloseTo(2.6, 9);
  });
});

describe('Depreciation', () => {
  it('follows each method', () => {
    expect(depreciation({ cost: 100000, salvage: 10000, life: 5, method: 'slm' }).rows[0].dep).toBe(18000);
    expect(depreciation({ cost: 100000, salvage: 0, life: 5, method: 'wdv', wdvRatePct: 15 }).rows[1].dep).toBeCloseTo(12750, 6);
    expect(depreciation({ cost: 100000, salvage: 10000, life: 5, method: 'ddb' }).rows.map((r) => Math.round(r.dep))).toEqual([40000, 24000, 14400, 8640, 2960]);
    expect(depreciation({ cost: 100000, salvage: 10000, life: 5, method: 'syd' }).rows[0].dep).toBe(30000);
    expect(depreciation({ cost: 100000, salvage: 10000, life: 5, method: 'slm', halfFirstYear: true }).rows[0].dep).toBe(9000);
  });
});

describe('Property and income', () => {
  it('finds the most affordable home within RBI loan-to-value limits', () => {
    const h = homeAffordability({ income: 100000, existingEmi: 0, foirPct: 50, annualPct: 8.5, months: 240, down: 1000000, costsPct: 7 });
    expect(h.price).toBeCloseTo(3738317.76, 1);
    expect(h.loan).toBeCloseTo(3000000, 1);
    const rich = homeAffordability({ income: 100000, existingEmi: 0, foirPct: 50, annualPct: 8.5, months: 240, down: 5000000, costsPct: 7 });
    expect(rich.limitedBy).toBe('income');
  });

  it('projects rental property returns', () => {
    const r = rentalProperty({ price: 5000000, downPct: 100, annualPct: 0, years: 1, buyCostsPct: 0, rent: 20000, vacancyPct: 0, maintenancePct: 0, tax: 0, insurance: 0, managementPct: 0, rentRise: 0, appreciation: 0, hold: 5, sellCostsPct: 0 });
    expect(r.capRate).toBeCloseTo(4.8, 9);
    expect(r.cashOnCash).toBeCloseTo(4.8, 9);
    expect(r.irr).toBeCloseTo(4.8, 4);
  });

  it('converts pay between periods', () => {
    const p = convertPay({ amount: 600000, per: 'year', hoursPerWeek: 40, daysPerWeek: 5, unpaidDays: 0 });
    expect(p.month.unadjusted).toBe(50000);
    expect(p.hour.unadjusted).toBeCloseTo(288.46, 2);
    expect(convertPay({ amount: 600000, per: 'year', hoursPerWeek: 40, daysPerWeek: 5, unpaidDays: 26 }).year.adjusted).toBeCloseTo(540000, 6);
  });
});
