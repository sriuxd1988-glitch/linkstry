import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { Article } from '@/lib/blog/articles';
import { BlogIcon } from './BlogIcon';
import { CoverImage } from './CoverImage';
import styles from '@/app/blog/blog.module.css';

const ICON_BACKGROUNDS = ['#e8f1ff', '#f0e8ff', '#e2fbf1', '#fff0e5', '#ffe9ed', '#e2f6fb'];

/** A guide card, used by the blog listing and the "more guides" section */
export function ArticleCard({ article: a, index }: { article: Article; index: number }) {
  return (
    <Link href={`/blog/${a.slug}`} className={styles.card} aria-label={`Read ${a.title} guide`}>
      <div className={styles.cover}>
        <CoverImage
          image={a.image}
          alt={`${a.category} workspace image`}
          eager={index < 8}
          sizes="(max-width: 640px) 50vw, (max-width: 900px) 33vw, (max-width: 1200px) 25vw, 280px"
        />
      </div>
      <div className={styles.iconbox} style={{ background: ICON_BACKGROUNDS[index % ICON_BACKGROUNDS.length] }}>
        <BlogIcon name={a.icon} size={19} />
      </div>
      <div className={styles.cardbody}>
        <div className={styles.category}>{a.category}</div>
        <h3>{a.title}</h3>
        <p>{a.description}</p>
        <span className={styles.read}>
          Read Guide <ArrowRight size={14} />
        </span>
      </div>
    </Link>
  );
}
