import { describe, expect, it } from 'vitest';
import { contrastRatio, darkShade, designCss, hexToHsl, hslToHex, textOn } from '@/lib/design-tokens';
import { BrandingSchema, DEFAULT_BRANDING, DEFAULT_DESIGN, DesignSchema, fontVar, mergeSection } from '@/lib/site-config';
import { checkUpload, imageSize, sniffImage } from '@/lib/media';
import { changedFields, describeEntry, fieldLabel, formatValue } from '@/lib/audit';
import { safeNext } from '@/lib/account';

const png = (w: number, h: number) => {
  const b = new Uint8Array(32);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const v = new DataView(b.buffer);
  v.setUint32(16, w);
  v.setUint32(20, h);
  return b;
};
const text = (s: string) => new TextEncoder().encode(s);

describe('design tokens', () => {
  it('converts colours both ways', () => {
    expect(hexToHsl('#4F46E5')).toEqual([243.4, 75.4, 58.6]);
    expect(hexToHsl('#FFFFFF')).toEqual([0, 0, 100]);
    expect(hslToHex(243.4, 75.4, 58.6).toUpperCase()).toBe('#4F46E5');
  });

  it('measures contrast and picks readable button text', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#4F46E5', '#4F46E5')).toBe(1);
    expect(textOn('#4F46E5')).toBe('#F8FAFC');
    expect(textOn('#FACC15')).toBe('#1A1A1C');
    expect(textOn('#864FFE')).toBe('#F8FAFC');
  });

  it('brightens the brand colour for dark mode', () => {
    expect(hexToHsl(darkShade('#4F46E5'))[2]).toBeCloseTo(66.6, 0);
  });

  it('changes nothing but the font variables for the default design', () => {
    expect(designCss(DEFAULT_DESIGN, fontVar)).toBe(':root{--font-body:var(--font-inter);--font-heading-face:var(--font-inter-tight)}');
  });

  it('writes the brand colour for both themes', () => {
    const css = designCss({ ...DEFAULT_DESIGN, primary: '#059669' }, fontVar);
    expect(css).toContain(':root{--primary:');
    expect(css).toContain(':root.dark{--primary:');
    expect(css).toMatch(/--ring:161\.4 93\.5% 30\.4%/);
  });

  it('switches the neutral palette and corner sizes', () => {
    const css = designCss({ ...DEFAULT_DESIGN, neutral: 'zinc', radius: 'none', font: 'poppins', headingFont: 'lora' }, fontVar);
    expect(css).toContain('--muted:240 4.8% 95.9%');
    expect(css).toContain('--radius-lg:0rem');
    expect(css).toContain('--font-body:var(--font-poppins);--font-heading-face:var(--font-lora)');
    expect(css).toMatch(/:root\.dark\{[^}]*--background:240 10% 3\.9%/);
    expect(designCss({ ...DEFAULT_DESIGN, radius: 'xl' }, fontVar)).toContain('--radius-lg:1.3125rem');
  });

  it('can limit the rules to the admin preview and spell out every value', () => {
    const css = designCss(DEFAULT_DESIGN, fontVar, { scope: '[data-p]', full: true });
    expect(css.startsWith('[data-p]{')).toBe(true);
    expect(css).toContain('[data-p].dark{');
    expect(css).toContain('--border:240 12.5% 90.6%');
    expect(css).not.toContain(':root');
  });
});

describe('site settings', () => {
  it('keeps valid stored values and falls back to defaults for the rest', () => {
    const merged = mergeSection(BrandingSchema, DEFAULT_BRANDING, { siteName: 'ToolHub', logoIcon: 'not-an-icon', contactEmail: 'bad', unknown: 1 });
    expect(merged.siteName).toBe('ToolHub');
    expect(merged.logoIcon).toBe('check-circle');
    expect(merged.contactEmail).toBe('');
    expect('unknown' in merged).toBe(false);
    expect(mergeSection(DesignSchema, DEFAULT_DESIGN, null)).toEqual(DEFAULT_DESIGN);
  });

  it('validates branding and design input', () => {
    expect(BrandingSchema.safeParse(DEFAULT_BRANDING).success).toBe(true);
    expect(BrandingSchema.safeParse({ ...DEFAULT_BRANDING, siteName: '  ' }).success).toBe(false);
    expect(BrandingSchema.safeParse({ ...DEFAULT_BRANDING, logoImage: '../etc/passwd' }).success).toBe(false);
    expect(DesignSchema.safeParse({ ...DEFAULT_DESIGN, primary: 'red' }).success).toBe(false);
    expect(DesignSchema.safeParse({ ...DEFAULT_DESIGN, font: 'comic-sans' }).success).toBe(false);
  });
});

describe('uploads', () => {
  it('identifies images from their bytes', () => {
    expect(sniffImage(png(1, 1))).toBe('image/png');
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(sniffImage(new Uint8Array([0, 0, 1, 0, 1, 0]))).toBe('image/x-icon');
    expect(sniffImage(text('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBe('image/svg+xml');
    expect(sniffImage(text('<html><script>alert(1)</script></html>'))).toBeNull();
    expect(sniffImage(text('just text'))).toBeNull();
  });

  it('reads PNG dimensions', () => {
    expect(imageSize(png(1200, 630), 'image/png')).toEqual({ width: 1200, height: 630 });
  });

  it('enforces each purpose\'s types and size', () => {
    expect(checkUpload('logo', png(10, 10))).toEqual({ ok: true, type: 'image/png' });
    expect(checkUpload('og-image', text('<svg></svg>'))).toEqual({ ok: false, error: 'Share image must be one of: PNG, JPG' });
    const big = new Uint8Array(300 * 1024);
    big.set(png(64, 64));
    expect(checkUpload('favicon', big)).toEqual({ ok: false, error: 'Favicon must be under 256 KB' });
  });
});

describe('audit log', () => {
  it('lists only the fields that changed', () => {
    expect(changedFields({ a: 1, b: 'x', c: true }, { a: 1, b: 'y', c: false })).toEqual([
      { field: 'b', before: 'x', after: 'y' },
      { field: 'c', before: true, after: false },
    ]);
    expect(changedFields(undefined, { a: 1 })).toEqual([]);
  });

  it('describes entries in plain words', () => {
    expect(describeEntry({ action: 'update', entity: 'site', entityId: 'design' })).toBe('Updated Design system');
    expect(describeEntry({ action: 'upload', entity: 'media', entityId: 'x', after: { purpose: 'og-image' } })).toBe('Uploaded share image');
    expect(describeEntry({ action: 'create', entity: 'tool', entityId: 'x', after: { name: 'JSON Viewer' } })).toBe('Created tool "JSON Viewer"');
    expect(describeEntry({ action: 'delete', entity: 'short_link', entityId: 'x' })).toBe('Deleted short link');
    expect(fieldLabel('logoShowName')).toBe('Logo show name');
    expect(formatValue('')).toBe('(empty)');
    expect(formatValue(false)).toBe('Off');
  });
});

describe('return path after login', () => {
  it('allows only paths on this site', () => {
    expect(safeNext('/admin/dashboard')).toBe('/admin/dashboard');
    expect(safeNext('//evil.example')).toBeNull();
    expect(safeNext('/\\evil.example')).toBeNull();
    expect(safeNext('https://evil.example')).toBeNull();
    expect(safeNext(null)).toBeNull();
  });
});
