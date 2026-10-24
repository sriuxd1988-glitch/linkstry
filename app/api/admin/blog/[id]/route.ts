import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin, writeAuditLog } from '@/lib/auth';
import { BlogPostSchema, GUIDE_SEEDED_FIELDS, changedOf } from '@/lib/content-editor';
import { markEdited, publishContentChange } from '@/lib/publish';
import { loadPostForEditor } from '@/lib/content-server';

/** Saves a blog post. Guides keep their address and generated body; articles can change everything. */
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const { id } = await params;
  const current = await loadPostForEditor(id);
  if (!current) return NextResponse.json({ error: 'Post not found' }, { status: 404 });

  const parsed = BlogPostSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid input' }, { status: 400 });
  const d = parsed.data;
  const isGuide = current.meta.kind === 'GUIDE';

  if (isGuide && d.slug !== current.edit.slug) return NextResponse.json({ error: 'A guide’s address follows its tool and can’t be changed' }, { status: 400 });
  if (d.slug !== current.edit.slug && (await prisma.blogPost.findUnique({ where: { slug: d.slug } }))) {
    return NextResponse.json({ error: 'Another post already uses that address' }, { status: 409 });
  }

  const edited = isGuide ? changedOf(GUIDE_SEEDED_FIELDS, current.edit, d) : [];
  await prisma.blogPost.update({
    where: { id },
    data: {
      slug: d.slug,
      title: d.title,
      description: d.description,
      category: d.category,
      image: d.image,
      icon: d.icon,
      // Guides use the intro; articles use the body
      intro: isGuide ? d.intro || null : null,
      body: isGuide ? null : d.body,
      status: d.status,
      ...(isGuide ? {} : { publishedAt: new Date(d.publishedAt) }),
      seoTitle: d.seoTitle || null,
      seoDescription: d.seoDescription || null,
      editedFields: markEdited(current.meta.editedFields, edited),
    },
  });

  const keys = (Object.keys(d) as (keyof typeof d)[]).filter((k) => JSON.stringify(current.edit[k]) !== JSON.stringify(d[k]) && k !== 'body' && k !== 'intro');
  const textChanged = current.edit.body !== d.body || current.edit.intro !== d.intro;
  await writeAuditLog(
    admin.id,
    'update',
    'blog',
    id,
    { name: current.edit.title, ...Object.fromEntries(keys.map((k) => [k, current.edit[k]])), ...(textChanged ? { text: 'previous version' } : {}) },
    { name: d.title, ...Object.fromEntries(keys.map((k) => [k, d[k]])), ...(textChanged ? { text: 'edited' } : {}) },
  );
  publishContentChange('blog');
  return NextResponse.json(await loadPostForEditor(id));
}

/** Deletes an article. Guides can't be deleted (hide them instead), as the catalog would bring them back. */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const { id } = await params;
  const post = await prisma.blogPost.findUnique({ where: { id } });
  if (!post) return NextResponse.json({ error: 'Post not found' }, { status: 404 });
  if (post.kind === 'GUIDE') return NextResponse.json({ error: 'Tool guides can’t be deleted. Set the guide to Hidden instead.' }, { status: 400 });

  await prisma.blogPost.delete({ where: { id } });
  await writeAuditLog(admin.id, 'delete', 'blog', id, { name: post.title, slug: post.slug, status: post.status }, { name: post.title });
  publishContentChange('blog');
  return NextResponse.json({ success: true });
}
