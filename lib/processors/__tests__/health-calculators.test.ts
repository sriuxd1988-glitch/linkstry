import { describe, expect, it } from 'vitest';
import { processors as health } from '@/lib/processors/modules/health';
import { c5Calculators } from '@/prisma/catalog/calculators-c5';
import { catalog } from '@/prisma/catalog';
import { CALCULATOR_GROUPS } from '@/lib/calculator-groups';
import { resolveDateToken } from '@/lib/calc-url';
import { run } from './helpers';

/** Starting values from the catalog (date tokens resolved), overridden by an example's input */
function inputsFor(slug: string, extra: Record<string, unknown> = {}) {
  const t = c5Calculators.find((c) => c.slug === slug)!;
  const input: Record<string, unknown> = {};
  for (const o of t.processorConfig.options as { key: string; default?: unknown }[]) {
    if (o.default === undefined || o.default === '') continue;
    input[o.key] = typeof o.default === 'string' && o.default.startsWith('today') ? resolveDateToken(o.default) : o.default;
  }
  return { ...input, ...extra };
}
const r = (slug: string, extra: Record<string, unknown> = {}) => run(health, slug, inputsFor(slug, extra));
const stats = async (slug: string, extra: Record<string, unknown> = {}) => JSON.stringify((await r(slug, extra)).stats);

describe('C5 health calculators', () => {
  it('runs every guide example and shows a result', async () => {
    for (const t of c5Calculators) {
      for (const ex of t.guide!.examples ?? []) {
        const out = await r(t.slug, ex.input as Record<string, unknown>);
        expect(Object.keys(out.stats ?? {}).length, `${t.slug} / ${ex.label}`).toBeGreaterThan(0);
      }
    }
  });

  it('matches the worked examples in the guides', async () => {
    expect(await stats('bmr-calculator')).toContain('1,340 kcal');
    expect(await stats('macro-calculator')).toContain('2,077 kcal');
    expect(await stats('macro-calculator')).toContain('130 g');
    expect(await stats('calories-burned-calculator')).toContain('175 kcal');
    expect(await stats('weight-loss-calculator')).toContain('1,472 kcal');
    expect(await stats('weight-loss-calculator')).toContain('20 weeks');
    expect(await stats('body-fat-calculator')).toContain('29.4%');
    expect(await stats('body-fat-calculator', { sex: 'male', weightKg: 80, heightCm: 178, neck: 38, waist: 85 })).toContain('13.1 kg');
    expect(await stats('ideal-weight-calculator')).toContain('57.7 kg');
    expect(await stats('lean-body-mass-calculator')).toContain('61.4 kg');
    expect(await stats('waist-to-hip-ratio-calculator')).toContain('0.78');
    expect(await stats('one-rep-max-calculator')).toContain('114.8 kg');
    expect(await stats('target-heart-rate-calculator')).toContain('142-166 bpm');
    expect(await stats('vo2-max-calculator')).toContain('48.5');
    expect(await stats('sleep-calculator')).toContain('9:15 PM');
    expect(await stats('water-intake-calculator')).toContain('2.8 L');
    expect(await stats('protein-calculator')).toContain('84-112 g');
    expect(await stats('due-date-calculator', { date: '2026-01-01' })).toContain('8 Oct 2026');
    expect(await stats('pregnancy-week-calculator', { date: '2026-01-01', asOf: '2026-05-21' })).toContain('20 weeks');
    expect(await stats('ovulation-calculator', { lmp: '2026-01-01' })).toContain('15 Jan 2026');
    expect(await stats('conception-calculator', { date: '2026-10-08' })).toContain('15 Jan 2026');
    expect(await stats('period-calculator', { lmp: '2026-01-01' })).toBeTruthy();
    expect(await stats('pregnancy-weight-gain-calculator')).toContain('Within the recommended range');
  });

  it('handles imperial units the same as metric', async () => {
    const metric = (await r('bmr-calculator', { units: 'metric', weightKg: 80, heightCm: 182.88 })).stats;
    const imperial = (await r('bmr-calculator', { units: 'imperial', weightLb: 80 / 0.45359237, heightFt: 6, heightIn: 0 })).stats;
    expect(imperial).toEqual(metric);
  });

  it('explains impossible inputs', async () => {
    await expect(r('weight-loss-calculator', { goalKg: 75 })).rejects.toThrow(/Your goal/);
    await expect(r('body-fat-calculator', { neck: 80, waist: 70 })).rejects.toThrow(/Your waist/);
    await expect(r('due-date-calculator', { date: '2099-01-01' })).rejects.toThrow(/That date/);
  });

  it('puts every page in a known group with a formula, worked example and FAQ', () => {
    const groups = new Set(CALCULATOR_GROUPS.map((g) => g.slug));
    expect(c5Calculators).toHaveLength(20);
    for (const t of c5Calculators) {
      expect(groups.has(t.processorConfig.group), t.slug).toBe(true);
      expect(t.guide?.formula?.length, t.slug).toBeGreaterThan(0);
      expect(t.guide?.workedExamples?.length, t.slug).toBeGreaterThan(0);
      expect(t.faqs?.length, t.slug).toBeGreaterThan(0);
    }
    const slugs = catalog.flatMap((c) => c.tools.map((t) => t.slug));
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs.length).toBeGreaterThanOrEqual(339);
  });
});
