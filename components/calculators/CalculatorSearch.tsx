'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search } from 'lucide-react';

interface Item {
  slug: string;
  name: string;
  shortDesc: string;
  group: string;
}

/** Instant search over the calculators on the hub */
export function CalculatorSearch({ items, total }: { items: Item[]; total: number }) {
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const router = useRouter();
  const results = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return items
      .map((it) => {
        const name = it.name.toLowerCase();
        const hay = `${name} ${it.shortDesc.toLowerCase()} ${it.group.toLowerCase()}`;
        if (!words.every((w) => hay.includes(w))) return null;
        // Name matches first, then name-start matches
        const score = words.reduce((s, w) => s + (name.startsWith(w) ? 3 : name.includes(w) ? 2 : 0), 0);
        return { it, score };
      })
      .filter((x): x is { it: Item; score: number } => Boolean(x))
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map((x) => x.it);
  }, [q, items]);

  return (
    <div className="relative mx-auto w-full max-w-xl text-left">
      <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
      <input
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') setActive((a) => Math.min(a + 1, results.length - 1));
          else if (e.key === 'ArrowUp') setActive((a) => Math.max(a - 1, 0));
          else if (e.key === 'Enter' && results[active]) router.push(`/tools/${results[active].slug}`);
        }}
        placeholder={`Search ${total} calculators - try "EMI", "GST" or "BMI"`}
        className="w-full rounded-full border border-input bg-background py-3.5 pl-12 pr-5 text-base shadow-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-ring"
        aria-label="Search calculators"
        role="combobox"
        aria-expanded={results.length > 0}
        aria-controls="calc-search-results"
      />
      {q && (
        <div id="calc-search-results" role="listbox" className="absolute left-0 right-0 top-full z-20 mt-2 overflow-hidden rounded-2xl border border-input bg-background shadow-lg">
          {results.length ? (
            results.map((r, i) => (
              <Link key={r.slug} href={`/tools/${r.slug}`} role="option" aria-selected={i === active} className={`block px-4 py-2.5 ${i === active ? 'bg-accent' : 'hover:bg-accent'}`}>
                <span className="block font-medium">{r.name}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {r.group} · {r.shortDesc}
                </span>
              </Link>
            ))
          ) : (
            <p className="px-4 py-3 text-sm text-muted-foreground">
              No calculator matches &ldquo;{q}&rdquo;.{' '}
              <Link href="/contact?topic=tool-request" className="text-primary hover:underline">
                Suggest one
              </Link>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
