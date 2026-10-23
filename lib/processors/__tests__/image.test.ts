import { describe, expect, it } from 'vitest';
import { planResize, searchQuality, rotatedSize, dataUrlBytes, mimeOf, RESIZE_PRESETS } from '@/lib/processors/modules/image';

// Canvas work is verified in the browser; these cover the pure helpers
describe('image helpers', () => {
  it('plans resizes for every fit mode', () => {
    const size = (p: ReturnType<typeof planResize>) => [p.width, p.height];
    expect(size(planResize(4000, 3000, { width: 800, fit: 'fit' }))).toEqual([800, 600]);
    expect(size(planResize(4000, 3000, { height: 300, fit: 'cover' }))).toEqual([400, 300]);
    expect(size(planResize(4000, 3000, { width: 500, height: 500, fit: 'fit' }))).toEqual([500, 375]);
    expect(size(planResize(4000, 3000, { width: 500, height: 500, fit: 'stretch' }))).toEqual([500, 500]);
    expect(size(planResize(801, 601, { fit: 'fit', percent: 50 }))).toEqual([401, 301]);

    const cover = planResize(4000, 3000, { width: 1000, height: 1000, fit: 'cover' });
    expect(cover).toMatchObject({ width: 1000, height: 1000, sx: 500, sy: 0, sw: 3000, sh: 3000, dw: 1000, dh: 1000 });

    const pad = planResize(4000, 3000, { width: 1000, height: 1000, fit: 'pad' });
    expect(pad).toMatchObject({ width: 1000, height: 1000, dx: 0, dy: 125, dw: 1000, dh: 750 });

    expect(() => planResize(10, 10, { fit: 'fit' })).toThrow(/width, a height/);
  });

  it('finds the best quality for a target size', async () => {
    // Fake encoder: size grows linearly with quality
    const encode = async (q: number) => Math.round(10_000 + q * 100_000);
    const r = await searchQuality(encode, 60_000);
    expect(r.reached).toBe(true);
    expect(r.size).toBeLessThanOrEqual(60_000);
    expect(r.quality).toBeGreaterThan(0.45);
    const impossible = await searchQuality(encode, 5_000);
    expect(impossible.reached).toBe(false);
  });

  it('computes rotated bounding boxes', () => {
    expect(rotatedSize(400, 200, 90)).toEqual({ width: 200, height: 400 });
    expect(rotatedSize(400, 200, 180)).toEqual({ width: 400, height: 200 });
    expect(rotatedSize(100, 100, 45)).toEqual({ width: 141, height: 141 });
  });

  it('reads data URLs and presets', () => {
    expect(dataUrlBytes('data:image/png;base64,AAAA')).toBe(3);
    expect(dataUrlBytes('data:image/png;base64,AAA=')).toBe(2);
    expect(mimeOf('data:image/webp;base64,xx')).toBe('image/webp');
    expect(RESIZE_PRESETS['youtube-thumbnail']).toEqual([1280, 720]);
  });
});
