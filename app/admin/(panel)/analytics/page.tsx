import Link from 'next/link';
import { subDays, startOfToday } from 'date-fns';
import { prisma } from '@/lib/prisma';

const DAYS = 30;

export default async function AdminAnalytics() {
  const since = subDays(startOfToday(), DAYS - 1);

  const [perTool, totals] = await Promise.all([
    prisma.toolUsage.groupBy({
      by: ['toolId'],
      where: { date: { gte: since } },
      _sum: { runs: true, successCount: true, errorCount: true },
      orderBy: { _sum: { runs: 'desc' } },
    }),
    prisma.toolUsage.aggregate({
      where: { date: { gte: since } },
      _sum: { runs: true, successCount: true, errorCount: true },
    }),
  ]);

  const tools = await prisma.tool.findMany({
    where: { id: { in: perTool.map((row) => row.toolId) } },
    select: { id: true, name: true, slug: true },
  });
  const toolById = new Map(tools.map((t) => [t.id, t]));

  const runs = totals._sum.runs ?? 0;
  const errors = totals._sum.errorCount ?? 0;
  const errorRate = runs ? ((errors / runs) * 100).toFixed(1) : '0.0';

  return (
    <div className="space-y-6">
      <p className="text-muted-foreground">
        Last {DAYS} days. Counts include tools that run on the server (network tools); tools that run entirely in the
        browser are not tracked yet.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Stat label="Runs" value={runs.toLocaleString()} />
        <Stat label="Errors" value={errors.toLocaleString()} />
        <Stat label="Error rate" value={`${errorRate}%`} />
      </div>

      <div className="overflow-x-auto border border-input rounded-lg">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-input text-xs text-muted-foreground uppercase bg-muted/50">
              <th className="p-4">Tool</th>
              <th className="p-4 text-right">Runs</th>
              <th className="p-4 text-right">Success</th>
              <th className="p-4 text-right">Errors</th>
            </tr>
          </thead>
          <tbody>
            {perTool.length === 0 ? (
              <tr><td colSpan={4} className="p-8 text-center text-muted-foreground">No usage recorded yet</td></tr>
            ) : perTool.map((row) => {
              const tool = toolById.get(row.toolId);
              return (
                <tr key={row.toolId} className="border-b border-input last:border-0">
                  <td className="p-4 font-medium">
                    {tool ? <Link href={`/tools/${tool.slug}`} className="hover:text-primary">{tool.name}</Link> : row.toolId}
                  </td>
                  <td className="p-4 text-right tabular-nums">{row._sum.runs ?? 0}</td>
                  <td className="p-4 text-right tabular-nums">{row._sum.successCount ?? 0}</td>
                  <td className="p-4 text-right tabular-nums">{row._sum.errorCount ?? 0}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-input rounded-lg p-6">
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <p className="text-3xl font-bold mt-2 tabular-nums">{value}</p>
    </div>
  );
}
