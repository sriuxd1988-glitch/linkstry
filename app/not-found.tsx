import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Search } from 'lucide-react';
import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteFooter } from '@/components/site/SiteFooter';

const POPULAR = [
  { href: '/tools/json-beautifier-validator', label: 'JSON Beautifier' },
  { href: '/tools/image-compressor', label: 'Image Compressor' },
  { href: '/tools/base64-encode-decode', label: 'Base64 Encode/Decode' },
  { href: '/tools/random-password-generator', label: 'Password Generator' },
  { href: '/tools/dns-lookup', label: 'DNS Lookup' },
  { href: '/tools/word-count', label: 'Word Count' },
];

export const metadata: Metadata = { title: 'Page not found', robots: { index: false } };

export default function NotFound() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />
      <main className="container mx-auto px-4 py-16 sm:py-20 flex-1 flex flex-col items-center text-center">
        <p className="text-6xl sm:text-7xl font-extrabold text-primary">404</p>
        <h1 className="mt-4 text-3xl sm:text-4xl font-bold">Page not found</h1>
        <p className="mt-3 max-w-lg text-muted-foreground">The page you were looking for doesn&apos;t exist or has been moved. Try searching for the tool instead.</p>

        <form action="/tools" method="get" role="search" className="relative mt-8 w-full max-w-md">
          <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            name="q"
            placeholder="Search tools…"
            aria-label="Search tools"
            className="w-full rounded-lg border border-input bg-background py-3 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </form>

        <div className="mt-10 w-full max-w-2xl">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Popular tools</h2>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {POPULAR.map((t) => (
              <Link key={t.href} href={t.href} className="rounded-full border border-input px-4 py-1.5 text-sm hover:border-primary/50 hover:text-primary">
                {t.label}
              </Link>
            ))}
          </div>
        </div>

        <div className="mt-10 flex flex-wrap justify-center gap-6 text-sm font-medium">
          <Link href="/" className="inline-flex items-center gap-1 text-primary hover:underline">
            Homepage <ArrowRight className="h-4 w-4" />
          </Link>
          <Link href="/tools" className="inline-flex items-center gap-1 text-primary hover:underline">
            All tools <ArrowRight className="h-4 w-4" />
          </Link>
          <Link href="/blog" className="inline-flex items-center gap-1 text-primary hover:underline">
            Guides <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
