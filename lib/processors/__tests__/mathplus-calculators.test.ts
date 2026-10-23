import { describe, expect, it } from 'vitest';
import { processors as mathplus } from '@/lib/processors/modules/mathplus';
import { n3Calculators } from '@/prisma/catalog/calculators-n3';
import { catalog } from '@/prisma/catalog';
import { CALCULATOR_GROUPS } from '@/lib/calculator-groups';
import { run } from './helpers';

/** Starting values from the catalog (first default per key), overridden by an example's input */
function inputsFor(slug: string, extra: Record<string, unknown> = {}) {
  const t = n3Calculators.find((c) => c.slug === slug)!;
  const input: Record<string, unknown> = {};
  for (const o of t.processorConfig.options as { key: string; default?: unknown }[]) if (o.default !== undefined && o.default !== '' && !(o.key in input)) input[o.key] = o.default;
  return { ...input, ...extra };
}
const r = (slug: string, extra: Record<string, unknown> = {}) => run(mathplus, slug, inputsFor(slug, extra));
const stats = async (slug: string, extra: Record<string, unknown> = {}) => JSON.stringify((await r(slug, extra)).stats);

describe('N3 math and statistics calculators', () => {
  it('runs every guide example and shows a result', async () => {
    for (const t of n3Calculators) {
      for (const ex of t.guide!.examples ?? []) {
        const out = await r(t.slug, ex.input as Record<string, unknown>);
        expect(Object.keys(out.stats ?? {}).length, `${t.slug} / ${ex.label}`).toBeGreaterThan(0);
      }
    }
  });

  it('matches the worked examples in the guides', async () => {
    expect(await stats('basic-calculator')).toContain('"Answer":"506"');
    expect(await stats('long-division-calculator')).toContain('176.(285714)');
    expect(await stats('big-number-calculator')).toContain('121932631356500531347203169112635269');
    expect(await stats('binary-calculator')).toContain('"Binary result":"10001"');
    expect(await stats('hex-calculator')).toContain('"Decimal":"281"');
    expect(await stats('area-calculator')).toContain('96 m²');
    expect(await stats('area-calculator', { shape: 'circle', r: 7, unit: 'cm' })).toContain('153.93804');
    expect(await stats('volume-calculator')).toContain('785.3981634');
    expect(await stats('volume-calculator', { shape: 'cuboid', l: 2, w: 1.5, h: 1, unit: 'm' })).toContain('3,000 L');
    expect(await stats('surface-area-calculator')).toContain('452.3893421');
    expect(await stats('surface-area-calculator', { shape: 'cone', r: 3, h: 4 })).toContain('75.39822369');
    expect(await stats('slope-calculator')).toContain('"Equation of the line":"y = 2x"');
    expect(await stats('distance-calculator')).toContain('"Distance":"5"');
    expect(await stats('distance-calculator', { mode: 'map' })).toContain('1,148.1 km');
    expect(await stats('number-sequence-calculator')).toContain('"Term 10":"29"');
    expect(await stats('percent-error-calculator')).toContain('2.1407%');
    expect(await stats('standard-deviation-calculator')).toContain('2.1380899');
    expect(await stats('probability-calculator')).toContain('0.65');
    expect(await stats('probability-calculator', { mode: 'binomial', p: 0.5, trials: 10, k: 7 })).toContain('0.171875');
    expect(await stats('probability-calculator', { mode: 'repeat', p: 1 / 6, trials: 4 })).toContain('51.774');
    expect(await stats('z-score-calculator')).toContain('93.3193%');
    expect(await stats('confidence-interval-calculator')).toContain('48.040036 to 51.959964');
    expect(await stats('p-value-calculator')).toContain('0.035729');
    expect(await stats('sample-size-calculator')).toContain('"Sample size needed":"385"');
    expect(await stats('matrix-calculator')).toContain('"Determinant":"-306"');
    expect(await stats('matrix-calculator', { op: 'inverse', a: '4 7\n2 6' })).toContain('0.6  -0.7 ; -0.2  0.4');
    expect(await stats('half-life-calculator')).toContain('29.82924364');
  });

  it('explains impossible inputs', async () => {
    await expect(r('long-division-calculator', { divisor: '0' })).rejects.toThrow(/You cannot/);
    await expect(r('binary-calculator', { a: '1021' })).rejects.toThrow(/is not a binary/);
    await expect(r('matrix-calculator', { op: 'inverse', a: '1 2\n2 4' })).rejects.toThrow(/This matrix is singular/);
    await expect(r('matrix-calculator', { op: 'multiply', a: '1 2 3', b: '1 2' })).rejects.toThrow(/A has 3 columns/);
    await expect(r('percent-error-calculator', { actual: 0 })).rejects.toThrow(/Percent error is undefined/);
    await expect(r('number-sequence-calculator', { terms: '1, 7, 2, 9' })).rejects.toThrow(/This is not/);
  });

  it('puts every page in a known group with a formula, worked example and FAQ', () => {
    const groups = new Set(CALCULATOR_GROUPS.map((g) => g.slug));
    expect(n3Calculators).toHaveLength(20);
    for (const t of n3Calculators) {
      expect(groups.has(t.processorConfig.group), t.slug).toBe(true);
      expect(t.guide?.formula?.length, t.slug).toBeGreaterThan(0);
      expect(t.guide?.workedExamples?.length, t.slug).toBeGreaterThan(0);
      expect(t.faqs?.length, t.slug).toBeGreaterThan(0);
    }
    const slugs = catalog.flatMap((c) => c.tools.map((t) => t.slug));
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs.length).toBeGreaterThanOrEqual(425);
  });
});
