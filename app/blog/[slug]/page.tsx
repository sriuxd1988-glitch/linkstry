import type { Metadata } from 'next';
import { AdSlot } from '@/components/site/AdSlot';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, ListOrdered } from 'lucide-react';
import { SiteHeader } from '@/components/site/SiteHeader';
import { ArticleBody, buildSections } from '@/components/blog/ArticleBody';
import { ArticleCard } from '@/components/blog/ArticleCard';
import { BackToGuides } from '@/components/blog/BackToGuides';
import { SiteFooter } from '@/components/site/SiteFooter';
import { BlogIcon } from '@/components/blog/BlogIcon';
import { CoverImage } from '@/components/blog/CoverImage';
import { ShareButton } from '@/components/blog/ShareButton';
import { categorySummary, coverUrl } from '@/lib/blog/articles';
import { BlogSidebar } from '@/components/blog/BlogSidebar';
import { guideContent, readingMinutes } from '@/lib/blog/guide-content';
import { getPost, loadPosts, neighbours, relatedPosts } from '@/lib/blog/posts';
import { markdownHeadings, markdownText, readingTime, renderMarkdown } from '@/lib/markdown';
import { getSiteConfig } from '@/lib/site-config-server';
import { SITE_URL } from '@/lib/site';
import styles from '../blog.module.css';

interface Props {
  params: Promise<{ slug: string }>;
}

// Every published post is pre-rendered; ones published later render on first visit. Saving in the admin refreshes them.
export async function generateStaticParams() {
  try {
    return (await loadPosts()).map((p) => ({ slug: p.slug }));
  } catch {
    return [];
  }
}
export const revalidate = 3600;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const article = await getPost((await params).slug);
  if (!article) return { title: 'Page not found', robots: { index: false } };
  const title = article.seoTitle || (article.kind === 'GUIDE' ? `${article.title} Guide` : article.title);
  const description = article.seoDescription || article.description;
  const image = coverUrl(article.image, 1200);
  return {
    title,
    description,
    alternates: { canonical: `/blog/${article.slug}` },
    openGraph: { title, description, type: 'article', url: `/blog/${article.slug}`, images: [{ url: image, width: 1200 }], publishedTime: article.publishedAt },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export default async function ArticlePage({ params }: Props) {
  const [article, posts, { branding }] = await Promise.all([getPost((await params).slug), loadPosts(), getSiteConfig()]);
  if (!article) notFound();

  const isGuide = article.kind === 'GUIDE';
  // Guides are generated from the tool; articles are the Markdown written in the admin panel
  const content = isGuide ? await guideContent(article) : null;
  const sections = content ? buildSections(article, content) : [];
  const toc = content ? sections.map((s) => ({ id: s.id, title: s.title })) : markdownHeadings(article.body ?? '');
  const minutes = content ? readingMinutes(article, content) : readingTime(markdownText(article.body ?? ''));
  const { prev, next } = neighbours(posts, article);
  const related = relatedPosts(posts, article);
  const categoryHref = `/blog?category=${encodeURIComponent(article.category)}`;
  const toolHref = `/tools/${article.toolSlug}`;

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: isGuide ? `${article.title} Guide` : article.title,
      description: article.description,
      image: article.image.startsWith('media:') ? `${SITE_URL}${coverUrl(article.image)}` : coverUrl(article.image, 1200),
      articleSection: article.category,
      datePublished: article.publishedAt,
      mainEntityOfPage: `${SITE_URL}/blog/${article.slug}`,
      publisher: { '@type': 'Organization', name: branding.siteName },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Blog', item: `${SITE_URL}/blog` },
        { '@type': 'ListItem', position: 2, name: article.category, item: `${SITE_URL}${categoryHref}` },
        { '@type': 'ListItem', position: 3, name: article.title, item: `${SITE_URL}/blog/${article.slug}` },
      ],
    },
  ];

  return (
    <div className={styles.page}>
      <SiteHeader active="blog" />
      <main className={styles.wrap}>
        {/* Hero across the whole page, above the categories and the article */}
        <header className={styles.articleHeader}>
          <BackToGuides className={styles.back}>
            <ArrowLeft size={16} /> Back to all guides
          </BackToGuides>

          <div className={styles.detailHero}>
            <CoverImage image={article.image} alt={`${article.title} cover image`} eager sizes="(max-width: 1440px) 100vw, 1440px" />
            <div className={styles.detailHeroTitle}>
              <div className={styles.category}>
                <Link href={categoryHref} className={styles.heroCategoryLink}>
                  {article.category}
                </Link>{' '}
                · {isGuide ? 'TOOL GUIDE' : 'ARTICLE'}
              </div>
              <h1>{article.title}</h1>
              <p className={styles.detailHeroDesc}>{article.description}</p>
            </div>
          </div>

          <div className={styles.articleMeta}>
            <span className={styles.pill}>{isGuide ? 'How-to guide' : article.category}</span>
            <span>{minutes} min read</span>
            <span>{isGuide ? 'Updated for practical use' : new Date(article.publishedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
            <span className={styles.metaActions}>
              <ShareButton title={isGuide ? `${article.title} Guide` : article.title} className={styles.shareBtn} />
              {isGuide && (
                <Link href={toolHref} className={styles.toolLink}>
                  Open the tool <ArrowRight size={14} />
                </Link>
              )}
            </span>
          </div>

        </header>

        <div className={`${styles.layout} ${styles.detailLayout}`}>
          <BlogSidebar categories={categorySummary(posts)} active={article.category} toc={toc} />
          <article className={`${styles.detail} ${styles.main}`}>
          {toc.length > 1 && (
            // On wide screens this list sits in the sidebar instead
            <details className={`${styles.toc} ${styles.tocInline}`} open>
              <summary>
                <ListOrdered size={16} aria-hidden /> On this page
              </summary>
              <ol>
                {toc.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`}>{s.title}</a>
                  </li>
                ))}
              </ol>
            </details>
          )}

          {article.intro && <div className={styles.articleContent} dangerouslySetInnerHTML={{ __html: renderMarkdown(article.intro) }} />}
          {content ? (
            <ArticleBody article={article} sections={sections} />
          ) : (
            // Rendered by lib/markdown.ts, which escapes any HTML and drops unsafe links
            <div className={styles.articleContent} dangerouslySetInnerHTML={{ __html: renderMarkdown(article.body ?? '') }} />
          )}

          {content && (
          <aside className={styles.cta} aria-label={`Open ${content.toolName}`}>
            <div className={styles.ctaIcon}>
              <BlogIcon name={article.icon} size={22} />
            </div>
            <div className={styles.ctaText}>
              <strong>Ready to try {content.toolName}?</strong>
              <span>{content.runsOn === 'server' ? 'Free, no sign-up needed.' : 'Free, no sign-up, and it runs right in your browser.'}</span>
            </div>
            <Link href={toolHref} className={styles.toolLink}>
              Open {content.toolName} <ArrowRight size={14} />
            </Link>
          </aside>
          )}

          <nav className={styles.prevNext} aria-label="More guides">
            <Link href={`/blog/${prev.slug}`} className={styles.prevNextLink}>
              <span>
                <ArrowLeft size={14} /> Previous
              </span>
              <strong>{prev.title}</strong>
            </Link>
            <Link href={`/blog/${next.slug}`} className={`${styles.prevNextLink} ${styles.prevNextNext}`}>
              <span>
                Next <ArrowRight size={14} />
              </span>
              <strong>{next.title}</strong>
            </Link>
          </nav>

          <AdSlot placement="blog-bottom" />

          {related.length > 0 && (
            <section aria-labelledby="related-title" className={styles.related}>
              <h2 id="related-title">More from {article.category}</h2>
              <div className={`${styles.grid} ${styles.relatedGrid}`}>
                {related.map((a, i: number) => (
                  <ArticleCard key={a.slug} article={a} index={i} />
                ))}
              </div>
            </section>
          )}

          <BackToGuides className={styles.back}>
            <ArrowLeft size={16} /> Back to all guides
          </BackToGuides>
          </article>
        </div>
      </main>
      <SiteFooter />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
    </div>
  );
}
