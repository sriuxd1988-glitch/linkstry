import type { Metadata } from 'next';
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
import { ARTICLES, getArticle, unsplashUrl } from '@/lib/blog/articles';
import { guideContent, neighbours, readingMinutes, relatedArticles } from '@/lib/blog/guide-content';
import { SITE_URL } from '@/lib/site';
import styles from '../blog.module.css';

interface Props {
  params: Promise<{ slug: string }>;
}

// Every guide is known at build time, so all of them are pre-rendered
export function generateStaticParams() {
  return ARTICLES.map((a) => ({ slug: a.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const article = getArticle((await params).slug);
  if (!article) return {};
  const title = `${article.title} Guide`;
  const image = unsplashUrl(article.image, 1200);
  return {
    title,
    description: article.description,
    alternates: { canonical: `/blog/${article.slug}` },
    openGraph: { title, description: article.description, type: 'article', url: `/blog/${article.slug}`, images: [{ url: image, width: 1200 }] },
    twitter: { card: 'summary_large_image', title, description: article.description, images: [image] },
  };
}

export default async function ArticlePage({ params }: Props) {
  const article = getArticle((await params).slug);
  if (!article) notFound();

  const content = guideContent(article);
  const sections = buildSections(article, content);
  const minutes = readingMinutes(article, content);
  const { prev, next } = neighbours(article);
  const related = relatedArticles(article);
  const categoryHref = `/blog?category=${encodeURIComponent(article.category)}`;
  const toolHref = `/tools/${article.toolSlug}`;

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: `${article.title} Guide`,
      description: article.description,
      image: unsplashUrl(article.image, 1200),
      articleSection: article.category,
      mainEntityOfPage: `${SITE_URL}/blog/${article.slug}`,
      publisher: { '@type': 'Organization', name: 'AllTools' },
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
        <article className={styles.detail}>
          <BackToGuides className={styles.back}>
            <ArrowLeft size={16} /> Back to all guides
          </BackToGuides>

          <div className={styles.detailHero}>
            <CoverImage image={article.image} alt={`${article.title} guide image`} eager sizes="(max-width: 960px) 100vw, 920px" />
            <div className={styles.detailHeroTitle}>
              <div className={styles.category}>
                <Link href={categoryHref} className={styles.heroCategoryLink}>
                  {article.category}
                </Link>{' '}
                · TOOL GUIDE
              </div>
              <h1>{article.title}</h1>
            </div>
          </div>

          <div className={styles.articleMeta}>
            <span className={styles.pill}>How-to guide</span>
            <span>{minutes} min read</span>
            <span>Updated for practical use</span>
            <span className={styles.metaActions}>
              <ShareButton title={`${article.title} Guide`} className={styles.shareBtn} />
              <Link href={toolHref} className={styles.toolLink}>
                Open the tool <ArrowRight size={14} />
              </Link>
            </span>
          </div>

          <details className={styles.toc} open>
            <summary>
              <ListOrdered size={16} aria-hidden /> On this page
            </summary>
            <ol>
              {sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`}>{s.title}</a>
                </li>
              ))}
            </ol>
          </details>

          <ArticleBody article={article} sections={sections} />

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

          <nav className={styles.prevNext} aria-label="More guides">
            <Link href={`/blog/${prev.slug}`} className={styles.prevNextLink}>
              <span>
                <ArrowLeft size={14} /> Previous guide
              </span>
              <strong>{prev.title}</strong>
            </Link>
            <Link href={`/blog/${next.slug}`} className={`${styles.prevNextLink} ${styles.prevNextNext}`}>
              <span>
                Next guide <ArrowRight size={14} />
              </span>
              <strong>{next.title}</strong>
            </Link>
          </nav>

          {related.length > 0 && (
            <section aria-labelledby="related-title" className={styles.related}>
              <h2 id="related-title">More {article.category} guides</h2>
              <div className={`${styles.grid} ${styles.relatedGrid}`}>
                {related.map((a, i) => (
                  <ArticleCard key={a.slug} article={a} index={i} />
                ))}
              </div>
            </section>
          )}

          <BackToGuides className={styles.back}>
            <ArrowLeft size={16} /> Back to all guides
          </BackToGuides>
        </article>
      </main>
      <SiteFooter />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
    </div>
  );
}
