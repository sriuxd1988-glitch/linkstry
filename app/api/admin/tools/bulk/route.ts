import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAdmin, writeAuditLog } from '@/lib/auth';
import { markEdited, publishToolChange } from '@/lib/publish';

const BulkSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('status'), value: z.enum(['DRAFT', 'PUBLISHED', 'DISABLED', 'ARCHIVED']) }),
  z.object({ action: z.literal('access'), value: z.enum(['PUBLIC', 'FREE', 'PAID']) }),
  z.object({ action: z.literal('featured'), value: z.boolean() }),
  z.object({ action: z.literal('category'), value: z.string().min(1) }),
]);

const BodySchema = z.object({ ids: z.array(z.string().min(1)).min(1, 'Select at least one tool').max(1000) }).and(BulkSchema);

/** Changes the status, access, featured flag or category of many tools at once */
export async function POST(request: NextRequest) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const parsed = BodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid input' }, { status: 400 });
  const body = parsed.data;

  if (body.action === 'category' && !(await prisma.toolCategory.findUnique({ where: { id: body.value } }))) {
    return NextResponse.json({ error: 'That category no longer exists' }, { status: 400 });
  }

  const tools = await prisma.tool.findMany({ where: { id: { in: body.ids } }, select: { id: true, name: true, status: true, access: true, featured: true, categoryId: true, editedFields: true, publishedAt: true } });
  if (tools.length === 0) return NextResponse.json({ error: 'None of those tools exist' }, { status: 404 });

  const field = { status: 'status', access: 'access', featured: 'featured', category: 'categoryId' }[body.action];
  const changed = tools.filter((t) => t[field as keyof typeof t] !== body.value);

  await prisma.$transaction(
    changed.map((t) =>
      prisma.tool.update({
        where: { id: t.id },
        data: {
          [field]: body.value,
          // The catalog seed sets featured and category; remember the admin changed them so a re-seed keeps the change
          ...(field === 'featured' || field === 'categoryId' ? { editedFields: markEdited(t.editedFields, [field]) } : {}),
          ...(body.action === 'status' && body.value === 'PUBLISHED' && !t.publishedAt ? { publishedAt: new Date() } : {}),
        },
      }),
    ),
  );

  if (changed.length) {
    await writeAuditLog(
      admin.id,
      'bulk-update',
      'tool',
      `${changed.length} tools`,
      { [field]: [...new Set(changed.map((t) => String(t[field as keyof typeof t])))].join(', '), tools: changed.map((t) => t.name).join(', ') },
      { [field]: body.value, tools: changed.map((t) => t.name).join(', ') },
    );
    publishToolChange();
  }
  return NextResponse.json({ updated: changed.length, unchanged: tools.length - changed.length });
}
