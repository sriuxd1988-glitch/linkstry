import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getAdminUser } from '@/lib/auth';
import { describeEntry } from '@/lib/audit';
import { loadUser } from '@/lib/user-admin-server';
import { UserManager } from './UserManager';

export default async function AdminUser({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [user, me, history] = await Promise.all([
    loadUser(id),
    getAdminUser(),
    prisma.auditLog.findMany({ where: { entity: 'user', entityId: id }, orderBy: { createdAt: 'desc' }, take: 20, include: { actor: { select: { email: true } } } }),
  ]);
  if (!user) notFound();
  return (
    <UserManager
      initial={user}
      isSelf={me?.id === user.id}
      history={history.map((h) => ({ id: h.id, text: describeEntry(h), by: h.actor?.email ?? 'a deleted user', at: h.createdAt.toISOString(), before: h.before, after: h.after }))}
    />
  );
}
