import 'server-only';
import { prisma } from '@/lib/prisma';
import { fillDays, lastDays } from '@/lib/dashboard-stats';
import { planCounts } from '@/lib/user-admin-server';

const DAY = 86_400_000;

async function perDay(table: 'users' | 'analytics_events', since: Date): Promise<{ day: string; count: number }[]> {
  // Times are stored in UTC, so the day buckets are UTC days. Table names can't be query parameters, so each query
  // is written out; `since` is passed safely as a parameter
  const rows =
    table === 'users'
      ? await prisma.$queryRaw<{ day: Date; count: bigint }[]>`SELECT date_trunc('day', "createdAt") AS day, count(*) AS count FROM users WHERE "createdAt" >= ${since} GROUP BY 1`
      : await prisma.$queryRaw<{ day: Date; count: bigint }[]>`SELECT date_trunc('day', "createdAt") AS day, count(*) AS count FROM analytics_events WHERE event = 'tool_view' AND "createdAt" >= ${since} GROUP BY 1`;
  return rows.map((r) => ({ day: new Date(r.day).toISOString().slice(0, 10), count: Number(r.count) }));
}

/** Everything the admin dashboard shows, in one round of queries */
export async function dashboardStats(days = 30) {
  const now = Date.now();
  const labels = lastDays(days);
  const since = new Date(`${labels[0]}T00:00:00Z`);
  const weekAgo = new Date(now - 7 * DAY);
  const twoWeeksAgo = new Date(now - 14 * DAY);

  const [plans, newAccounts, signups, views, viewsThisWeek, viewsLastWeek, unread, published, locked, top, recentUsers, recentChanges] = await Promise.all([
    planCounts(),
    prisma.user.count({ where: { createdAt: { gte: weekAgo } } }),
    perDay('users', since),
    perDay('analytics_events', since),
    prisma.analyticsEvent.count({ where: { event: 'tool_view', createdAt: { gte: weekAgo } } }),
    prisma.analyticsEvent.count({ where: { event: 'tool_view', createdAt: { gte: twoWeeksAgo, lt: weekAgo } } }),
    prisma.contactMessage.count({ where: { status: 'new' } }),
    prisma.tool.count({ where: { status: 'PUBLISHED' } }),
    prisma.tool.count({ where: { status: 'PUBLISHED', access: { not: 'PUBLIC' } } }),
    prisma.analyticsEvent.groupBy({ by: ['toolId'], where: { event: 'tool_view', createdAt: { gte: weekAgo }, toolId: { not: null } }, _count: { _all: true }, orderBy: { _count: { toolId: 'desc' } }, take: 8 }),
    prisma.user.findMany({ orderBy: { createdAt: 'desc' }, take: 6, select: { id: true, email: true, createdAt: true, roles: { select: { role: { select: { name: true } } } } } }),
    prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 6, include: { actor: { select: { email: true } } } }),
  ]);

  const topTools = await prisma.tool.findMany({ where: { id: { in: top.map((t) => t.toolId!) } }, select: { id: true, name: true, slug: true } });
  return {
    plans,
    accounts: plans.free + plans.paid + plans.admin,
    newAccounts,
    viewsThisWeek,
    viewsLastWeek,
    unread,
    published,
    locked,
    labels,
    signups: fillDays(labels, signups),
    views: fillDays(labels, views),
    topTools: top.map((t) => ({ ...topTools.find((x) => x.id === t.toolId)!, views: t._count._all })).filter((t) => t.slug),
    recentUsers,
    recentChanges,
  };
}
