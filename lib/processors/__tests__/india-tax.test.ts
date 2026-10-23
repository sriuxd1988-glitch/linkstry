import { describe, expect, it } from 'vitest';
import { capitalGains, gratuity, hraExemption, incomeTax, taxableIncome } from '@/lib/india-tax';

describe('Income tax - new regime', () => {
  it('no tax up to ₹12 lakh taxable (₹12.75 lakh salary)', () => {
    const { taxable } = taxableIncome({ salary: 1275000 }, 'new');
    expect(taxable).toBe(1200000);
    expect(incomeTax(taxable, 'new').total).toBe(0);
    expect(incomeTax(taxable, 'new').rebate).toBe(60000);
  });

  it('slab tax with cess above the rebate limit', () => {
    // ₹15 lakh salary: taxable 14.25 lakh -> 20,000 + 40,000 + 33,750 = 93,750 + 4% cess
    const r = incomeTax(taxableIncome({ salary: 1500000 }, 'new').taxable, 'new');
    expect(r.slabTax).toBe(93750);
    expect(r.total).toBe(97500);
  });

  it('marginal relief just above ₹12 lakh', () => {
    // Taxable 12.1 lakh: slab tax 61,500 but capped at the 10,000 earned above 12 lakh
    expect(incomeTax(1210000, 'new').total).toBe(10400);
    expect(incomeTax(1300000, 'new').total).toBe(Math.round(75000 * 1.04));
  });

  it('surcharge with marginal relief', () => {
    const at50 = incomeTax(5000000, 'new').total;
    const justAbove = incomeTax(5010000, 'new').total;
    // Tax may rise by at most the extra income (plus cess on it)
    expect(justAbove - at50).toBeLessThanOrEqual(10400);
    expect(incomeTax(8000000, 'new').surcharge).toBeCloseTo(incomeTax(8000000, 'new').slabTax * 0.1, 0);
  });
});

describe('Income tax - old regime', () => {
  it('slabs, deductions and rebate', () => {
    const { taxable } = taxableIncome({ salary: 1000000, deductions80C: 150000 }, 'old');
    expect(taxable).toBe(800000);
    expect(incomeTax(taxable, 'old').total).toBe(75400);
    expect(incomeTax(500000, 'old').total).toBe(0);
    // Senior citizens: higher exemption
    expect(incomeTax(600000, 'old', 'senior').slabTax).toBe(10000 + 20000);
    expect(incomeTax(600000, 'old', 'superSenior').slabTax).toBe(20000);
  });

  it('caps deductions at their limits', () => {
    expect(taxableIncome({ salary: 2000000, deductions80C: 300000, homeLoanInterest: 500000, nps80CCD1B: 100000 }, 'old').taxable).toBe(2000000 - 50000 - 150000 - 200000 - 50000);
    expect(taxableIncome({ salary: 2000000, deductions80C: 150000 }, 'new').taxable).toBe(1925000);
  });
});

describe('HRA, gratuity and capital gains', () => {
  it('HRA exemption is the least of three amounts', () => {
    const h = hraExemption({ basicDa: 600000, hra: 300000, rent: 240000, metro: true });
    expect(h.exempt).toBe(180000);
    expect(h.taxable).toBe(120000);
  });

  it('gratuity rounds service over 6 months up for covered employees', () => {
    expect(gratuity({ lastSalary: 50000, years: 10, months: 7, covered: true }).amount).toBeCloseTo((50000 * 15 * 11) / 26, 6);
    expect(gratuity({ lastSalary: 50000, years: 10, months: 7, covered: false }).amount).toBe(250000);
    expect(gratuity({ lastSalary: 50000, years: 4, months: 0, covered: true }).eligible).toBe(false);
  });

  it('equity, debt and property gains', () => {
    const lt = capitalGains({ asset: 'equity', buy: 500000, sell: 800000, monthsHeld: 18, slabRatePct: 30 });
    expect(lt.taxableGain).toBe(175000);
    expect(lt.tax).toBe(21875);
    expect(capitalGains({ asset: 'equity', buy: 100000, sell: 150000, monthsHeld: 6, slabRatePct: 30 }).tax).toBe(10000);
    expect(capitalGains({ asset: 'debt', buy: 100000, sell: 150000, monthsHeld: 60, slabRatePct: 30 }).tax).toBe(15000);
    const prop = capitalGains({ asset: 'property', buy: 3000000, sell: 8000000, monthsHeld: 120, slabRatePct: 30, boughtBefore2024July: true, buyFy: 2015, sellFy: 2025 });
    // With indexation: 20% of (80 lakh − 30 lakh × 376/254) ≈ 7.12 lakh; without: 12.5% of 50 lakh = 6.25 lakh, which is lower
    expect(prop.tax).toBe(625000);
    expect(prop.indexed?.tax).toBeGreaterThan(625000);
    expect(capitalGains({ asset: 'gold', buy: 100, sell: 50, monthsHeld: 30, slabRatePct: 30 }).total).toBe(0);
  });
});
