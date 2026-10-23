'use client';

import { useEffect, useState } from 'react';
import { ThumbsDown, ThumbsUp } from 'lucide-react';
import Link from 'next/link';

const KEY = 'alltools:helpful';

/** "Was this helpful?" - one anonymous vote per tool per browser */
export function HelpfulVote({ slug }: { slug: string }) {
  const [vote, setVote] = useState<'yes' | 'no' | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
      if (saved[slug] === 'yes' || saved[slug] === 'no') setVote(saved[slug]);
    } catch {
      // storage blocked
    }
  }, [slug]);

  const send = (v: 'yes' | 'no') => {
    setVote(v);
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
      localStorage.setItem(KEY, JSON.stringify({ ...saved, [slug]: v }));
    } catch {
      // storage blocked
    }
    fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug, helpful: v === 'yes' }), keepalive: true }).catch(() => undefined);
  };

  return (
    <section className="mt-10 flex flex-wrap items-center justify-center gap-3 rounded-xl border border-input bg-muted/30 px-5 py-4 text-sm" aria-label="Feedback">
      {vote ? (
        <p>
          Thanks for your feedback!{' '}
          {vote === 'no' && (
            <Link href={`/contact?topic=feedback&tool=${slug}`} className="font-medium text-primary hover:underline">
              Tell us what would make it better
            </Link>
          )}
        </p>
      ) : (
        <>
          <span className="font-medium">Was this calculator helpful?</span>
          <button type="button" onClick={() => send('yes')} className="inline-flex items-center gap-1.5 rounded-full border border-input bg-background px-4 py-1.5 hover:border-green-500 hover:text-green-600">
            <ThumbsUp className="h-4 w-4" /> Yes
          </button>
          <button type="button" onClick={() => send('no')} className="inline-flex items-center gap-1.5 rounded-full border border-input bg-background px-4 py-1.5 hover:border-red-500 hover:text-red-600">
            <ThumbsDown className="h-4 w-4" /> No
          </button>
        </>
      )}
    </section>
  );
}
