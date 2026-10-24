import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin, writeAuditLog } from '@/lib/auth';
import { PAGE_SEEDED_FIELDS, PageSchema, changedOf } from '@/lib/content-editor';
import { markEdited, publishContentChange } from '@/lib/publish';
import { loadPageForEditor } from '@/lib/content-server';

/** Saves a page. Built-in pages (privacy, terms, cookies) keep their address. */
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const { id } = await params;
  const current = await loadPageForEditor(id);
  if (!current) return NextResponse.json({ error: 'Page not found' }, { status: 404 });

  const parsed = PageSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid input' }, { status: 400 });
  const d = parsed.data;
  if (current.meta.system && d.slug !== current.edit.slug) return NextResponse.json({ error: 'Built-in pages keep their address' }, { status: 400 });
  if (d.slug !== current.edit.slug && (await prisma.page.findUnique({ where: { slug: d.slug } }))) return NextResponse.json({ error: 'Another page already uses that address' }, { status: 409 });

  const edited = current.meta.system ? changedOf(PAGE_SEEDED_FIELDS, current.edit, d) : [];
  await prisma.page.update({
    where: { id },
    data: {
      slug: d.slug,
      title: d.title,
      seoDesc: d.summary || null,
      content: d.content,
      status: d.status,
      seoTitle: d.seoTitle || null,
      seoRobots: d.robots,
      editedFields: markEdited(current.meta.editedFields, edited),
    },
  });

  const keys = (Object.keys(d) as (keyof typeof d)[]).filter((k) => k !== 'content' && current.edit[k] !== d[k]);
  const textChanged = current.edit.content !== d.content;
  await writeAuditLog(
    admin.id,
    'update',
    'page',
    id,
    { name: current.edit.title, ...Object.fromEntries(keys.map((k) => [k, current.edit[k]])), ...(textChanged ? { text: 'previous version' } : {}) },
    { name: d.title, ...Object.fromEntries(keys.map((k) => [k, d[k]])), ...(textChanged ? { text: 'edited' } : {}) },
  );
  publishContentChange('pages');
  return NextResponse.json(await loadPageForEditor(id));
}

/** Deletes a page you made. Built-in pages can't be deleted, only hidden. */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const { id } = await params;
  const page = await prisma.page.findUnique({ where: { id } });
  if (!page) return NextResponse.json({ error: 'Page not found' }, { status: 404 });
  if (page.system) return NextResponse.json({ error: 'Built-in pages can’t be deleted. Set the page to Hidden instead.' }, { status: 400 });

  await prisma.page.delete({ where: { id } });
  await writeAuditLog(admin.id, 'delete', 'page', id, { name: page.title, slug: page.slug }, { name: page.title });
  publishContentChange('pages');
  return NextResponse.json({ success: true });
}
