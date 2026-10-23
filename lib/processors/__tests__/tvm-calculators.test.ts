import { describe, expect, it } from 'vitest';
import { processors as tvm } from '@/lib/processors/modules/tvm';
import { n2Calculators } from '@/prisma/catalog/calculators-n2';
import { catalog } from '@/prisma/catalog';
import { CALCULATOR_GROUPS } from '@/lib/calculator-groups';
import { run } from './helpers';

/** Starting values from the catalog, overridden by an example's input */
function inputsFor(slug: string, extra: Record<string, unknown> = {}) {
  const t = n2Calculators.find((c) => c.slug === slug)!;
  const input: Record<string, unknown> = {};
  for (const o of t.processorConfig.options as { key: string; default?: unknown }[]) if (o.default !== undefined && o.default !== '') input[o.key] = o.default;
  return { ...input, ...(t.processorConfig.currency ? { currency: 'INR' } : {}), ...extra };
}
const r = (slug: string, extra: Record<string, unknown> = {}) => run(tvm, slug, inputsFor(slug, extra));
const stats = async (slug: string, extra: Record<string, unknown> = {}) => JSON.stringify((await r(slug, extra)).stats);

describe('N2 finance calculators', () => {
  it('runs every guide example and shows a result', async () => {
    for (const t of n2Calculators) {
      for (const ex of t.guide!.examples ?? []) {
        const out = await r(t.slug, ex.input as Record<string, unknown>);
        expect(Object.keys(out.stats ?? {}).length, `${t.slug} / ${ex.label}`).toBeGreaterThan(0);
      }
    }
  });

  it('matches the worked examples in the guides', async () => {
    expect(await stats('finance-calculator', { solve: 'pmt' })).toContain('−₹43,391.16');
    expect(await stats('finance-calculator', { solve: 'i', n: 60, pv: 500000, pmt: -10379.18, fv: 0 })).toContain('"Interest rate (I/Y)":"9%"');
    expect(await stats('present-value-calculator')).toContain('₹4,63,193.49');
    expect(await stats('future-value-calculator')).toContain('₹12,94,929');
    expect(await stats('investment-calculator')).toContain('₹55,95,382');
    expect(await stats('investment-calculator', { solve: 'contribution' })).toContain('₹18,817');
    expect(await stats('loan-tenure-rate-calculator')).toContain('14 years 7 months');
    expect(await stats('loan-tenure-rate-calculator', { solve: 'rate', principal: 500000, payment: 11000, months: 60 })).toContain('11.51%');
    expect(await stats('apr-calculator')).toContain('12.66%');
    expect(await stats('credit-card-payoff-calculator')).toContain('1 year 2 months');
    expect(await stats('debt-consolidation-calculator')).toContain('₹59,780.54');
    expect(await stats('education-loan-calculator')).toContain('₹25,769.39');
    expect(await stats('debt-to-income-calculator')).toContain('42%');
    expect(await stats('salary-converter')).toContain('₹288.46');
    expect(await stats('bond-calculator')).toContain('₹1,035.53');
    expect(await stats('average-return-calculator')).toContain('7.99%');
    expect(await stats('average-return-calculator', { returns: '50, -50' })).toContain('-13.4%');
    expect(await stats('npv-irr-calculator')).toContain('17.09%');
    expect(await stats('depreciation-calculator')).toContain('₹18,000');
    expect(await stats('depreciation-calculator', { method: 'wdv', asset: 'computers', salvage: 0 })).toContain('₹7,776');
    expect(await stats('payback-period-calculator')).toContain('4.17 years');
    expect(await stats('home-affordability-calculator')).toContain('₹55,55,556');
    expect(await stats('rent-affordability-calculator')).toContain('₹22,000');
    expect(await stats('down-payment-calculator')).toContain('3 years 2 months');
    expect(await stats('rental-property-calculator')).toContain('6.28%');
  });

  it('explains impossible inputs', async () => {
    await expect(r('loan-tenure-rate-calculator', { payment: 10000 })).rejects.toThrow(/This EMI/);
    await expect(r('credit-card-payoff-calculator', { payment: 3000 })).rejects.toThrow(/This payment/);
    await expect(r('finance-calculator', { solve: 'pmt', pv: undefined })).rejects.toThrow(/Enter the present value/);
    await expect(r('depreciation-calculator', { salvage: 200000 })).rejects.toThrow(/The salvage/);
  });

  it('puts every page in a known group with a formula, worked example and FAQ', () => {
    const groups = new Set(CALCULATOR_GROUPS.map((g) => g.slug));
    expect(n2Calculators).toHaveLength(20);
    for (const t of n2Calculators) {
      expect(groups.has(t.processorConfig.group), t.slug).toBe(true);
      expect(t.guide?.formula?.length, t.slug).toBeGreaterThan(0);
      expect(t.guide?.workedExamples?.length, t.slug).toBeGreaterThan(0);
      expect(t.faqs?.length, t.slug).toBeGreaterThan(0);
    }
    const slugs = catalog.flatMap((c) => c.tools.map((t) => t.slug));
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs.length).toBeGreaterThanOrEqual(405);
  });
});
