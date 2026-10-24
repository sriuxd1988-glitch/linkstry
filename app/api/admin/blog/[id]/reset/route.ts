import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin, writeAuditLog } from '@/lib/auth';
import { ARTICLES } from '@/lib/blog/articles';
import { publishContentChange } from '@/lib/publish';
import { loadPostForEditor } from '@/lib/content-server';

/** Puts back a guide's original title, description, category, cover and icon. Status, intro and SEO stay. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const { id } = await params;
  const post = await loadPostForEditor(id);
  if (!post) return NextResponse.json({ error: 'Post not found' }, { status: 404 });
  const original = ARTICLES.find((a) => a.slug === post.edit.slug);
  if (post.meta.kind !== 'GUIDE' || !original) return NextResponse.json({ error: 'Only tool guides have an original to restore' }, { status: 400 });

  await prisma.blogPost.update({
    where: { id },
    data: { title: original.title, description: original.description, category: original.category, image: original.image, icon: original.icon, editedFields: [] },
  });
  await writeAuditLog(admin.id, 'restore', 'blog', id, { name: post.edit.title, editedFields: post.meta.editedFields }, { name: original.title, editedFields: [] });
  publishContentChange('blog');
  return NextResponse.json(await loadPostForEditor(id));
}
