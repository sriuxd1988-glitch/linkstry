import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin, writeAuditLog } from '@/lib/auth';
import { invalidateCache } from '@/lib/tool-registry';
import { ToolInputSchema } from '../schema';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const { id } = await params;
  const before = await prisma.tool.findUnique({ where: { id } });
  if (!before) {
    return NextResponse.json({ error: 'Tool not found' }, { status: 404 });
  }

  const parsed = ToolInputSchema.partial().safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid input' }, { status: 400 });
  }

  const data = parsed.data;
  if (data.slug && data.slug !== before.slug && (await prisma.tool.findUnique({ where: { slug: data.slug } }))) {
    return NextResponse.json({ error: 'A tool with this slug already exists' }, { status: 409 });
  }

  const tool = await prisma.tool.update({
    where: { id },
    data: {
      ...data,
      publishedAt: data.status === 'PUBLISHED' && !before.publishedAt ? new Date() : undefined,
    },
  });

  await writeAuditLog(admin.id, 'update', 'tool', id, before, tool);
  invalidateCache();
  return NextResponse.json({ tool });
}
