import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin, writeAuditLog } from '@/lib/auth';
import { PageSchema } from '@/lib/content-editor';
import { publishContentChange } from '@/lib/publish';
import { loadPageForEditor } from '@/lib/content-server';

/** Creates a page, shown at yoursite.com/<address> */
export async function POST(request: NextRequest) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const parsed = PageSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid input' }, { status: 400 });
  const d = parsed.data;
  if (await prisma.page.findUnique({ where: { slug: d.slug } })) return NextResponse.json({ error: 'Another page already uses that address' }, { status: 409 });

  const page = await prisma.page.create({
    data: { slug: d.slug, title: d.title, seoDesc: d.summary || null, content: d.content, status: d.status, seoTitle: d.seoTitle || null, seoRobots: d.robots },
  });
  await writeAuditLog(admin.id, 'create', 'page', page.id, undefined, { name: page.title, slug: page.slug, status: page.status });
  if (page.status === 'PUBLISHED') publishContentChange('pages');
  return NextResponse.json(await loadPageForEditor(page.id), { status: 201 });
}
