import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, writeAuditLog } from '@/lib/auth';
import { loadUser, signOutEverywhere } from '@/lib/user-admin-server';

/** Signs the account out on every device (for a lost phone or a shared computer) */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const { id } = await params;
  const user = await loadUser(id);
  if (!user) return NextResponse.json({ error: 'Account not found' }, { status: 404 });

  const { count } = await signOutEverywhere(id);
  await writeAuditLog(admin.id, 'sign-out', 'user', id, { name: user.email, sessions: count }, { name: user.email, sessions: 0 });
  return NextResponse.json({ user: await loadUser(id), ended: count });
}
