import { describe, expect, it } from 'vitest';
import { compactMoney, formatGrouped, formatMoney, guessCurrency } from '@/lib/money';
import { niceTicks } from '@/lib/chart-spec';
import { decodeInputs, encodeInputs, resolveDateToken } from '@/lib/calc-url';
import { CALCULATOR_GROUPS } from '@/lib/calculator-groups';
import { CALCULATOR_UPGRADES } from '@/prisma/catalog/calculator-upgrades';
import { processors as calc } from '@/lib/processors/modules/calc';
import { processors as fun } from '@/lib/processors/modules/fun';
import { processors as invest } from '@/lib/processors/modules/invest';
import { processors as finance } from '@/lib/processors/modules/finance';
import { c2Calculators } from '@/prisma/catalog/calculators-c2';
import { c3Calculators } from '@/prisma/catalog/calculators-c3';
import { c4Calculators } from '@/prisma/catalog/calculators-c4';
import { c5Calculators } from '@/prisma/catalog/calculators-c5';
import { c6Calculators } from '@/prisma/catalog/calculators-c6';
import { c7Calculators } from '@/prisma/catalog/calculators-c7';
import { n2Calculators } from '@/prisma/catalog/calculators-n2';
import { n3Calculators } from '@/prisma/catalog/calculators-n3';
import { n4Calculators } from '@/prisma/catalog/calculators-n4';
import { n5Calculators } from '@/prisma/catalog/calculators-n5';
import { processors as home } from '@/lib/processors/modules/home';
import { processors as science } from '@/lib/processors/modules/science';
import { processors as mathplus } from '@/lib/processors/modules/mathplus';
import { processors as tvm } from '@/lib/processors/modules/tvm';
import { processors as practical } from '@/lib/processors/modules/practical';
import { processors as maths } from '@/lib/processors/modules/maths';
import { processors as health } from '@/lib/processors/modules/health';
import { processors as market } from '@/lib/processors/modules/market';
import { catalog } from '@/prisma/catalog';
import { run } from './helpers';

describe('Money formatting', () => {
  it('uses each currency\'s own grouping', () => {
    expect(formatMoney(1120179.45, 'INR')).toBe('₹11,20,179.45');
    expect(formatMoney(1120179.45, 'USD')).toBe('$1,120,179.45');
    expect(formatMoney(-50, 'GBP')).toBe('-£50.00');
    expect(formatMoney(1234.5, 'JPY')).toBe('￥1,235');
    expect(formatGrouped(1234567, 'INR')).toBe('12,34,567');
  });

  it('shortens big amounts', () => {
    expect(compactMoney(1120179, 'INR')).toBe('₹11.2 L');
    expect(compactMoney(15000000, 'INR')).toBe('₹1.5 Cr');
    expect(compactMoney(100000000, 'INR')).toBe('₹10 Cr');
    expect(compactMoney(101638465255, 'INR')).toBe('₹10,164 Cr');
    expect(compactMoney(1120179, 'USD')).toBe('$1.12M');
    expect(compactMoney(100, 'USD')).toBe('$100');
    expect(compactMoney(-2500, 'EUR')).toBe('-€2.5K');
  });

  it('guesses the currency from time zone and language', () => {
    expect(guessCurrency('Asia/Kolkata', 'en-US')).toBe('INR');
    expect(guessCurrency('UTC', 'en-IN')).toBe('INR');
    expect(guessCurrency('Europe/London', 'en-GB')).toBe('GBP');
    expect(guessCurrency('Europe/Berlin', 'de-DE')).toBe('EUR');
    expect(guessCurrency('America/New_York', 'en-US')).toBe('USD');
  });
});

describe('Chart axes', () => {
  it('uses round steps that cover the maximum', () => {
    expect(niceTicks(1120179)).toEqual([0, 500000, 1000000, 1500000]);
    expect(niceTicks(97)).toEqual([0, 25, 50, 75, 100]);
    expect(niceTicks(0)).toEqual([0]);
  });
});

describe('Calculator links', () => {
  it('round-trips inputs through the address', () => {
    const qs = encodeInputs(['principal', 'rate', 'tenure', 'empty', 'currency'], { principal: 500000, rate: 9, tenure: 5, empty: '', currency: 'INR' });
    expect(qs).toBe('principal=500000&rate=9&tenure=5&currency=INR');
    expect(decodeInputs(`?${qs}&evil=1`, ['principal', 'rate', 'currency'])).toEqual({ principal: '500000', rate: '9', currency: 'INR' });
    expect(decodeInputs('?weighted=true', ['weighted'], ['weighted'])).toEqual({ weighted: true });
  });

  it('turns "today" defaults into dates', () => {
    const now = new Date(2026, 9, 23);
    expect(resolveDateToken('today', now)).toBe('2026-10-23');
    expect(resolveDateToken('today+100', now)).toBe('2027-01-31');
    expect(resolveDateToken('today-23', now)).toBe('2026-09-30');
    expect(resolveDateToken('2026-01-01', now)).toBeNull();
  });
});

describe('Upgraded calculators', () => {
  const calculators = catalog.find((g) => g.category === 'calculators')!.tools;

  it('puts every calculator in a known group, with the live layout and a formula', () => {
    const groups = new Set(CALCULATOR_GROUPS.map((g) => g.slug));
    for (const t of calculators) {
      expect(groups.has(t.processorConfig.group), t.slug).toBe(true);
      if ('widget' in t.processorConfig) continue;
      expect(t.processorConfig.layout, t.slug).toBe('calculator');
      expect(t.guide?.formula?.length, t.slug).toBeGreaterThan(0);
      expect(t.guide?.workedExamples?.length, t.slug).toBeGreaterThan(0);
    }
    expect(Object.keys(CALCULATOR_UPGRADES)).toHaveLength(calculators.length - c2Calculators.length - c3Calculators.length - c4Calculators.length - c5Calculators.length - c6Calculators.length - c7Calculators.length - n2Calculators.length - n3Calculators.length - n4Calculators.length - n5Calculators.length - 1);
  });

  it('gives every option a sensible starting value so a result shows at once', async () => {
    const mods: Record<string, typeof calc> = { calc, fun, invest, finance, market, health, maths, practical, tvm, mathplus, science, home };
    for (const t of calculators) {
      if ('widget' in t.processorConfig) continue;
      const input: Record<string, unknown> = { ...(t.processorConfig.defaults ?? {}) };
      for (const o of t.processorConfig.options as { key: string; default?: unknown; showWhen?: unknown }[]) if (o.default !== undefined && !(o.key in input)) input[o.key] = o.default;
      for (const [k, v] of Object.entries(input)) if (typeof v === 'string' && v.startsWith('today')) input[k] = resolveDateToken(v);
      if (t.processorConfig.currency) input.currency = 'INR';
      const out = await run(mods[t.processorConfig.module], t.slug, input);
      expect(Object.keys(out.stats ?? {}).length, t.slug).toBeGreaterThan(0);
    }
  });

  it('formats amounts in the chosen currency and explains the working', async () => {
    const emi = await run(calc, 'loan-emi-calculator', { principal: 500000, rate: 9, tenure: 5, currency: 'INR' });
    expect(emi.stats['Monthly payment (EMI)']).toBe('₹10,379.18');
    expect(emi.steps[2]).toContain('= ₹10,379.18');
    expect(emi.chart).toMatchObject({ type: 'donut', items: [{ label: 'Principal', value: 500000 }, { label: 'Interest' }] });
    const tax = await run(calc, 'sales-tax-calculator', { mode: 'add', amount: 100, rate: 10, currency: 'USD' });
    expect(Object.keys(tax.stats)[0]).toBe('Total with tax');
    expect(tax.stats['Total with tax']).toBe('$110.00');
    const gst = await run(calc, 'gst-calculator', { mode: 'remove', amount: 2100, rate: '5' });
    expect(Object.keys(gst.stats)[0]).toBe('Taxable value');
    const profit = await run(fun, 'profit-calculator', { cost: 60, price: 100, quantity: 10, currency: 'EUR' });
    expect(Object.keys(profit.stats)[0]).toBe('Profit');
    expect(profit.stats.Profit).toBe('€400.00');
    const interest = await run(fun, 'interest-calculator', { principal: 1000, rate: 5, years: 3, currency: 'USD' });
    expect(interest.chart.series.map((s: { name: string }) => s.name)).toEqual(['Deposits', 'Interest']);
    expect(interest.chart.labels).toEqual(['Y1', 'Y2', 'Y3']);
    const bmi = await run(fun, 'bmi-calculator', { units: 'metric', weightKg: 70, heightCm: 175 });
    expect(bmi.chart).toMatchObject({ type: 'scale', valueLabel: '22.9' });
    const cpm = await run(calc, 'cpm-calculator', { solve: 'impressions', cost: 1000, cpm: 8 });
    expect(Object.keys(cpm.stats)[0]).toBe('Impressions');
  });
});
