'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteFooter } from '@/components/site/SiteFooter';

// Shown when a page fails to render, e.g. if the database is briefly unavailable
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />
      <main className="container mx-auto px-4 py-20 flex-1 flex flex-col items-center text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-600">
          <AlertTriangle className="h-7 w-7" aria-hidden />
        </div>
        <h1 className="mt-6 text-3xl sm:text-4xl font-bold">Something went wrong</h1>
        <p className="mt-3 max-w-lg text-muted-foreground">
          This page couldn&apos;t load just now. It&apos;s usually temporary, so please try again in a moment.
        </p>
        <div className="mt-8 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 font-semibold text-primary-foreground hover:bg-primary-hover"
          >
            <RotateCcw className="h-4 w-4" /> Try again
          </button>
          <Link href="/" className="inline-flex items-center justify-center rounded-lg border border-input px-5 py-2.5 font-semibold hover:bg-accent">
            Go to the homepage
          </Link>
        </div>
        <p className="mt-8 text-sm text-muted-foreground">
          Still broken?{' '}
          <Link href="/contact?topic=bug" className="text-primary hover:underline">
            Let us know
          </Link>
          {error.digest && (
            <>
              {' '}and mention error code <code className="rounded bg-muted px-1.5 py-0.5">{error.digest}</code>
            </>
          )}
          .
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
