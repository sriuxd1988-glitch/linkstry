import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAdmin, writeAuditLog } from '@/lib/auth';

const PatchSchema = z.object({ disabled: z.boolean() });

/** Disable (or re-enable) a short link reported for spam or abuse */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;
  const { id } = await params;

  const parsed = PatchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });

  const updated = await prisma.shortLink.updateMany({ where: { id }, data: { disabled: parsed.data.disabled } });
  if (!updated.count) return NextResponse.json({ error: 'Link not found' }, { status: 404 });

  await writeAuditLog(admin.id, 'update', 'short_link', id, undefined, parsed.data);
  return NextResponse.json({ success: true });
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;
  const { id } = await params;

  const deleted = await prisma.shortLink.deleteMany({ where: { id } });
  if (!deleted.count) return NextResponse.json({ error: 'Link not found' }, { status: 404 });

  await writeAuditLog(admin.id, 'delete', 'short_link', id);
  return NextResponse.json({ success: true });
}
