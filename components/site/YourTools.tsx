'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock, Star, X } from 'lucide-react';
import { useUserTools } from '@/lib/user-tools';

export interface ToolSummary {
  slug: string;
  name: string;
  shortDesc: string;
  category: string;
}

/** The visitor's favourite and recently used tools; renders nothing for first-time visitors */
export function YourTools({ tools }: { tools: ToolSummary[] }) {
  const { favourites, recent, toggleFavourite, clearRecent } = useUserTools();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  const bySlug = new Map(tools.map((t) => [t.slug, t]));
  const favs = favourites.map((s) => bySlug.get(s)).filter((t): t is ToolSummary => !!t);
  const recents = recent
    .filter((s) => !favourites.includes(s))
    .map((s) => bySlug.get(s))
    .filter((t): t is ToolSummary => !!t)
    .slice(0, 8);
  if (!favs.length && !recents.length) return null;

  return (
    <section className="border-b border-border py-10" aria-label="Your tools">
      <div className="container mx-auto space-y-8 px-4">
        {favs.length > 0 && (
          <div>
            <h2 className="mb-4 flex items-center gap-2 text-xl font-bold">
              <Star className="h-5 w-5 fill-amber-400 text-amber-400" aria-hidden /> Your favourites
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {favs.map((t) => (
                <div key={t.slug} className="group relative rounded-xl border border-border p-4 transition-all hover:border-primary/50 hover:shadow-pop bg-card shadow-card hover:-translate-y-0.5">
                  <Link href={`/tools/${t.slug}`} className="block pr-6">
                    <span className="font-semibold group-hover:text-primary">{t.name}</span>
                    <span className="mt-1 line-clamp-2 block text-sm text-muted-foreground">{t.shortDesc}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggleFavourite(t.slug)}
                    className="absolute right-2 top-2 rounded p-1 text-amber-500 hover:bg-accent"
                    aria-label={`Remove ${t.name} from favourites`}
                    title="Remove from favourites"
                  >
                    <Star className="h-4 w-4 fill-current" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
        {recents.length > 0 && (
          <div>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-xl font-bold">
                <Clock className="h-5 w-5 text-muted-foreground" aria-hidden /> Recently used
              </h2>
              <button type="button" onClick={clearRecent} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" /> Clear
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {recents.map((t) => (
                <Link key={t.slug} href={`/tools/${t.slug}`} className="rounded-full border border-input px-3 py-1.5 text-sm hover:border-primary/50 hover:text-primary">
                  {t.name}
                </Link>
              ))}
            </div>
          </div>
        )}
        <p className="text-xs text-muted-foreground">Saved in this browser only - no account needed. Tap the star on any tool to add it.</p>
      </div>
    </section>
  );
}
