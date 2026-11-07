import Link from 'next/link';
import { format, formatDistanceToNow } from 'date-fns';
import { ChevronLeft, ChevronRight, History } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { AUDIT_ENTITIES, changedFields, describeEntry, entityLabel, fieldLabel, formatValue } from '@/lib/audit';
import { PageHeader } from '@/components/admin/ui';
import { cn } from '@/lib/utils';

const PER_PAGE = 30;

export default async function AuditLogPage({ searchParams }: { searchParams: Promise<{ page?: string; entity?: string }> }) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const entity = params.entity && AUDIT_ENTITIES.includes(params.entity) ? params.entity : undefined;
  const where = entity ? { entity } : {};

  const [entries, total] = await Promise.all([
    prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * PER_PAGE, take: PER_PAGE, include: { actor: { select: { email: true, name: true } } } }),
    prisma.auditLog.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const link = (p: { page?: number; entity?: string }) => {
    const q = new URLSearchParams();
    if (p.entity) q.set('entity', p.entity);
    if (p.page && p.page > 1) q.set('page', String(p.page));
    return `/admin/audit${q.size ? `?${q}` : ''}`;
  };

  return (
    <div className="max-w-5xl">
      <PageHeader title="Audit log" description="Every change made in the admin panel: who made it, when, and what it changed." />

      <nav className="mb-4 flex flex-wrap gap-2" aria-label="Filter by type">
        {[undefined, ...AUDIT_ENTITIES].map((e) => (
          <Link
            key={e ?? 'all'}
            href={link({ entity: e })}
            aria-current={entity === e ? 'page' : undefined}
            className={cn('rounded-full border px-3 py-1 text-sm', entity === e ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-accent')}
          >
            {e ? entityLabel(e) : 'All'}
          </Link>
        ))}
      </nav>

      {entries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center text-muted-foreground">
          <History className="mx-auto h-8 w-8" aria-hidden />
          <p className="mt-2">No changes recorded yet.</p>
        </div>
      ) : (
        <ol className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {entries.map((e) => {
            const changes = changedFields(e.before, e.after);
            return (
              <li key={e.id} className="p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <p className="font-medium">{describeEntry(e)}</p>
                  <time dateTime={e.createdAt.toISOString()} title={format(e.createdAt, 'd MMM yyyy, HH:mm:ss')} className="text-sm text-muted-foreground">
                    {formatDistanceToNow(e.createdAt, { addSuffix: true })}
                  </time>
                </div>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  by {e.actor?.name || e.actor?.email || 'a deleted user'}
                  {e.ipAddress && <span> · {e.ipAddress}</span>}
                </p>
                {changes.length > 0 && (
                  <details className="mt-2 text-sm">
                    <summary className="cursor-pointer text-primary">
                      {changes.length} {changes.length === 1 ? 'change' : 'changes'}: {changes.map((c) => fieldLabel(c.field)).join(', ')}
                    </summary>
                    <table className="mt-2 w-full text-left">
                      <thead className="text-xs text-muted-foreground">
                        <tr>
                          <th className="py-1 pr-3 font-medium">Field</th>
                          <th className="py-1 pr-3 font-medium">Before</th>
                          <th className="py-1 font-medium">After</th>
                        </tr>
                      </thead>
                      <tbody>
                        {changes.map((c) => (
                          <tr key={c.field} className="border-t border-border align-top">
                            <td className="py-1.5 pr-3 font-medium">{fieldLabel(c.field)}</td>
                            <td className="break-all py-1.5 pr-3 text-red-700 line-through decoration-red-300 dark:text-red-400">{formatValue(c.before)}</td>
                            <td className="break-all py-1.5 text-green-700 dark:text-green-400">{formatValue(c.after)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </details>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {pages > 1 && (
        <nav className="mt-4 flex items-center justify-between text-sm" aria-label="Pages">
          <span className="text-muted-foreground">
            Page {page} of {pages} · {total} entries
          </span>
          <span className="flex gap-2">
            {page > 1 && (
              <Link href={link({ entity, page: page - 1 })} className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 hover:bg-accent">
                <ChevronLeft className="h-4 w-4" aria-hidden /> Newer
              </Link>
            )}
            {page < pages && (
              <Link href={link({ entity, page: page + 1 })} className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 hover:bg-accent">
                Older <ChevronRight className="h-4 w-4" aria-hidden />
              </Link>
            )}
          </span>
        </nav>
      )}
    </div>
  );
}
