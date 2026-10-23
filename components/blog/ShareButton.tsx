'use client';

import { useState } from 'react';
import { Check, Share2 } from 'lucide-react';

/** Native share sheet on phones; copies the link elsewhere */
export function ShareButton({ title, className }: { title: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = window.location.href.split('?')[0];
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // cancelled - fall back to copying
      }
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <button type="button" onClick={share} className={className} aria-live="polite">
      {copied ? <Check size={14} /> : <Share2 size={14} />} {copied ? 'Link copied' : 'Share'}
    </button>
  );
}
