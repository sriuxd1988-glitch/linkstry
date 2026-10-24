'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { LayoutGrid, List, Search, SearchX, X } from 'lucide-react';
import { blogCategories, type BlogPostView } from '@/lib/blog/articles';
import { ArticleCard } from './ArticleCard';
import { LAST_LISTING_KEY } from './BackToGuides';
import styles from '@/app/blog/blog.module.css';

type Sort = 'popular' | 'az' | 'za';
type View = 'grid' | 'list';

/** The blog's posts, filtered and sorted in the browser. `posts` come from the database (see lib/blog/posts.ts). */
export function BlogListing({ posts }: { posts: BlogPostView[] }) {
  const BLOG_CATEGORIES = useMemo(() => blogCategories(posts), [posts]);
  const COUNTS = useMemo(() => Object.fromEntries(BLOG_CATEGORIES.map((c) => [c, c === 'All Tools' ? posts.length : posts.filter((a) => a.category === c).length])), [BLOG_CATEGORIES, posts]);
  const [category, setCategory] = useState('All Tools');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('popular');
  const [view, setView] = useState<View>('grid');
  const searchRef = useRef<HTMLInputElement>(null);

  // Restore filters from the URL (shared links, and coming back from a guide)
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const c = p.get('category');
    if (c && blogCategories(posts).includes(c)) setCategory(c);
    if (p.get('q')) setQuery(p.get('q')!.slice(0, 100));
    const s = p.get('sort');
    if (s === 'az' || s === 'za') setSort(s);
    if (p.get('view') === 'list') setView('list');
  }, [posts]);

  // Keep the URL in step without adding history entries
  useEffect(() => {
    const p = new URLSearchParams();
    if (category !== 'All Tools') p.set('category', category);
    if (query) p.set('q', query);
    if (sort !== 'popular') p.set('sort', sort);
    if (view === 'list') p.set('view', 'list');
    const url = p.toString() ? `/blog?${p}` : '/blog';
    window.history.replaceState(window.history.state, '', url);
    try {
      sessionStorage.setItem(LAST_LISTING_KEY, url);
    } catch {
      // storage unavailable
    }
  }, [category, query, sort, view]);

  // "/" jumps to the search box, as on many sites
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || (e.target as Element | null)?.closest?.('input, textarea, select')) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = posts.filter(
      (a) => (category === 'All Tools' || a.category === category) && `${a.title} ${a.category} ${a.description}`.toLowerCase().includes(q)
    );
    if (sort === 'az') filtered.sort((a, b) => a.title.localeCompare(b.title));
    if (sort === 'za') filtered.sort((a, b) => b.title.localeCompare(a.title));
    return filtered;
  }, [posts, category, query, sort]);

  const reset = () => {
    setCategory('All Tools');
    setQuery('');
  };

  return (
    <>
      <div className={styles.filters} role="group" aria-label="Filter guides by category">
        {BLOG_CATEGORIES.map((c) => (
          <button key={c} type="button" aria-pressed={c === category} className={`${styles.chip} ${c === category ? styles.chipActive : ''}`} onClick={() => setCategory(c)}>
            {c} <span className={styles.chipCount}>{COUNTS[c]}</span>
          </button>
        ))}
      </div>

      <section id="articles" aria-labelledby="listing-title">
        <div className={styles.toolbar}>
          <h2 id="listing-title">
            {category === 'All Tools' ? 'All Tool Guides' : `${category} Guides`}{' '}
            <span className={styles.count} aria-live="polite">
              ({list.length})
            </span>
          </h2>
          <div className={styles.controls}>
            <label className={styles.search}>
              <Search size={16} aria-hidden />
              <input
                ref={searchRef}
                type="text"
                inputMode="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
                placeholder="Search articles..."
                aria-label="Search articles"
                aria-keyshortcuts="/"
              />
              {query ? (
                <button type="button" className={styles.clearSearch} onClick={() => setQuery('')} aria-label="Clear search">
                  <X size={14} />
                </button>
              ) : (
                <kbd className={styles.kbd} aria-hidden>
                  /
                </kbd>
              )}
            </label>
            <select className={styles.sort} value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort articles">
              <option value="popular">Sort by: Recommended</option>
              <option value="az">Name: A to Z</option>
              <option value="za">Name: Z to A</option>
            </select>
            <button type="button" className={`${styles.viewbtn} ${view === 'grid' ? styles.viewbtnActive : ''}`} onClick={() => setView('grid')} title="Grid view" aria-label="Grid view" aria-pressed={view === 'grid'}>
              <LayoutGrid size={18} />
            </button>
            <button type="button" className={`${styles.viewbtn} ${view === 'list' ? styles.viewbtnActive : ''}`} onClick={() => setView('list')} title="List view" aria-label="List view" aria-pressed={view === 'list'}>
              <List size={18} />
            </button>
          </div>
        </div>

        <div className={`${styles.grid} ${view === 'list' ? styles.list : ''}`}>
          {list.length ? (
            list.map((a, i) => <ArticleCard key={a.slug} article={a} index={i} />)
          ) : (
            <div className={styles.empty}>
              <SearchX size={34} />
              <h3>No guides found</h3>
              <p>Try another search or category.</p>
              <button type="button" className={styles.resetBtn} onClick={reset}>
                Clear search and filters
              </button>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
