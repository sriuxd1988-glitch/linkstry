import { describe, expect, it } from 'vitest';
import { processors as home } from '@/lib/processors/modules/home';
import { n5Calculators } from '@/prisma/catalog/calculators-n5';
import { catalog } from '@/prisma/catalog';
import { CALCULATOR_GROUPS } from '@/lib/calculator-groups';
import { run } from './helpers';

/** Starting values from the catalog, overridden by an example's input */
function inputsFor(slug: string, extra: Record<string, unknown> = {}) {
  const t = n5Calculators.find((c) => c.slug === slug)!;
  const input: Record<string, unknown> = {};
  for (const o of t.processorConfig.options as { key: string; default?: unknown }[]) if (o.default !== undefined && o.default !== '' && !(o.key in input)) input[o.key] = o.default;
  return { ...input, currency: 'INR', ...extra };
}
const r = (slug: string, extra: Record<string, unknown> = {}) => run(home, slug, inputsFor(slug, extra));
const stats = async (slug: string, extra: Record<string, unknown> = {}) => JSON.stringify((await r(slug, extra)).stats);

describe('N5 home, construction and everyday calculators', () => {
  it('runs every guide example and shows a result', async () => {
    for (const t of n5Calculators) {
      for (const ex of t.guide!.examples ?? []) {
        const out = await r(t.slug, ex.input as Record<string, unknown>);
        expect(Object.keys(out.stats ?? {}).length, `${t.slug} / ${ex.label}`).toBeGreaterThan(0);
      }
    }
  });

  it('matches the worked examples in the guides', async () => {
    expect(await stats('concrete-calculator')).toContain('"Cement bags (50 kg) to buy":"12 bags"');
    expect(await stats('brick-calculator')).toContain('"Bricks needed":"944"');
    expect(await stats('tile-calculator')).toContain('9 boxes of 4 tiles');
    expect(await stats('paint-calculator')).toContain('1 × 4 L + 3 × 1 L');
    expect(await stats('square-footage-calculator')).toContain('546 sq ft');
    expect(await stats('stair-calculator')).toContain('166.7 mm');
    expect(await stats('ac-tonnage-calculator')).toContain('1 ton');
    expect(await stats('ac-tonnage-calculator', { area: 180, climate: 'very-hot', sunny: true, topFloor: true, people: 3 })).toContain('"Recommended AC size":"2 ton"');
    expect(await stats('voltage-drop-calculator')).toContain('1.91%');
    expect(await stats('resistor-color-code-calculator')).toContain('1 kΩ ±5%');
    expect(await stats('resistor-color-code-calculator', { mode: 'encode', bands: '5', ohms: 220000 })).toContain('red - red - black - orange');
    expect(await stats('tyre-size-calculator')).toContain('−0.1%');
    expect(await stats('horsepower-calculator')).toContain('113.9');
    expect(await stats('shoe-size-converter')).toContain('"EU":"42"');
    expect(await stats('heat-index-calculator')).toContain('45.1 °C');
    expect(await stats('download-time-calculator')).toContain('5 min 56 s');
  });

  it('explains impossible inputs', async () => {
    await expect(r('brick-calculator', { openings: 100 })).rejects.toThrow(/Openings are larger/);
    await expect(r('concrete-calculator', { shape: 'round', diameter: undefined })).rejects.toThrow(/Enter the column diameter/);
    await expect(r('shoe-size-converter', { size: 30 })).rejects.toThrow(/This converter covers adult/);
  });

  it('puts every page in a known group with a formula, worked example and FAQ', () => {
    const groups = new Set(CALCULATOR_GROUPS.map((g) => g.slug));
    expect(n5Calculators).toHaveLength(14);
    for (const t of n5Calculators) {
      expect(groups.has(t.processorConfig.group), t.slug).toBe(true);
      expect(t.guide?.formula?.length, t.slug).toBeGreaterThan(0);
      expect(t.guide?.workedExamples?.length, t.slug).toBeGreaterThan(0);
      expect(t.faqs?.length, t.slug).toBeGreaterThan(0);
    }
    const slugs = catalog.flatMap((c) => c.tools.map((t) => t.slug));
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs).toHaveLength(449);
  });
});
