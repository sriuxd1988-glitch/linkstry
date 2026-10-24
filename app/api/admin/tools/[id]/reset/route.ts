import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireAdmin, writeAuditLog } from '@/lib/auth';
import { publishToolChange } from '@/lib/publish';
import { catalogEntry, loadToolForEditor } from '@/lib/tool-editor-server';

/**
 * Puts back the catalog's text, guide, FAQs, category, order and featured flag, undoing admin edits to them.
 * Status, access and SEO are admin-only settings and stay as they are.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const { id } = await params;
  const before = await loadToolForEditor(id);
  if (!before) return NextResponse.json({ error: 'Tool not found' }, { status: 404 });

  const entry = await catalogEntry(before.meta.slug);
  if (!entry) return NextResponse.json({ error: 'This tool is not in the catalog, so there is no original to restore' }, { status: 404 });
  const category = await prisma.toolCategory.findUnique({ where: { slug: entry.categorySlug } });
  if (!category) return NextResponse.json({ error: `The catalog category "${entry.categorySlug}" is missing` }, { status: 409 });

  const t = entry.tool;
  await prisma.$transaction([
    prisma.tool.update({
      where: { id },
      data: {
        name: t.name,
        shortDesc: t.shortDesc,
        longDesc: t.longDesc ?? null,
        categoryId: category.id,
        featured: t.featured ?? false,
        sortOrder: entry.sortOrder,
        guide: t.guide ? (t.guide as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
        editedFields: [],
      },
    }),
    ...(t.faqs
      ? [prisma.toolFaq.deleteMany({ where: { toolId: id } }), prisma.toolFaq.createMany({ data: t.faqs.map((f, i) => ({ toolId: id, question: f.q, answer: f.a, sortOrder: i })) })]
      : []),
  ]);

  await writeAuditLog(admin.id, 'restore', 'tool', id, { name: before.edit.name, editedFields: before.meta.editedFields }, { name: t.name, editedFields: [] });
  publishToolChange();
  return NextResponse.json(await loadToolForEditor(id));
}
