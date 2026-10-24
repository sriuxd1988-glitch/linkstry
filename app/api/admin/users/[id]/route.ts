import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAdmin, writeAuditLog } from '@/lib/auth';
import { UserUpdateSchema, deleteBlockedReason, updateBlockedReason } from '@/lib/user-admin';
import { countActiveAdmins, loadUser, setUserPlan, signOutEverywhere } from '@/lib/user-admin-server';

/** Changes an account's name, plan or status. Suspending or banning signs it out everywhere. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const { id } = await params;
  const before = await loadUser(id);
  if (!before) return NextResponse.json({ error: 'Account not found' }, { status: 404 });

  const parsed = UserUpdateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid input' }, { status: 400 });
  const change = parsed.data;

  const blocked = updateBlockedReason({ self: id === admin.id, targetPlan: before.plan, targetStatus: before.status, change, activeAdmins: await countActiveAdmins() });
  if (blocked) return NextResponse.json({ error: blocked }, { status: 409 });

  if (change.name !== undefined || change.status) {
    await prisma.user.update({ where: { id }, data: { ...(change.name !== undefined ? { name: change.name || null } : {}), ...(change.status ? { status: change.status } : {}) } });
  }
  if (change.plan && change.plan !== before.plan) await setUserPlan(id, change.plan);
  if (change.status && change.status !== 'ACTIVE') await signOutEverywhere(id);

  const after = await loadUser(id);
  const keys = (['name', 'plan', 'status'] as const).filter((k) => change[k] !== undefined && change[k] !== before[k]);
  if (keys.length) {
    await writeAuditLog(
      admin.id,
      'update',
      'user',
      id,
      { name: before.email, ...Object.fromEntries(keys.map((k) => [k, before[k]])) },
      { name: before.email, ...Object.fromEntries(keys.map((k) => [k, after![k]])) },
    );
  }
  return NextResponse.json({ user: after });
}

const DeleteSchema = z.object({ confirmEmail: z.string().trim().toLowerCase() });

/** Deletes the account and everything linked to it (sessions, sign-in methods, plan). Type the email to confirm. */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const { id } = await params;
  const user = await loadUser(id);
  if (!user) return NextResponse.json({ error: 'Account not found' }, { status: 404 });

  const parsed = DeleteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || parsed.data.confirmEmail !== user.email) return NextResponse.json({ error: 'Type the account’s email exactly to confirm' }, { status: 400 });

  const blocked = deleteBlockedReason({ self: id === admin.id, targetPlan: user.plan, targetStatus: user.status, activeAdmins: await countActiveAdmins() });
  if (blocked) return NextResponse.json({ error: blocked }, { status: 409 });

  await prisma.user.delete({ where: { id } });
  await writeAuditLog(admin.id, 'delete', 'user', id, { name: user.email, plan: user.plan, status: user.status }, { name: user.email });
  return NextResponse.json({ success: true });
}
