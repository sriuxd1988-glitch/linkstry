import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAdmin, writeAuditLog } from '@/lib/auth';

const StatusSchema = z.object({ status: z.enum(['new', 'read', 'archived']) });

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;
  const { id } = await params;

  const parsed = StatusSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid status' }, { status: 400 });

  const updated = await prisma.contactMessage.updateMany({ where: { id }, data: { status: parsed.data.status } });
  if (!updated.count) return NextResponse.json({ error: 'Message not found' }, { status: 404 });

  await writeAuditLog(admin.id, 'update', 'contact_message', id, undefined, parsed.data);
  return NextResponse.json({ success: true });
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;
  const { id } = await params;

  const deleted = await prisma.contactMessage.deleteMany({ where: { id } });
  if (!deleted.count) return NextResponse.json({ error: 'Message not found' }, { status: 404 });

  await writeAuditLog(admin.id, 'delete', 'contact_message', id);
  return NextResponse.json({ success: true });
}
