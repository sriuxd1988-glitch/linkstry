import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireAdmin, writeAuditLog } from '@/lib/auth';
import { markEdited, publishToolChange } from '@/lib/publish';
import { ToolEditSchema, changedSeededFields, mergeGuide, sameValue } from '@/lib/tool-editor';
import { loadToolForEditor } from '@/lib/tool-editor-server';

/** Saves everything the tool editor edits: details, access, guide, FAQs and SEO */
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const { id } = await params;
  const current = await loadToolForEditor(id);
  if (!current) return NextResponse.json({ error: 'Tool not found' }, { status: 404 });

  const parsed = ToolEditSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid input' }, { status: 400 });
  const edit = parsed.data;

  if (!(await prisma.toolCategory.findUnique({ where: { id: edit.categoryId } }))) {
    return NextResponse.json({ error: 'That category no longer exists' }, { status: 400 });
  }

  const stored = await prisma.tool.findUniqueOrThrow({ where: { id }, select: { guide: true, publishedAt: true } });
  const edited = changedSeededFields(current.edit, edit);
  const seo = edit.seo;
  const seoEmpty = !seo.title && !seo.description && !seo.canonical && seo.robots === 'index, follow' && !seo.ogTitle && !seo.ogDescription;

  await prisma.$transaction([
    prisma.tool.update({
      where: { id },
      data: {
        name: edit.name,
        shortDesc: edit.shortDesc,
        longDesc: edit.longDesc || null,
        categoryId: edit.categoryId,
        status: edit.status,
        featured: edit.featured,
        sortOrder: edit.sortOrder,
        access: edit.access,
        guide: mergeGuide(stored.guide as Record<string, unknown> | null, edit.guide) as Prisma.InputJsonValue,
        editedFields: markEdited(current.meta.editedFields, edited),
        ...(edit.status === 'PUBLISHED' && !stored.publishedAt ? { publishedAt: new Date() } : {}),
      },
    }),
    ...(edited.includes('faqs')
      ? [
          prisma.toolFaq.deleteMany({ where: { toolId: id } }),
          prisma.toolFaq.createMany({ data: edit.faqs.map((f, i) => ({ toolId: id, question: f.question, answer: f.answer, status: f.hidden ? 'HIDDEN' : 'ACTIVE', sortOrder: i })) }),
        ]
      : []),
    seoEmpty
      ? prisma.toolSeo.deleteMany({ where: { toolId: id } })
      : prisma.toolSeo.upsert({
          where: { toolId: id },
          update: { title: seo.title || null, description: seo.description || null, canonical: seo.canonical || null, robots: seo.robots, ogTitle: seo.ogTitle || null, ogDescription: seo.ogDescription || null },
          create: { toolId: id, title: seo.title || null, description: seo.description || null, canonical: seo.canonical || null, robots: seo.robots, ogTitle: seo.ogTitle || null, ogDescription: seo.ogDescription || null },
        }),
  ]);

  // The log keeps only what changed, so long guides don't fill it
  const before: Record<string, unknown> = {};
  const after: Record<string, unknown> = {};
  for (const key of Object.keys(edit) as (keyof typeof edit)[]) {
    if (!sameValue(current.edit[key], edit[key])) {
      before[key] = current.edit[key];
      after[key] = edit[key];
    }
  }
  if (Object.keys(after).length) {
    await writeAuditLog(admin.id, 'update', 'tool', id, { name: current.edit.name, ...before }, { name: edit.name, ...after });
    publishToolChange();
  }

  const saved = await loadToolForEditor(id);
  return NextResponse.json(saved);
}
