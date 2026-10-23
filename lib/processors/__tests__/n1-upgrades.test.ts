import { describe, expect, it } from 'vitest';
import { processors as calc } from '@/lib/processors/modules/calc';
import { processors as fun } from '@/lib/processors/modules/fun';
import { embedCode, isEmbeddable } from '@/lib/embed';
import nextConfig from '@/next.config';
import { run } from './helpers';

describe('Home loan upgrade', () => {
  const base = { principal: 5000000, rate: 8.5, tenure: 20, currency: 'INR' };

  it('keeps the plain EMI result unchanged', async () => {
    const r = await run(calc, 'home-loan-emi-calculator', base);
    expect(r.stats['Monthly payment (EMI)']).toBe('₹43,391.16');
    expect(r.stats['Number of payments']).toBe(240);
    expect(r.moreCharts[0]).toMatchObject({ type: 'line', title: 'Loan balance by year' });
    expect(r.moreCharts[0].series).toHaveLength(1);
  });

  it('shows the payoff date and the effect of prepayments', async () => {
    const r = await run(calc, 'home-loan-emi-calculator', { ...base, more: true, startDate: '2026-12-05', extraMonthly: 5000 });
    expect(r.stats).toMatchObject({ 'Interest saved by prepaying': '₹13,89,249.71', 'Loan ends earlier by': '4 years 5 months', 'First EMI': 'Dec 2026', 'Last EMI (payoff date)': 'Jun 2042', 'Number of payments': 187 });
    expect(r.table.headers).toEqual(['Year', 'Year ends', 'Principal paid', 'Interest paid', 'Prepaid', 'Balance left']);
    expect(r.moreCharts[0].series.map((s: { name: string }) => s.name)).toEqual(['With prepayments', 'Without prepayments']);
  });

  it('adds property tax, insurance and maintenance to the monthly outgo', async () => {
    const r = await run(calc, 'home-loan-emi-calculator', { ...base, costs: true, propertyTax: 12000, insurance: 6000, maintenance: 3000 });
    expect(r.stats['Total monthly outgo']).toBe('₹47,891.16');
    expect(r.chart.items.map((i: { label: string }) => i.label)).toEqual(['Principal and interest', 'Property tax', 'Insurance', 'Maintenance']);
  });

  it('ignores hidden fields while their section is switched off', async () => {
    const r = await run(calc, 'home-loan-emi-calculator', { ...base, startDate: '2026-12-05', extraMonthly: 5000, propertyTax: 12000 });
    expect(r.stats['Number of payments']).toBe(240);
    expect(r.stats['Last EMI (payoff date)']).toBeUndefined();
    expect(r.stats['Total monthly outgo']).toBeUndefined();
  });

  it('rejects a one-time prepayment outside the loan term', async () => {
    await expect(run(calc, 'loan-emi-calculator', { ...base, more: true, oneTime: 100000, oneTimeMonth: 500 })).rejects.toThrow(/Make the one-time/);
  });
});

describe('BMI upgrade', () => {
  it('adds the Ponderal Index and the other unit', async () => {
    const r = await run(fun, 'bmi-calculator', { units: 'metric', weightKg: 70, heightCm: 175 });
    expect(r.stats['Ponderal Index']).toBe('13.1 kg/m³');
    expect(r.stats['Healthy range in pounds']).toBe('124.9 lb - 168.1 lb');
    expect(r.stats['BMI Prime']).toBe('0.91');
  });

  it('applies the Asian / Indian cut-offs', async () => {
    const who = await run(fun, 'bmi-calculator', { units: 'metric', weightKg: 68, heightCm: 168 });
    const asian = await run(fun, 'bmi-calculator', { units: 'metric', weightKg: 68, heightCm: 168, standard: 'asian' });
    expect(who.stats.Category).toBe('Healthy weight');
    expect(asian.stats.Category).toBe('Overweight');
    expect(asian.stats['Healthy weight range']).toBe('52.2 kg - 64.6 kg');
  });

  it('names the WHO obesity class', async () => {
    const r = await run(fun, 'bmi-calculator', { units: 'metric', weightKg: 115, heightCm: 170 });
    expect(r.stats.Category).toBe('Obesity (obesity class ii)');
  });
});

describe('Embeddable calculators', () => {
  it('allows only published calculators', () => {
    expect(isEmbeddable({ status: 'PUBLISHED', processorConfig: { module: 'calc', layout: 'calculator' } } as never)).toBe(true);
    expect(isEmbeddable({ status: 'PUBLISHED', processorConfig: { module: 'network' } } as never)).toBe(false);
    expect(isEmbeddable({ status: 'DRAFT', processorConfig: { module: 'calc', layout: 'calculator' } } as never)).toBe(false);
  });

  it('builds embed code that only listens to this site', () => {
    const code = embedCode({ origin: 'https://alltools.example', slug: 'sip-calculator', name: 'SIP Calculator', theme: 'dark', height: 720 });
    expect(code).toContain('src="https://alltools.example/embed/sip-calculator?theme=dark"');
    expect(code).toContain("e.origin==='https://alltools.example'");
    expect(code).toContain('<a href="https://alltools.example/tools/sip-calculator">SIP Calculator</a> by AllTools');
  });

  it('lets only /embed pages be framed by other sites', async () => {
    const rules = await nextConfig.headers!();
    const embed = rules.find((r) => r.source.startsWith('/embed'))!;
    const rest = rules.find((r) => !r.source.startsWith('/embed'))!;
    const csp = (rs: typeof rules[number]) => rs.headers.find((h) => h.key === 'Content-Security-Policy')!.value;
    expect(csp(embed)).toContain('frame-ancestors *');
    expect(embed.headers.some((h) => h.key === 'X-Frame-Options')).toBe(false);
    expect(csp(rest)).toContain("frame-ancestors 'none'");
    expect(rest.headers.find((h) => h.key === 'X-Frame-Options')?.value).toBe('DENY');
    expect(new RegExp(`^${rest.source.replace('/:path', '/')}$`).test('/embed/x')).toBe(false);
  });
});
