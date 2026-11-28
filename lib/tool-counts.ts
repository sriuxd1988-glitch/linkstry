import 'server-only';
import { prisma } from '@/lib/prisma';
import type { ToolCounts } from '@/components/site/PricingCards';

/** Published tools in each access level, for the pricing page and the admin Plans page */
export async function toolCountsByAccess(): Promise<ToolCounts> {
  const counts: ToolCounts = { PUBLIC: 0, FREE: 0, PAID: 0 };
  try {
    const rows = await prisma.tool.groupBy({ by: ['access'], where: { status: 'PUBLISHED', category: { status: 'ACTIVE' } }, _count: { _all: true } });
    for (const r of rows) counts[r.access] = r._count._all;
  } catch (err) {
    console.warn('Database unavailable in toolCountsByAccess:', err instanceof Error ? err.message : err);
  }
  return counts;
}
