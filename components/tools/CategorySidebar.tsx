'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SidebarCategory {
  slug: string;
  name: string;
  tools: { slug: string; name: string }[];
}

interface CategorySidebarProps {
  categories: SidebarCategory[];
  currentCategory: string;
  currentTool: string;
}

/**
 * Category list for tool pages. Each category expands to show its tools;
 * the current tool's category starts open.
 */
export function CategorySidebar({ categories, currentCategory, currentTool }: CategorySidebarProps) {
  const [open, setOpen] = useState<Set<string>>(() => new Set([currentCategory]));

  const toggle = (slug: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });

  const allOpen = open.size === categories.length;

  return (
    <nav className="border border-input rounded-lg p-4" aria-label="Tool categories">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold">Categories</h3>
        <button
          type="button"
          onClick={() => setOpen(allOpen ? new Set() : new Set(categories.map((c) => c.slug)))}
          className="text-xs text-primary hover:underline"
        >
          {allOpen ? 'Collapse all' : 'Expand all'}
        </button>
      </div>
      <ul className="space-y-1">
        {categories.map((cat) => {
          const isOpen = open.has(cat.slug);
          const isCurrent = cat.slug === currentCategory;
          const panelId = `category-tools-${cat.slug}`;
          return (
            <li key={cat.slug}>
              <button
                type="button"
                onClick={() => toggle(cat.slug)}
                aria-expanded={isOpen}
                aria-controls={panelId}
                className={cn(
                  'w-full flex items-center gap-2 px-3 py-2 rounded text-sm text-left transition-colors',
                  isCurrent
                    ? 'bg-primary text-primary-foreground font-medium'
                    : 'text-muted-foreground hover:text-foreground hover:bg-accent'
                )}
              >
                <ChevronRight className={cn('h-4 w-4 shrink-0 transition-transform', isOpen && 'rotate-90')} />
                <span className="flex-1">{cat.name}</span>
                <span className="text-xs opacity-70">{cat.tools.length}</span>
              </button>
              {isOpen && (
                <ul id={panelId} className="mt-1 mb-2 ml-5 border-l border-input pl-2 space-y-0.5">
                  {cat.tools.map((t) => (
                    <li key={t.slug}>
                      <Link
                        href={`/tools/${t.slug}`}
                        aria-current={t.slug === currentTool ? 'page' : undefined}
                        className={cn(
                          'block px-2 py-1 rounded text-sm transition-colors',
                          t.slug === currentTool
                            ? 'text-primary font-medium bg-primary/10'
                            : 'text-muted-foreground hover:text-foreground hover:bg-accent'
                        )}
                      >
                        {t.name}
                      </Link>
                    </li>
                  ))}
                  <li>
                    <Link href={`/categories/${cat.slug}`} className="block px-2 py-1 text-xs text-primary hover:underline">
                      View category page →
                    </Link>
                  </li>
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
