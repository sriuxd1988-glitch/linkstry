'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, X } from 'lucide-react';
import { announcementLive, type Announcement, type AnnouncementStyle } from '@/lib/site-config';
import { cn } from '@/lib/utils';

export const ANNOUNCEMENT_CLASSES: Record<AnnouncementStyle, string> = {
  brand: 'bg-primary text-primary-foreground',
  info: 'bg-sky-600 text-white',
  success: 'bg-emerald-600 text-white',
  warning: 'bg-amber-400 text-amber-950',
  dark: 'bg-slate-900 text-white dark:bg-slate-800',
};

/** A short id for the message, so dismissing one announcement doesn't hide the next one */
const messageKey = (a: Announcement) => {
  let h = 0;
  for (const ch of `${a.text}|${a.linkHref}`) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return `announcement-dismissed:${h}`;
};

/**
 * The bar above the header. Hidden outside its schedule, and for visitors who closed this message.
 * Pages are pre-built, so a scheduled bar is checked against the clock in the browser, after the page loads.
 */
export function AnnouncementBar({ announcement: a, preview = false }: { announcement: Announcement; preview?: boolean }) {
  const [hidden, setHidden] = useState(false);
  const scheduled = !!(a.startsAt || a.endsAt);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (preview) return;
    try {
      if (localStorage.getItem(messageKey(a))) setHidden(true);
    } catch {
      // Storage blocked: the bar just shows
    }
  }, [a, preview]);

  if (hidden || (scheduled && !mounted && !preview) || !(preview ? a.text : announcementLive(a))) return null;

  const dismiss = () => {
    setHidden(true);
    try {
      localStorage.setItem(messageKey(a), '1');
    } catch {
      // Storage blocked: hidden until the next page
    }
  };
  const external = /^(https?:|mailto:)/i.test(a.linkHref);

  return (
    <div className={cn('relative text-sm', ANNOUNCEMENT_CLASSES[a.style])} role="region" aria-label="Announcement">
      <div className="container mx-auto flex items-center justify-center gap-x-3 gap-y-1 px-10 py-2 text-center">
        <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <span className="font-medium">{a.text}</span>
          {a.linkLabel && a.linkHref && (
            <Link
              href={a.linkHref}
              {...(external ? { target: '_blank', rel: 'noopener' } : {})}
              className="inline-flex items-center gap-1 font-semibold underline underline-offset-2 hover:no-underline"
              tabIndex={preview ? -1 : undefined}
            >
              {a.linkLabel} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          )}
        </p>
      </div>
      {a.dismissible && (
        <button type="button" onClick={dismiss} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 opacity-80 hover:bg-black/10 hover:opacity-100" aria-label="Close announcement" tabIndex={preview ? -1 : undefined}>
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
