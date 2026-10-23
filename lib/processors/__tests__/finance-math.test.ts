import { describe, expect, it } from 'vitest';
import { annuityCost, annuityPayout, balanceAfter, balanceTransfer, corpusForExpenses, debtPayoff, emi, flatToReducing, inflationLinkedIncome, lifeCover, loanEligibility, monthsToRepay, prepayment, retirementPlan, sipForTarget, ulip, withdrawalPlan, yearsToTarget } from '@/lib/finance-math';
import { sip } from '@/lib/invest-math';

describe('Loan maths', () => {
  it('repayment months and balances agree with the EMI', () => {
    const p = emi(500000, 9, 60);
    expect(monthsToRepay(500000, 9, p)).toBe(60);
    expect(balanceAfter(500000, 9, p, 60)).toBeLessThan(0.01);
    expect(monthsToRepay(100000, 12, 1000)).toBe(Infinity);
  });

  it('converts a flat rate to the reducing rate', () => {
    const f = flatToReducing(100000, 10, 36);
    expect(f.totalInterest).toBe(30000);
    expect(f.payment).toBeCloseTo(130000 / 36, 6);
    expect(f.reducingRate).toBeGreaterThan(17.5);
    expect(f.reducingRate).toBeLessThan(18.5);
  });

  it('prepayment saves interest either way', () => {
    const t = prepayment({ principal: 2500000, annualPct: 8.5, months: 240, amount: 500000, afterMonth: 36, reduce: 'tenure' });
    const e = prepayment({ principal: 2500000, annualPct: 8.5, months: 240, amount: 500000, afterMonth: 36, reduce: 'emi' });
    expect(t.saved).toBeGreaterThan(e.saved);
    expect(t.newMonths).toBeLessThan(240);
    expect(e.newPayment).toBeLessThan(e.payment);
    // No prepayment means no saving
    expect(prepayment({ principal: 2500000, annualPct: 8.5, months: 240, amount: 0, afterMonth: 36, reduce: 'tenure' }).saved).toBeCloseTo(0, 0);
  });

  it('balance transfer and eligibility', () => {
    const b = balanceTransfer({ outstanding: 3000000, oldPct: 9.5, newPct: 8.5, months: 180, fees: 10000 });
    expect(b.netSaving).toBeGreaterThan(0);
    expect(b.newEmi).toBeLessThan(b.oldEmi);
    const e = loanEligibility({ income: 100000, existingEmi: 10000, foirPct: 50, annualPct: 8.5, months: 240 });
    expect(e.maxEmi).toBe(40000);
    expect(emi(e.loan, 8.5, 240)).toBeCloseTo(40000, 4);
  });
});

describe('Retirement and goals', () => {
  it('corpus covers inflation-rising expenses', () => {
    // With return equal to inflation, the corpus is just expenses × months
    expect(corpusForExpenses(10000, 10, 6, 6)).toBeCloseTo(1200000, 4);
    const plan = retirementPlan({ age: 30, retireAge: 60, lifeExpectancy: 85, monthlyExpenses: 50000, inflationPct: 6, preReturnPct: 12, postReturnPct: 8, savings: 0 });
    expect(plan.expenseAtRetirement).toBeCloseTo(50000 * 1.06 ** 30, 4);
    expect(sip(plan.monthlySip, 12, 30).value).toBeCloseTo(plan.corpus, 0);
  });

  it('SIP for a target is the inverse of the SIP formula', () => {
    expect(sip(sipForTarget(1000000, 12, 10), 12, 10).value).toBeCloseTo(1000000, 4);
  });

  it('annuities, inflation-linked income and withdrawals', () => {
    expect(annuityCost(annuityPayout(1000000, 8, 20), 8, 20)).toBeCloseTo(1000000, 4);
    expect(inflationLinkedIncome(1200000, 10, 6, 6)).toBeCloseTo(10000, 4);
    const w = withdrawalPlan(10000000, 4, 8, 6);
    expect(w.firstYear).toBe(400000);
    // 4% rising with 6% inflation on an 8% return lasts a little over 30 years
    expect(w.lastsYears).toBe(34);
    expect(withdrawalPlan(1000000, 20, 0, 0).lastsYears).toBe(5);
    expect(yearsToTarget(0, 10000, 0, 120000)).toBe(1);
  });

  it('debt payoff: avalanche never pays more interest than snowball', () => {
    const debts = [
      { name: 'Card', balance: 100000, ratePct: 36, minPayment: 5000 },
      { name: 'Personal loan', balance: 300000, ratePct: 14, minPayment: 8000 },
      { name: 'Small loan', balance: 20000, ratePct: 10, minPayment: 2000 },
    ];
    const a = debtPayoff(debts, 25000, 'avalanche')!;
    const s = debtPayoff(debts, 25000, 'snowball')!;
    expect(a.finished && s.finished).toBe(true);
    expect(a.interest).toBeLessThanOrEqual(s.interest);
    expect(s.paidOff[0].name).toBe('Small loan');
    expect(debtPayoff(debts, 10000, 'avalanche')).toBeNull();
  });

  it('life cover and ULIP', () => {
    const l = lifeCover({ annualIncome: 1200000, personalExpensePct: 30, age: 30, retireAge: 60, incomeGrowthPct: 0, discountPct: 0, liabilities: 2000000, goals: 0, existingCover: 0, savings: 0 });
    expect(l.incomeValue).toBeCloseTo(1200000 * 0.7 * 30, 4);
    expect(l.recommended).toBeCloseTo(25200000 + 2000000, 4);
    const u = ulip({ premium: 100000, payYears: 10, termYears: 10, returnPct: 10, allocationChargePct: 0, fmcPct: 0, otherChargesPct: 0 });
    expect(u.netReturn).toBeCloseTo(10, 3);
    expect(ulip({ premium: 100000, payYears: 10, termYears: 10, returnPct: 10, allocationChargePct: 5, fmcPct: 1.35, otherChargesPct: 2 }).netReturn).toBeLessThan(9);
  });
});

describe('Amortization with prepayments', () => {
  it('matches the plain EMI schedule without extras', async () => {
    const { amortize } = await import('@/lib/finance-math');
    const a = amortize({ principal: 2500000, annualPct: 8.5, months: 240 });
    expect(a.months).toBe(240);
    expect(a.payment).toBeCloseTo(21695.6, 0);
    expect(a.totalInterest).toBeCloseTo(a.payment * 240 - 2500000, 0);
  });

  it('shortens the loan and saves interest with extra payments', async () => {
    const { amortize, prepayment } = await import('@/lib/finance-math');
    const base = amortize({ principal: 2500000, annualPct: 8.5, months: 240 });
    const one = amortize({ principal: 2500000, annualPct: 8.5, months: 240, oneTime: 500000, oneTimeMonth: 36 });
    // Same result as the dedicated prepayment calculator (reduce tenure)
    const p = prepayment({ principal: 2500000, annualPct: 8.5, months: 240, amount: 500000, afterMonth: 36, reduce: 'tenure' });
    expect(one.months).toBe(p.newMonths);
    expect(base.totalInterest - one.totalInterest).toBeCloseTo(p.saved, -2);
    const monthly = amortize({ principal: 2500000, annualPct: 8.5, months: 240, extraMonthly: 5000 });
    expect(monthly.months).toBeLessThan(200);
    expect(monthly.rows[monthly.rows.length - 1].balance).toBe(0);
  });
});
