import { describe, expect, it } from 'vitest';
import { groupedResults, normalise, search, type SearchItem } from '@/lib/search';

const items: SearchItem[] = [
  { kind: 'tool', title: 'Base64 Encode/Decode', href: '/tools/base64-encode-decode', subtitle: 'Encode text to Base64 or decode it back', keywords: 'Text & Encoding' },
  { kind: 'tool', title: 'Image Compressor', href: '/tools/image-compressor', subtitle: 'Make images smaller', keywords: 'Image Tools' },
  { kind: 'tool', title: 'Hash Generator', href: '/tools/hash-generator', subtitle: 'MD5, SHA-1 and SHA-256 hashes', keywords: 'Security & Hashing' },
  { kind: 'tool', title: 'Random Password Generator', href: '/tools/random-password-generator', subtitle: 'Strong passwords', keywords: 'Security' },
  { kind: 'tool', title: 'Text to Base64', href: '/tools/text-to-base64', subtitle: 'Convert text', keywords: 'Text & Encoding' },
  { kind: 'category', title: 'Image Tools', href: '/categories/image-tools', subtitle: '12 tools' },
  { kind: 'guide', title: 'Image Compressor', href: '/blog/image-compressor', subtitle: 'Image Tools guide' },
];

const titles = (q: string) => search(items, q).map((h) => `${h.kind}:${h.title}`);

describe('global search', () => {
  it('normalises punctuation and accents', () => {
    expect(normalise('Base64-Encode/Decode')).toBe('base64 encode decode');
    expect(normalise('Café')).toBe('cafe');
  });

  it('ranks title prefixes first and tools above guides', () => {
    expect(titles('base')[0]).toBe('tool:Base64 Encode/Decode');
    expect(titles('image compressor')).toEqual(['tool:Image Compressor', 'guide:Image Compressor']);
    expect(titles('image')[0]).toBe('tool:Image Compressor');
    expect(titles('image')).toContain('category:Image Tools');
  });

  it('matches descriptions, synonyms and split words', () => {
    expect(titles('md5')).toEqual(['tool:Hash Generator']);
    expect(titles('photo')[0]).toBe('tool:Image Compressor');
    expect(titles('pw gen')[0]).toBe('tool:Random Password Generator');
    expect(titles('base 64')).toContain('tool:Base64 Encode/Decode');
  });

  it('maps everyday calculator words to the tools', () => {
    const calcs: SearchItem[] = [
      { kind: 'tool', title: 'Home Loan EMI Calculator', href: '/tools/home-loan-emi-calculator', subtitle: 'Monthly EMI for a home loan' },
      { kind: 'tool', title: 'Car Loan EMI Calculator', href: '/tools/car-loan-emi-calculator', subtitle: 'EMI for a car loan' },
      { kind: 'tool', title: 'Between Dates Calculator', href: '/tools/between-dates-calculator', subtitle: 'Count days between dates' },
      { kind: 'tool', title: 'Exponent Calculator', href: '/tools/exponent-calculator', subtitle: 'Powers and roots' },
    ];
    const top = (q: string) => search(calcs, q)[0]?.title;
    expect(top('mortgage')).toBe('Home Loan EMI Calculator');
    expect(top('auto loan')).toBe('Car Loan EMI Calculator');
    expect(top('amortization')).toBeDefined();
    expect(top('date difference')).toBe('Between Dates Calculator');
    expect(top('square root')).toBe('Exponent Calculator');
  });

  it('needs every word to match, and ignores empty queries', () => {
    expect(titles('image password')).toEqual([]);
    expect(search(items, '   ')).toEqual([]);
  });

  it('groups and caps results', () => {
    const { total, groups } = groupedResults(items, 'image', { tool: 1, category: 1, guide: 1 });
    expect(total).toBe(3);
    expect(groups.map((g) => g.kind)).toEqual(['tool', 'category', 'guide']);
  });
});
