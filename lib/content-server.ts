import 'server-only';
import { prisma } from '@/lib/prisma';
import type { BlogPostEdit, PageEdit } from '@/lib/content-editor';

/** A blog post as the admin editor sees it */
export async function loadPostForEditor(id: string) {
  const p = await prisma.blogPost.findUnique({ where: { id } });
  if (!p) return null;
  const edit: BlogPostEdit = {
    title: p.title,
    slug: p.slug,
    description: p.description,
    category: p.category,
    image: p.image,
    icon: p.icon as BlogPostEdit['icon'],
    intro: p.intro ?? '',
    body: p.body ?? '',
    status: p.status,
    publishedAt: p.publishedAt.toISOString(),
    seoTitle: p.seoTitle ?? '',
    seoDescription: p.seoDescription ?? '',
  };
  return { edit, meta: { id: p.id, kind: p.kind, toolSlug: p.toolSlug, editedFields: p.editedFields, updatedAt: p.updatedAt.toISOString() } };
}
export type PostEditorData = NonNullable<Awaited<ReturnType<typeof loadPostForEditor>>>;

/** A page as the admin editor sees it */
export async function loadPageForEditor(id: string) {
  const p = await prisma.page.findUnique({ where: { id } });
  if (!p) return null;
  const edit: PageEdit = {
    title: p.title,
    slug: p.slug,
    summary: p.seoDesc ?? '',
    content: p.content,
    status: p.status,
    seoTitle: p.seoTitle ?? '',
    robots: p.seoRobots === 'noindex, follow' ? 'noindex, follow' : 'index, follow',
  };
  return { edit, meta: { id: p.id, system: p.system, editedFields: p.editedFields, updatedAt: p.updatedAt.toISOString() } };
}
export type PageEditorData = NonNullable<Awaited<ReturnType<typeof loadPageForEditor>>>;

/** Blog categories already in use, for the category box */
export async function blogCategoryNames() {
  const rows = await prisma.blogPost.groupBy({ by: ['category'], _count: { _all: true }, orderBy: { category: 'asc' } });
  return rows.map((r) => r.category);
}
