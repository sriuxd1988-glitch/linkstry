import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAdmin, writeAuditLog } from '@/lib/auth';
import { markEdited, publishToolChange } from '@/lib/publish';

const CategoryListSchema = z
  .array(
    z.object({
      id: z.string().min(1),
      name: z.string().trim().min(1, 'Every category needs a name').max(120),
      description: z.string().trim().max(1000),
      status: z.enum(['ACTIVE', 'HIDDEN']),
    }),
  )
  .min(1)
  .max(200)
  .refine((list) => new Set(list.map((c) => c.id)).size === list.length, 'Each category can appear once');

/** Saves the whole category list: its order (the list order), names, descriptions and visibility */
export async function PUT(request: NextRequest) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const parsed = CategoryListSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid input' }, { status: 400 });

  const existing = await prisma.toolCategory.findMany();
  const byId = new Map(existing.map((c) => [c.id, c]));
  if (parsed.data.length !== existing.length || parsed.data.some((c) => !byId.has(c.id))) {
    return NextResponse.json({ error: 'The categories changed while you were editing. Reload the page and try again.' }, { status: 409 });
  }

  const before: Record<string, Record<string, unknown>> = {};
  const after: Record<string, Record<string, unknown>> = {};
  const updates = parsed.data.flatMap((c, index) => {
    const old = byId.get(c.id)!;
    const data = { name: c.name, description: c.description || null, status: c.status, sortOrder: index };
    const fields = (Object.keys(data) as (keyof typeof data)[]).filter((k) => old[k] !== data[k]);
    if (!fields.length) return [];
    before[old.name] = Object.fromEntries(fields.map((f) => [f, old[f]]));
    after[c.name] = Object.fromEntries(fields.map((f) => [f, data[f]]));
    // The seed sets names, descriptions and order; remember edits so a re-seed keeps them (visibility is never seeded)
    const seeded = fields.filter((f) => f !== 'status');
    return [prisma.toolCategory.update({ where: { id: c.id }, data: { ...data, editedFields: markEdited(old.editedFields, seeded) } })];
  });

  if (updates.length) {
    await prisma.$transaction(updates);
    await writeAuditLog(admin.id, 'update', 'category', `${updates.length} categories`, before, after);
    publishToolChange();
  }
  return NextResponse.json({ updated: updates.length });
}
