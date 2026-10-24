'use client';

import { coverUrl } from '@/lib/blog/articles';

const WIDTHS = [400, 700, 1000, 1400];

/**
 * Responsive cover photo: for Unsplash photos the browser picks the smallest width that fits the slot (Unsplash
 * resizes on its CDN); uploaded images are served as they are. If the photo cannot load it simply disappears,
 * leaving the coloured placeholder behind it.
 */
export function CoverImage({ image, alt, eager = false, sizes }: { image: string; alt: string; eager?: boolean; sizes: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Unsplash's CDN already resizes and serves modern formats
    <img
      src={coverUrl(image, 700)}
      srcSet={image.startsWith('media:') ? undefined : WIDTHS.map((w) => `${coverUrl(image, w)} ${w}w`).join(', ')}
      sizes={sizes}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={eager ? 'high' : undefined}
      onError={(e) => (e.currentTarget.style.display = 'none')}
    />
  );
}
