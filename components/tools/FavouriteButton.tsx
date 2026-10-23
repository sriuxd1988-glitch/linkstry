'use client';

import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { useUserTools } from '@/lib/user-tools';
import { cn } from '@/lib/utils';

/** Star toggle that saves a tool to this browser's favourites */
export function FavouriteButton({ slug, name }: { slug: string; name: string }) {
  const { isFavourite, toggleFavourite } = useUserTools();
  // Favourites live in localStorage, so the saved state is only known after hydration
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const on = mounted && isFavourite(slug);
  return (
    <button
      type="button"
      onClick={() => toggleFavourite(slug)}
      aria-pressed={on}
      aria-label={on ? `Remove ${name} from favourites` : `Add ${name} to favourites`}
      title={on ? 'Remove from favourites' : 'Add to favourites - find it on the homepage and in search'}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors',
        on ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300' : 'border-input text-muted-foreground hover:bg-accent hover:text-foreground'
      )}
    >
      <Star className={cn('h-4 w-4', on && 'fill-current')} aria-hidden />
      {on ? 'Saved' : 'Save'}
    </button>
  );
}
