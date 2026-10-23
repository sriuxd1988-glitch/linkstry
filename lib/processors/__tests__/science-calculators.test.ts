import { describe, expect, it } from 'vitest';
import { processors as science } from '@/lib/processors/modules/science';
import { n4Calculators } from '@/prisma/catalog/calculators-n4';
import { catalog } from '@/prisma/catalog';
import { CALCULATOR_GROUPS } from '@/lib/calculator-groups';
import { run } from './helpers';

/** Starting values from the catalog, overridden by an example's input */
function inputsFor(slug: string, extra: Record<string, unknown> = {}) {
  const t = n4Calculators.find((c) => c.slug === slug)!;
  const input: Record<string, unknown> = {};
  for (const o of t.processorConfig.options as { key: string; default?: unknown }[]) if (o.default !== undefined && o.default !== '' && !(o.key in input)) input[o.key] = o.default;
  return { ...input, ...extra };
}
const r = (slug: string, extra: Record<string, unknown> = {}) => run(science, slug, inputsFor(slug, extra));
const stats = async (slug: string, extra: Record<string, unknown> = {}) => JSON.stringify((await r(slug, extra)).stats);

describe('N4 health and science calculators', () => {
  it('runs every guide example and shows a result', async () => {
    for (const t of n4Calculators) {
      for (const ex of t.guide!.examples ?? []) {
        const out = await r(t.slug, ex.input as Record<string, unknown>);
        expect(Object.keys(out.stats ?? {}).length, `${t.slug} / ${ex.label}`).toBeGreaterThan(0);
      }
    }
  });

  it('matches the worked examples in the guides', async () => {
    expect(await stats('carbohydrate-calculator')).toContain('234 - 338 g');
    expect(await stats('fat-intake-calculator')).toContain('46 - 81 g');
    expect(await stats('egfr-calculator')).toContain('68.6 mL/min');
    expect(await stats('egfr-calculator', { creatinine: 88.4, unit: 'umol', sex: 'male', weightKg: 72 })).toContain('91.7 mL/min');
    expect(await stats('body-surface-area-calculator')).toContain('1.818 m²');
    expect(await stats('bac-calculator')).toContain('0.081%');
    expect(await stats('bac-calculator')).toContain('about 3.4 hours');
    expect(await stats('child-height-calculator')).toContain('174 cm');
    expect(await stats('speed-distance-time-calculator')).toContain('"Speed":"60 km/h"');
    expect(await stats('density-calculator')).toContain('Aluminium');
    expect(await stats('molecular-weight-calculator')).toContain('180.156 g/mol');
    expect(await stats('molecular-weight-calculator', { formula: 'CuSO4·5H2O' })).toContain('249.677');
    expect(await stats('molarity-calculator')).toContain('"Mass to weigh":"7.305 g"');
    expect(await stats('molarity-calculator', { solve: 'dilution' })).toContain('25 ml');
  });

  it('explains impossible inputs', async () => {
    await expect(r('molecular-weight-calculator', { formula: 'Xy2' })).rejects.toThrow(/Unknown element/);
    await expect(r('molarity-calculator', { solve: 'dilution', c2: 5 })).rejects.toThrow(/You cannot dilute/);
    await expect(r('egfr-calculator', { age: 8 })).rejects.toThrow(/For children/);
    await expect(r('bac-calculator', { drinks: 'Beer, lots' })).rejects.toThrow(/Line 1/);
  });

  it('puts every page in a known group with a formula, worked example and FAQ', () => {
    const groups = new Set(CALCULATOR_GROUPS.map((g) => g.slug));
    expect(n4Calculators).toHaveLength(10);
    for (const t of n4Calculators) {
      expect(groups.has(t.processorConfig.group), t.slug).toBe(true);
      expect(t.guide?.formula?.length, t.slug).toBeGreaterThan(0);
      expect(t.guide?.workedExamples?.length, t.slug).toBeGreaterThan(0);
      expect(t.faqs?.length, t.slug).toBeGreaterThan(0);
    }
    const slugs = catalog.flatMap((c) => c.tools.map((t) => t.slug));
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs.length).toBeGreaterThanOrEqual(435);
  });
});
