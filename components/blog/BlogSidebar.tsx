'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { FolderOpen, ListOrdered } from 'lucide-react';
import type { BlogCategorySummary } from '@/lib/blog/articles';
import { BlogIcon } from './BlogIcon';
import styles from '@/app/blog/blog.module.css';

export const categoryHref = (name: string) => (name === 'All Tools' ? '/blog' : `/blog?category=${encodeURIComponent(name)}`);

/**
 * The blog's left column (30%): on an article an "On this page" list first, then every category with its post count.
 * On the listing, picking a category filters in place (`onSelect`); elsewhere the categories are plain links.
 * Below tablet width the categories become a scrolling row of chips and the page list moves into the article.
 */
export function BlogSidebar({
  categories,
  active,
  onSelect,
  toc = [],
}: {
  categories: BlogCategorySummary[];
  active?: string;
  onSelect?: (name: string) => void;
  toc?: { id: string; title: string }[];
}) {
  const listRef = useRef<HTMLUListElement>(null);

  // On phones the categories are one sideways-scrolling row: bring the current one into view
  useEffect(() => {
    const list = listRef.current;
    const current = list?.querySelector<HTMLElement>('[aria-current="page"]');
    if (list && current && list.scrollWidth > list.clientWidth) list.scrollLeft = current.offsetLeft - list.offsetLeft - 16;
  }, [active]);

  return (
    <aside className={styles.sidebar} aria-label="Blog categories">
      {toc.length > 1 && (
        <nav className={`${styles.sideCard} ${styles.sideToc}`} aria-labelledby="blog-toc-title">
          <h2 id="blog-toc-title" className={styles.sideTitle}>
            <ListOrdered size={16} aria-hidden /> On this page
          </h2>
          <ol className={styles.sideTocList}>
            {toc.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`}>{s.title}</a>
              </li>
            ))}
          </ol>
        </nav>
      )}

      <nav className={styles.sideCard} aria-labelledby="blog-categories-title">
        <h2 id="blog-categories-title" className={styles.sideTitle}>
          <FolderOpen size={16} aria-hidden /> Categories
        </h2>
        <ul ref={listRef} className={styles.catList}>
          {categories.map((c) => {
            const current = c.name === active;
            return (
              <li key={c.name}>
                <Link
                  href={categoryHref(c.name)}
                  scroll={!onSelect}
                  aria-current={current ? 'page' : undefined}
                  className={`${styles.catLink} ${current ? styles.catLinkActive : ''}`}
                  onClick={(e) => {
                    if (!onSelect || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                    e.preventDefault();
                    onSelect(c.name);
                  }}
                >
                  <span className={styles.catIcon} aria-hidden>
                    <BlogIcon name={c.icon} size={15} />
                  </span>
                  <span className={styles.catName}>{c.name === 'All Tools' ? 'All guides' : c.name}</span>
                  <span className={styles.catCount}>{c.count}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
