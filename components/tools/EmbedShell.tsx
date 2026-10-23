'use client';

import { useEffect, useRef } from 'react';

/**
 * Wrapper for a calculator shown inside another website: tells the host page how tall the content is,
 * so the iframe can resize. (The ?theme= choice is applied by the site ThemeProvider.)
 */
export function EmbedShell({ slug, children }: { slug: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.parent === window || !ref.current) return;
    let last = 0;
    const send = () => {
      const height = Math.ceil(document.documentElement.scrollHeight);
      if (height === last) return;
      last = height;
      // Only the height and which calculator - nothing the visitor typed
      window.parent.postMessage({ type: 'alltools:height', slug, height }, '*');
    };
    const observer = new ResizeObserver(send);
    observer.observe(ref.current);
    send();
    return () => observer.disconnect();
  }, [slug]);

  return <div ref={ref}>{children}</div>;
}
