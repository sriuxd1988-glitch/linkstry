import { describe, expect, it } from 'vitest';
import { csvCell, toCsv } from '@/lib/csv';
import { AdsSchema, DEFAULT_ADS, DEFAULT_SYSTEM, SystemSchema } from '@/lib/site-config';
import { overall } from '@/lib/health';

describe('CSV export', () => {
  it('quotes commas, quotes and line breaks', () => {
    expect(csvCell('plain')).toBe('plain');
    expect(csvCell('a, b')).toBe('"a, b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('line\nbreak')).toBe('"line\nbreak"');
    expect(csvCell(null)).toBe('');
    expect(csvCell(new Date('2026-10-24T05:00:00Z'))).toBe('2026-10-24T05:00:00.000Z');
  });

  it('stops spreadsheet formulas typed by visitors', () => {
    expect(csvCell('=HYPERLINK("http://evil","click")')).toBe('"\'=HYPERLINK(""http://evil"",""click"")"');
    expect(csvCell('+1 555')).toBe("'+1 555");
    expect(csvCell('-2')).toBe("'-2");
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
  });

  it('builds a file Excel reads correctly', () => {
    const csv = toCsv([{ a: 'x', b: 1 }], [
      { header: 'A', value: (r) => r.a },
      { header: 'B', value: (r) => r.b },
    ]);
    expect(csv).toBe('﻿A,B\r\nx,1\r\n');
  });
});

describe('system settings', () => {
  it('accepts only the verification code, not the whole tag', () => {
    expect(SystemSchema.safeParse(DEFAULT_SYSTEM).success).toBe(true);
    expect(SystemSchema.safeParse({ ...DEFAULT_SYSTEM, googleVerification: 'abc-DEF_123' }).success).toBe(true);
    expect(SystemSchema.safeParse({ ...DEFAULT_SYSTEM, googleVerification: '<meta name="google-site-verification" content="x">' }).success).toBe(false);
    expect(SystemSchema.safeParse({ ...DEFAULT_SYSTEM, maintenanceTitle: '' }).success).toBe(false);
  });
});

describe('ads', () => {
  const ad = { id: 'abc12345', name: 'Bank', placement: 'tool-bottom', image: 'cmabcdefghij12', href: 'https://bank.example', alt: 'Bank loans', active: true };

  it('needs an image, a safe link and a description', () => {
    expect(AdsSchema.safeParse({ ...DEFAULT_ADS, units: [ad] }).success).toBe(true);
    expect(AdsSchema.safeParse({ ...DEFAULT_ADS, units: [{ ...ad, image: '' }] }).success).toBe(false);
    expect(AdsSchema.safeParse({ ...DEFAULT_ADS, units: [{ ...ad, href: 'javascript:alert(1)' }] }).success).toBe(false);
    expect(AdsSchema.safeParse({ ...DEFAULT_ADS, units: [{ ...ad, alt: '' }] }).success).toBe(false);
    expect(AdsSchema.safeParse({ ...DEFAULT_ADS, units: [{ ...ad, placement: 'popup' }] }).success).toBe(false);
  });
});

describe('health', () => {
  it('reports the worst state', () => {
    const c = (state: 'ok' | 'warn' | 'fail' | 'info') => ({ group: 'g', name: state, state, detail: '' });
    expect(overall([c('ok'), c('info')])).toBe('ok');
    expect(overall([c('ok'), c('warn')])).toBe('warn');
    expect(overall([c('warn'), c('fail'), c('ok')])).toBe('fail');
  });
});
