import { describe, expect, it } from 'vitest';
import { processors as maths } from '@/lib/processors/modules/maths';
import { c6Calculators } from '@/prisma/catalog/calculators-c6';
import { catalog } from '@/prisma/catalog';
import { CALCULATOR_GROUPS } from '@/lib/calculator-groups';
import { resolveDateToken } from '@/lib/calc-url';
import { run } from './helpers';

/** Starting values from the catalog (date tokens resolved), overridden by an example's input */
function inputsFor(slug: string, extra: Record<string, unknown> = {}) {
  const t = c6Calculators.find((c) => c.slug === slug)!;
  const input: Record<string, unknown> = {};
  for (const o of t.processorConfig.options as { key: string; default?: unknown }[]) {
    if (o.default === undefined || o.default === '') continue;
    input[o.key] = typeof o.default === 'string' && o.default.startsWith('today') ? resolveDateToken(o.default) : o.default;
  }
  return { ...input, ...extra };
}
const r = (slug: string, extra: Record<string, unknown> = {}) => run(maths, slug, inputsFor(slug, extra));
const stats = async (slug: string, extra: Record<string, unknown> = {}) => JSON.stringify((await r(slug, extra)).stats);

describe('C6 math, education and date calculators', () => {
  it('runs every guide example and shows a result', async () => {
    for (const t of c6Calculators) {
      for (const ex of t.guide!.examples ?? []) {
        const out = await r(t.slug, ex.input as Record<string, unknown>);
        expect(Object.keys(out.stats ?? {}).length, `${t.slug} / ${ex.label}`).toBeGreaterThan(0);
      }
    }
  });

  it('matches the worked examples in the guides', async () => {
    expect(await stats('fraction-calculator')).toContain('"Answer":"5/6"');
    expect(await stats('fraction-calculator', { a: '18/24', op: 'simplify' })).toContain('3/4');
    expect(await stats('lcm-gcf-calculator')).toContain('"LCM":"180"');
    expect(await stats('prime-number-checker')).toContain('"Next prime":"101"');
    expect(await stats('prime-number-checker', { number: 360 })).toContain('"Number of divisors":"24"');
    expect(await stats('exponent-calculator')).toContain('1,024');
    expect(await stats('exponent-calculator', { mode: 'root', base: 144, exponent: 2 })).toContain('"Root":"12"');
    expect(await stats('log-calculator')).toContain('"3"');
    expect(await stats('log-calculator', { x: 20, base: 'e' })).toContain('2.995732');
    expect(await stats('quadratic-equation-solver')).toContain('(1.5, -0.25)');
    expect(await stats('quadratic-equation-solver', { a: 1, b: 2, c: 5 })).toContain('-1 + 2i');
    expect(await stats('pythagorean-theorem-calculator')).toContain('"Hypotenuse c":"5"');
    expect(await stats('triangle-calculator', { mode: 'sas', a: 5, b: 7, C: 60 })).toContain('15.155');
    expect(await stats('circle-calculator')).toContain('78.53981634');
    expect(await stats('permutation-combination-calculator')).toContain('720');
    expect(await stats('permutation-combination-calculator', { n: 49, r: 6 })).toContain('13,983,816');
    expect(await stats('ratio-calculator')).toContain('2 : 3');
    expect(await stats('ratio-calculator', { mode: 'divide', ratio: '2:3', amount: 1000 })).toContain('"Share 2":"600"');
    expect(await stats('rounding-calculator')).toContain('"Rounded":"3.14"');
    expect(await stats('scientific-notation-converter')).toContain('4.5 × 10^-4');
    expect(await stats('cgpa-calculator')).toContain('"CGPA":"8.44"');
    expect(await stats('cgpa-calculator', { mode: 'convert', cgpa: 8.5, scale: 'cbse' })).toContain('80.75%');
    expect(await stats('marks-percentage-calculator')).toContain('84.80%');
    expect(await stats('attendance-calculator')).toContain('"Classes you must attend in a row":"30"');
    expect(await stats('final-grade-calculator')).toContain('92.0%');
    expect(await stats('countdown-calculator', { target: '2026-12-25', from: '2026-10-23' })).toContain('"Days to go":"63"');
    expect(await stats('leap-year-checker', { year: 1900 })).toContain('"Days in February":"28"');
    expect(await stats('working-days-calculator')).toContain('"Working days":"21"');
    expect(await stats('working-days-calculator', { weekend: 'second-fourth-sat', holidays: '' })).toContain('"Working days":"25"');
    expect(await stats('time-calculator')).toContain('4:30:00');
    expect(await stats('time-calculator')).toContain('13:30');
    expect(await stats('week-number-calculator', { date: '2026-10-23' })).toContain('Week 43');
    expect(await stats('week-number-calculator', { date: '2027-01-01' })).toContain('Week 53 of 2026');
  });

  it('explains impossible inputs', async () => {
    await expect(r('fraction-calculator', { op: '÷', b: '0' })).rejects.toThrow(/You cannot/);
    await expect(r('triangle-calculator', { a: 1, b: 2, c: 3 })).rejects.toThrow(/These sides/);
    await expect(r('log-calculator', { x: -5 })).rejects.toThrow(/Logarithms/);
    await expect(r('attendance-calculator', { attended: 60 })).rejects.toThrow(/Classes attended/);
  });

  it('puts every page in a known group with a formula, worked example and FAQ', () => {
    const groups = new Set(CALCULATOR_GROUPS.map((g) => g.slug));
    expect(c6Calculators).toHaveLength(22);
    for (const t of c6Calculators) {
      expect(groups.has(t.processorConfig.group), t.slug).toBe(true);
      expect(t.guide?.formula?.length, t.slug).toBeGreaterThan(0);
      expect(t.guide?.workedExamples?.length, t.slug).toBeGreaterThan(0);
      expect(t.faqs?.length, t.slug).toBeGreaterThan(0);
    }
    const slugs = catalog.flatMap((c) => c.tools.map((t) => t.slug));
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs.length).toBeGreaterThanOrEqual(361);
  });
});
