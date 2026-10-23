'use client';

import { unsplashUrl } from '@/lib/blog/articles';

const WIDTHS = [400, 700, 1000, 1400];

/**
 * Responsive Unsplash photo: the browser picks the smallest width that fits the slot
 * (Unsplash resizes on its CDN). If the photo cannot load it simply disappears,
 * leaving the coloured placeholder behind it.
 */
export function CoverImage({ image, alt, eager = false, sizes }: { image: string; alt: string; eager?: boolean; sizes: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Unsplash's CDN already resizes and serves modern formats
    <img
      src={unsplashUrl(image, 700)}
      srcSet={WIDTHS.map((w) => `${unsplashUrl(image, w)} ${w}w`).join(', ')}
      sizes={sizes}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={eager ? 'high' : undefined}
      onError={(e) => (e.currentTarget.style.display = 'none')}
    />
  );
}
