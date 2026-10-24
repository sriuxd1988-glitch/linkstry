import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin, writeAuditLog } from '@/lib/auth';
import { DEFAULT_PAGES } from '@/lib/pages-defaults';
import { publishContentChange } from '@/lib/publish';
import { loadPageForEditor } from '@/lib/content-server';

/** Puts back a built-in page's original title, summary and text */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const { id } = await params;
  const page = await loadPageForEditor(id);
  if (!page) return NextResponse.json({ error: 'Page not found' }, { status: 404 });
  const original = DEFAULT_PAGES.find((p) => p.slug === page.edit.slug);
  if (!page.meta.system || !original) return NextResponse.json({ error: 'Only built-in pages have an original to restore' }, { status: 400 });

  await prisma.page.update({ where: { id }, data: { title: original.title, seoDesc: original.summary, content: original.content, editedFields: [] } });
  await writeAuditLog(admin.id, 'restore', 'page', id, { name: page.edit.title, text: 'edited version' }, { name: original.title, text: 'original' });
  publishContentChange('pages');
  return NextResponse.json(await loadPageForEditor(id));
}
