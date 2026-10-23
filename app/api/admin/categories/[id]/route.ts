import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAdmin, writeAuditLog } from '@/lib/auth';
import { invalidateCache } from '@/lib/tool-registry';

const CategoryUpdateSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  description: z.string().trim().max(1000).nullable().optional().transform((v) => v || null),
  status: z.enum(['ACTIVE', 'HIDDEN']),
  sortOrder: z.coerce.number().int().min(0).max(10000),
}).partial();

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const { id } = await params;
  const before = await prisma.toolCategory.findUnique({ where: { id } });
  if (!before) {
    return NextResponse.json({ error: 'Category not found' }, { status: 404 });
  }

  const parsed = CategoryUpdateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid input' }, { status: 400 });
  }

  const category = await prisma.toolCategory.update({ where: { id }, data: parsed.data });
  await writeAuditLog(admin.id, 'update', 'category', id, before, category);
  invalidateCache();
  return NextResponse.json({ category });
}
