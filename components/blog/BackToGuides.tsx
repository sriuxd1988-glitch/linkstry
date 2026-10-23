'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export const LAST_LISTING_KEY = 'alltools-blog-listing';

/** Link back to the guide list, keeping the category, search and view the reader came from */
export function BackToGuides({ className, children }: { className?: string; children: React.ReactNode }) {
  const [href, setHref] = useState('/blog');
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(LAST_LISTING_KEY);
      if (saved?.startsWith('/blog')) setHref(saved);
    } catch {
      // storage unavailable - plain /blog is fine
    }
  }, []);
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}
