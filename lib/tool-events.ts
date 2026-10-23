import 'server-only';
import { prisma } from './prisma';
import { hashIp, rateLimit } from './rate-limit';

/**
 * Anonymous tool events: page views (for "Trending this week") and helpful votes.
 * Only the tool, the event and a hashed IP are stored; one view per visitor per tool per half hour counts.
 */

const recentViews = new Map<string, number>();
const VIEW_WINDOW_MS = 30 * 60 * 1000;

export async function recordToolEvent(slug: string, event: 'tool_view' | 'helpful_yes' | 'helpful_no', ip: string): Promise<boolean> {
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) return false;
  if (!rateLimit(`events:${ip}`, 120, 60_000).ok) return false;
  const ipHash = hashIp(ip);
  if (event === 'tool_view') {
    const key = `${ipHash}:${slug}`;
    const last = recentViews.get(key);
    if (last && Date.now() - last < VIEW_WINDOW_MS) return false;
    recentViews.set(key, Date.now());
    if (recentViews.size > 50_000) {
      for (const [k, t] of recentViews) if (Date.now() - t > VIEW_WINDOW_MS) recentViews.delete(k);
    }
  }
  const tool = await prisma.tool.findUnique({ where: { slug }, select: { id: true } });
  if (!tool) return false;
  await prisma.analyticsEvent.create({ data: { event, toolId: tool.id, ipHash } });
  return true;
}

/** Most viewed tools in a category over the last `days` days */
export async function trendingTools(categorySlug: string, limit = 6, days = 7): Promise<{ slug: string; views: number }[]> {
  const since = new Date(Date.now() - days * 86_400_000);
  const rows = await prisma.analyticsEvent.groupBy({
    by: ['toolId'],
    where: { event: 'tool_view', createdAt: { gte: since }, tool: { category: { slug: categorySlug }, status: 'PUBLISHED' } },
    _count: { _all: true },
    orderBy: { _count: { toolId: 'desc' } },
    take: limit,
  });
  const ids = rows.map((r) => r.toolId!).filter(Boolean);
  const tools = await prisma.tool.findMany({ where: { id: { in: ids } }, select: { id: true, slug: true } });
  return rows.map((r) => ({ slug: tools.find((t) => t.id === r.toolId)?.slug ?? '', views: r._count._all })).filter((r) => r.slug);
}
