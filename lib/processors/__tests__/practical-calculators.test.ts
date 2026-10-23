import { describe, expect, it } from 'vitest';
import { processors as practical } from '@/lib/processors/modules/practical';
import { c7Calculators } from '@/prisma/catalog/calculators-c7';
import { catalog } from '@/prisma/catalog';
import { CALCULATOR_GROUPS } from '@/lib/calculator-groups';
import { run } from './helpers';

/** Starting values from the catalog, overridden by an example's input */
function inputsFor(slug: string, extra: Record<string, unknown> = {}) {
  const t = c7Calculators.find((c) => c.slug === slug)!;
  const input: Record<string, unknown> = {};
  for (const o of t.processorConfig.options as { key: string; default?: unknown }[]) if (o.default !== undefined && o.default !== '') input[o.key] = o.default;
  return { ...input, ...(t.processorConfig.currency ? { currency: 'INR' } : {}), ...extra };
}
const r = (slug: string, extra: Record<string, unknown> = {}) => run(practical, slug, inputsFor(slug, extra));
const stats = async (slug: string, extra: Record<string, unknown> = {}) => JSON.stringify((await r(slug, extra)).stats);

describe('C7 practical calculators', () => {
  it('runs every guide example and shows a result', async () => {
    for (const t of c7Calculators) {
      for (const ex of t.guide!.examples ?? []) {
        const out = await r(t.slug, ex.input as Record<string, unknown>);
        expect(Object.keys(out.stats ?? {}).length, `${t.slug} / ${ex.label}`).toBeGreaterThan(0);
      }
    }
  });

  it('matches the worked examples in the guides', async () => {
    expect(await stats('fuel-cost-calculator')).toContain('₹1,666.67');
    expect(await stats('mileage-calculator')).toContain('15 km/l');
    expect(await stats('car-depreciation-calculator')).toContain('₹4,91,300');
    expect(await stats('car-depreciation-calculator')).toContain('₹5,60,000');
    expect(await stats('road-trip-cost-calculator')).toContain('"Per person":"₹2,000"');
    expect(await stats('ev-charging-cost-calculator')).toContain('₹213.33');
    expect(await stats('ev-vs-petrol-calculator')).toContain('₹61,846');
    expect(await stats('ev-vs-petrol-calculator')).toContain('7.1 years');
    expect(await stats('solar-rooftop-calculator')).toContain('₹75,900');
    expect(await stats('solar-rooftop-calculator')).toContain('2.7 years');
    expect(await stats('electricity-bill-calculator')).toContain('₹3,047.56');
    expect(await stats('carbon-footprint-calculator')).toContain('1.46 t');
    expect(await stats('watts-to-amps-calculator')).toContain('9.662 A');
    expect(await stats('va-to-watts-calculator')).toContain('800 W');
    expect(await stats('ohms-law-calculator')).toContain('6 Ω');
    expect(await stats('ohms-law-calculator', { v: '', i: '', r: 4, p: 100 })).toContain('20 V');
    expect(await stats('inverter-battery-backup-calculator')).toContain('4 h 5 min');
    expect(await stats('volumetric-weight-calculator')).toContain('"Chargeable weight":"120 kg"');
    expect(await stats('cbm-calculator')).toContain('19.2 m³');
    expect(await stats('truck-load-calculator')).toContain('19 ft truck');
    expect(await stats('crop-yield-calculator')).toContain('₹1,15,000');
    expect(await stats('seed-rate-calculator')).toContain('9.52 kg');
    expect(await stats('fertilizer-calculator')).toContain('209.8 kg');
    expect(await stats('drip-irrigation-calculator')).toContain('5,395');
    expect(await stats('tip-calculator')).toContain('₹660.00');
    expect(await stats('split-bill-calculator')).toContain('"Meena":"₹1,575.00"');
    expect(await stats('wedding-budget-calculator')).toContain('₹24,912');
    expect(await stats('love-calculator')).toContain('52%');
  });

  it('explains impossible inputs', async () => {
    await expect(r('ohms-law-calculator', { r: 5 })).rejects.toThrow(/Enter exactly two/);
    await expect(r('ev-charging-cost-calculator', { from: 90 })).rejects.toThrow(/The target/);
    await expect(r('electricity-bill-calculator', { slabs: 'oops' })).rejects.toThrow(/Write tariff/);
  });

  it('puts every page in a known group with a formula, worked example and FAQ', () => {
    const groups = new Set(CALCULATOR_GROUPS.map((g) => g.slug));
    expect(c7Calculators).toHaveLength(24);
    for (const t of c7Calculators) {
      expect(groups.has(t.processorConfig.group), t.slug).toBe(true);
      expect(t.guide?.formula?.length, t.slug).toBeGreaterThan(0);
      expect(t.guide?.workedExamples?.length, t.slug).toBeGreaterThan(0);
      expect(t.faqs?.length, t.slug).toBeGreaterThan(0);
    }
    const slugs = catalog.flatMap((c) => c.tools.map((t) => t.slug));
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs.length).toBeGreaterThanOrEqual(385);
  });
});
