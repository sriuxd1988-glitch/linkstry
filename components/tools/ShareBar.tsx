'use client';

import { useState } from 'react';
import { Check, Link2 } from 'lucide-react';

/** Share links for a tool page. The address is built in the browser, so it always matches this site. */
export function ShareBar({ slug, title }: { slug: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const url = () => `${window.location.origin}/tools/${slug}`;
  const open = (href: string) => window.open(href, '_blank', 'noopener,noreferrer,width=640,height=560');
  const targets: { name: string; href: () => string; icon: React.ReactNode }[] = [
    {
      name: 'WhatsApp',
      href: () => `https://wa.me/?text=${encodeURIComponent(`${title} - ${url()}`)}`,
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
          <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.6 0-3.1-.4-4.4-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3Z" />
        </svg>
      ),
    },
    {
      name: 'X',
      href: () => `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url())}`,
      icon: (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
          <path d="M18.2 2.3h3.4l-7.4 8.4 8.7 11.5h-6.8l-5.3-7-6.1 7H1.3l7.9-9L.8 2.3h7l4.8 6.4 5.6-6.4Zm-1.2 17.9h1.9L7 4.2H5Z" />
        </svg>
      ),
    },
    {
      name: 'Facebook',
      href: () => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url())}`,
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
          <path d="M13.5 22v-8.2h2.8l.4-3.2h-3.2V8.5c0-.9.3-1.6 1.6-1.6h1.7V4.1a23 23 0 0 0-2.5-.1c-2.5 0-4.2 1.5-4.2 4.3v2.3H7.3v3.2h2.8V22Z" />
        </svg>
      ),
    },
    {
      name: 'LinkedIn',
      href: () => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url())}`,
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
          <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.5h4v11H3v-11Zm7 0h3.8v1.6h.1a4.2 4.2 0 0 1 3.8-2c4 0 4.8 2.6 4.8 6.1v5.3h-4v-4.7c0-1.1 0-2.6-1.6-2.6s-1.9 1.2-1.9 2.5v4.8h-4v-11Z" />
        </svg>
      ),
    },
  ];

  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Share">
      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Share</span>
      {targets.map((t) => (
        <button key={t.name} type="button" onClick={() => open(t.href())} className="flex h-8 w-8 items-center justify-center rounded-full border border-input text-muted-foreground hover:border-primary hover:text-primary" aria-label={`Share on ${t.name}`} title={`Share on ${t.name}`}>
          {t.icon}
        </button>
      ))}
      <button
        type="button"
        onClick={async () => {
          if (typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches) {
            await navigator.share({ title, url: url() }).catch(() => undefined);
            return;
          }
          await navigator.clipboard.writeText(url());
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
        className="flex h-8 w-8 items-center justify-center rounded-full border border-input text-muted-foreground hover:border-primary hover:text-primary"
        aria-label="Copy link to this page"
        title="Copy link"
      >
        {copied ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
      </button>
    </div>
  );
}
