import { describe, expect, it } from 'vitest';
import { processors as finance } from '@/lib/processors/modules/finance';
import { processors as calc } from '@/lib/processors/modules/calc';
import { c3Calculators } from '@/prisma/catalog/calculators-c3';
import { run } from './helpers';

const mods = { finance, calc } as Record<string, typeof finance>;

/** Starting values from the catalog, overridden by an example's input */
function inputsFor(slug: string, extra: Record<string, unknown> = {}) {
  const t = c3Calculators.find((c) => c.slug === slug)!;
  const input: Record<string, unknown> = {};
  for (const o of t.processorConfig.options as { key: string; default?: unknown }[]) if (o.default !== undefined) input[o.key] = o.default;
  return { ...input, ...(t.processorConfig.currency ? { currency: 'INR' } : {}), ...extra };
}
const headline = (out: { stats: Record<string, string> }) => Object.values(out.stats)[0];

describe('C3 finance calculators', () => {
  it('runs every guide example and shows a result', async () => {
    for (const t of c3Calculators) {
      for (const ex of t.guide!.examples ?? []) {
        const out = await run(mods[t.processorConfig.module as string], t.slug, inputsFor(t.slug, ex.input as Record<string, unknown>));
        expect(Object.keys(out.stats ?? {}).length, `${t.slug} / ${ex.label}`).toBeGreaterThan(0);
      }
    }
  });

  it('matches the worked examples in the guides', async () => {
    const r = (slug: string, extra: Record<string, unknown> = {}) => run(mods[c3Calculators.find((c) => c.slug === slug)!.processorConfig.module as string], slug, inputsFor(slug, extra));
    expect(JSON.stringify((await r('home-loan-emi-calculator')).stats)).toContain('43,391');
    expect(JSON.stringify((await r('income-tax-calculator')).stats)).toContain('97,500');
    expect(JSON.stringify((await r('income-tax-calculator')).stats)).toContain('2,02,800');
    expect(JSON.stringify((await r('income-tax-calculator', { salary: 1275000, deductions80C: 0, deductions80D: 0 })).stats)).toMatch(/₹0\b/);
    expect(JSON.stringify((await r('gratuity-calculator')).stats)).toContain('3,17,308');
    expect(JSON.stringify((await r('capital-gains-tax-calculator')).stats)).toContain('22,750');
    expect(JSON.stringify((await r('salary-calculator')).stats)).toContain('85,395');
    expect(JSON.stringify((await r('annuity-calculator')).stats)).toContain('41,822');
    expect(JSON.stringify((await r('child-education-calculator')).stats)).toContain('16,557');
    expect(JSON.stringify((await r('net-worth-calculator')).stats)).toContain('55,00,000');
  });

  it('flags impossible inputs instead of showing nonsense', async () => {
    await expect(run(finance, 'retirement-calculator', inputsFor('retirement-calculator', { retireAge: 25 }))).rejects.toThrow();
    await expect(run(finance, 'debt-payoff-calculator', inputsFor('debt-payoff-calculator', { budget: 1000 }))).rejects.toThrow();
  });

  it('puts every page in a group with a formula and worked example', () => {
    expect(c3Calculators).toHaveLength(32);
    for (const t of c3Calculators) {
      expect(t.guide?.formula?.length, t.slug).toBeGreaterThan(0);
      expect(t.guide?.workedExamples?.length, t.slug).toBeGreaterThan(0);
      expect(t.faqs?.length, t.slug).toBeGreaterThan(0);
    }
  });
});
