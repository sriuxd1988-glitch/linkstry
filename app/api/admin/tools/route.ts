import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin, writeAuditLog } from '@/lib/auth';
import { invalidateCache } from '@/lib/tool-registry';
import { ToolInputSchema } from './schema';

export async function GET(request: NextRequest) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const tools = await prisma.tool.findMany({
    include: { category: { select: { id: true, name: true, slug: true } } },
    orderBy: [{ category: { sortOrder: 'asc' } }, { sortOrder: 'asc' }, { name: 'asc' }],
  });
  return NextResponse.json({ tools });
}

export async function POST(request: NextRequest) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const parsed = ToolInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid input' }, { status: 400 });
  }

  if (await prisma.tool.findUnique({ where: { slug: parsed.data.slug } })) {
    return NextResponse.json({ error: 'A tool with this slug already exists' }, { status: 409 });
  }

  const tool = await prisma.tool.create({
    data: {
      ...parsed.data,
      publishedAt: parsed.data.status === 'PUBLISHED' ? new Date() : null,
    },
  });

  await writeAuditLog(admin.id, 'create', 'tool', tool.id, undefined, tool);
  invalidateCache();
  return NextResponse.json({ tool }, { status: 201 });
}
