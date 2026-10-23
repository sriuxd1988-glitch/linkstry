import type { Metadata } from 'next';
import { SiteHeader } from '@/components/site/SiteHeader';
import { BlogListing } from '@/components/blog/BlogListing';
import { SiteFooter } from '@/components/site/SiteFooter';
import styles from './blog.module.css';

const HERO_IMAGE = 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1200&q=80';

export const metadata: Metadata = {
  title: 'Tool Guides',
  description: 'Practical guides for online tools, converters, calculators, developer utilities, and more.',
  alternates: { canonical: '/blog' },
  openGraph: {
    title: 'Useful Guides for Online Tools',
    description: 'Learn how each tool works, when to use it, real examples, and step-by-step instructions.',
    type: 'website',
    url: '/blog',
    images: [{ url: HERO_IMAGE, width: 1200 }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Useful Guides for Online Tools',
    description: 'Learn how each tool works, when to use it, real examples, and step-by-step instructions.',
    images: [HERO_IMAGE],
  },
};

export default function BlogPage() {
  return (
    <div className={styles.page}>
      <SiteHeader active="blog" />
      <main className={styles.wrap}>
        <section className={styles.hero}>
          <div className={styles.heroContent}>
            <div className={styles.eyebrow}>Learn • Explore • Solve</div>
            <h1>Useful Guides for Online Tools</h1>
            <p>
              Learn how each tool works, when to use it, real examples, and step-by-step instructions. Simple guides to help you use our online tools
              effectively.
            </p>
          </div>
        </section>
        <BlogListing />
      </main>
      <SiteFooter />
    </div>
  );
}
