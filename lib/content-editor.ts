import { z } from 'zod';
import { BLOG_ICONS, type BlogIcon } from '@/lib/blog/articles';
import { RESERVED_SLUGS } from '@/lib/pages-defaults';

/**
 * Editing blog posts and pages in the admin panel: validation and helpers. Client-safe.
 */

export const STATUS_OPTIONS = { PUBLISHED: 'Published', DRAFT: 'Draft', HIDDEN: 'Hidden' } as const;
export type ContentStatus = keyof typeof STATUS_OPTIONS;
const status = z.enum(['PUBLISHED', 'DRAFT', 'HIDDEN']);

/** "My First Post!" -> "my-first-post" */
export const toSlug = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

const slug = z
  .string()
  .trim()
  .min(1, 'Enter the address')
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'The address can only use lowercase letters, numbers and dashes');

/** A cover: an Unsplash photo id ("photo-…") or an uploaded image ("media:<id>") */
const cover = z
  .string()
  .trim()
  .regex(/^(photo-[A-Za-z0-9-]{6,80}|media:[a-z0-9]{10,40})$/, 'Choose a cover image: upload one, or paste an Unsplash photo id like photo-1518770660439-4636190af475');

export const BlogPostSchema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(120),
  slug,
  description: z.string().trim().min(1, 'Enter a short description').max(300),
  category: z.string().trim().min(1, 'Choose or type a category').max(40),
  image: cover,
  icon: z.enum(BLOG_ICONS as [BlogIcon, ...BlogIcon[]]),
  intro: z.string().max(20000),
  body: z.string().max(100000),
  status,
  /** Articles can be scheduled: they appear from this date */
  publishedAt: z.string().datetime({ message: 'Choose a valid publish date' }),
  seoTitle: z.string().trim().max(120),
  seoDescription: z.string().trim().max(320),
});
export type BlogPostEdit = z.infer<typeof BlogPostSchema>;

/** Guide fields the seed writes; edits to them are remembered so a re-seed keeps them */
export const GUIDE_SEEDED_FIELDS = ['title', 'description', 'category', 'image', 'icon'] as const;

export const PageSchema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(120),
  slug: slug.refine((s) => !RESERVED_SLUGS.includes(s), 'That address is used by another part of the site. Choose another.'),
  summary: z.string().trim().max(300),
  content: z.string().max(100000),
  status,
  seoTitle: z.string().trim().max(120),
  robots: z.enum(['index, follow', 'noindex, follow']),
});
export type PageEdit = z.infer<typeof PageSchema>;

/** Page fields the seed writes for the built-in pages */
export const PAGE_SEEDED_FIELDS = ['title', 'summary', 'content'] as const;

/** Which of `fields` differ between two versions */
export const changedOf = <T extends object>(fields: readonly (keyof T)[], before: T, after: T) => fields.filter((f) => JSON.stringify(before[f]) !== JSON.stringify(after[f])) as string[];
