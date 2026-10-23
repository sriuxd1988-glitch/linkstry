import { describe, expect, it } from 'vitest';
import { processors as market } from '@/lib/processors/modules/market';
import { c4Calculators } from '@/prisma/catalog/calculators-c4';
import { catalog } from '@/prisma/catalog';
import { CALCULATOR_GROUPS } from '@/lib/calculator-groups';
import { run } from './helpers';

/** Starting values from the catalog, overridden by an example's input */
function inputsFor(slug: string, extra: Record<string, unknown> = {}) {
  const t = c4Calculators.find((c) => c.slug === slug)!;
  const input: Record<string, unknown> = {};
  for (const o of t.processorConfig.options as { key: string; default?: unknown }[]) if (o.default !== undefined && o.default !== '') input[o.key] = o.default;
  return { ...input, ...(t.processorConfig.currency ? { currency: 'INR' } : {}), ...extra };
}
const r = (slug: string, extra: Record<string, unknown> = {}) => run(market, slug, inputsFor(slug, extra));
const stats = async (slug: string, extra: Record<string, unknown> = {}) => JSON.stringify((await r(slug, extra)).stats);

describe('C4 market calculators', () => {
  it('runs every guide example and shows a result', async () => {
    for (const t of c4Calculators) {
      for (const ex of t.guide!.examples ?? []) {
        const out = await r(t.slug, ex.input as Record<string, unknown>);
        expect(Object.keys(out.stats ?? {}).length, `${t.slug} / ${ex.label}`).toBeGreaterThan(0);
      }
    }
  });

  it('matches the worked examples in the guides', async () => {
    expect(await stats('brokerage-calculator')).toContain('₹9,752.05');
    expect(await stats('brokerage-calculator', { segment: 'intraday', sell: 1010 })).toContain('₹82.48');
    expect(await stats('futures-margin-calculator')).toContain('₹2,52,000');
    expect(await stats('intrinsic-value-calculator')).toContain('₹1,016.38');
    expect(await stats('intrinsic-value-calculator', { method: 'graham' })).toContain('₹668.80');
    expect(await stats('options-profit-calculator')).toContain('₹11,250');
    expect(await stats('portfolio-return-calculator')).toContain('17.43%');
    expect(await stats('rent-vs-buy-calculator')).toContain('₹3,22,83,848');
    expect(await stats('rental-yield-calculator')).toContain('2.96%');
    expect(await stats('stamp-duty-calculator')).toContain('₹5,10,000');
    expect(await stats('marketplace-fee-calculator')).toContain('₹912.51');
    expect(await stats('selling-price-calculator')).toContain('₹962.15');
    expect(await stats('shipping-cost-calculator')).toContain('₹168.74');
    expect(await stats('commission-calculator', { mode: 'tiered' })).toContain('₹46,000.00');
    expect(await stats('gst-invoice-calculator')).toContain('Two Thousand Nine Hundred Thirteen');
    expect(await stats('crypto-profit-calculator')).toContain('₹13,320.00');
    expect(await stats('crypto-sip-calculator', { mode: 'prices' })).toContain('₹40,014');
    expect(await stats('bitcoin-converter')).toContain('5,00,000 sats');
    expect(await stats('mining-profit-calculator')).toContain('0.0000882 BTC');
  });

  it('draws option payoffs below zero and explains impossible inputs', async () => {
    const out = await r('options-profit-calculator');
    expect(Math.min(...out.chart.series[0].values)).toBeLessThan(0);
    await expect(r('pe-ratio-calculator', { eps: -5 })).rejects.toThrow(/P\/E is not/);
    await expect(r('break-even-calculator', { variable: 600 })).rejects.toThrow(/The price must/);
    await expect(r('risk-reward-calculator', { stop: 105 })).rejects.toThrow(/Put the stop/);
    await expect(r('intrinsic-value-calculator', { terminal: 9, discount: 8 })).rejects.toThrow(/The terminal/);
  });

  it('puts every page in a known group with a formula, worked example and FAQ', () => {
    const groups = new Set(CALCULATOR_GROUPS.map((g) => g.slug));
    expect(c4Calculators).toHaveLength(25);
    for (const t of c4Calculators) {
      expect(groups.has(t.processorConfig.group), t.slug).toBe(true);
      expect(t.guide?.formula?.length, t.slug).toBeGreaterThan(0);
      expect(t.guide?.workedExamples?.length, t.slug).toBeGreaterThan(0);
      expect(t.faqs?.length, t.slug).toBeGreaterThan(0);
    }
    const slugs = catalog.flatMap((c) => c.tools.map((t) => t.slug));
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs.length).toBeGreaterThanOrEqual(319);
  });
});
