import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin, writeAuditLog } from '@/lib/auth';
import { BlogPostSchema } from '@/lib/content-editor';
import { publishContentChange } from '@/lib/publish';
import { loadPostForEditor } from '@/lib/content-server';

/** Creates an article written in the admin panel */
export async function POST(request: NextRequest) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const parsed = BlogPostSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid input' }, { status: 400 });
  const d = parsed.data;
  if (await prisma.blogPost.findUnique({ where: { slug: d.slug } })) return NextResponse.json({ error: 'Another post already uses that address' }, { status: 409 });

  const post = await prisma.blogPost.create({
    data: {
      kind: 'POST',
      slug: d.slug,
      title: d.title,
      description: d.description,
      category: d.category,
      image: d.image,
      icon: d.icon,
      body: d.body,
      status: d.status,
      publishedAt: new Date(d.publishedAt),
      seoTitle: d.seoTitle || null,
      seoDescription: d.seoDescription || null,
    },
  });
  await writeAuditLog(admin.id, 'create', 'blog', post.id, undefined, { name: post.title, status: post.status });
  if (post.status === 'PUBLISHED') publishContentChange('blog');
  return NextResponse.json(await loadPostForEditor(post.id), { status: 201 });
}
