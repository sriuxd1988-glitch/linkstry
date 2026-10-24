import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import { PageHeader } from '@/components/admin/ui';
import { overall, runHealthChecks, type CheckState } from '@/lib/health';
import { cn } from '@/lib/utils';

const ICON = { ok: CheckCircle2, warn: AlertTriangle, fail: XCircle, info: Info } as const;
const COLOR: Record<CheckState, string> = {
  ok: 'text-green-600 dark:text-green-400',
  warn: 'text-amber-600 dark:text-amber-400',
  fail: 'text-red-600 dark:text-red-400',
  info: 'text-muted-foreground',
};
const SUMMARY: Record<CheckState, string> = { ok: 'Everything looks good', warn: 'Working, with things to look at', fail: 'Something needs fixing', info: '' };

export default async function AdminHealth() {
  const checks = await runHealthChecks();
  const state = overall(checks);
  const SummaryIcon = ICON[state];
  const groups = [...new Set(checks.map((c) => c.group))];

  return (
    <div className="max-w-4xl">
      <PageHeader title="Health" description="Checks on the database, security, settings and content. Reload the page to run them again." />
      <div className={cn('mb-6 flex items-center gap-3 rounded-xl border p-4', state === 'ok' ? 'border-green-300 bg-green-50 dark:border-green-900 dark:bg-green-950/30' : state === 'warn' ? 'border-amber-300 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30' : 'border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/30')}>
        <SummaryIcon className={cn('h-6 w-6', COLOR[state])} aria-hidden />
        <p className="font-semibold">{SUMMARY[state]}</p>
      </div>
      <div className="space-y-6">
        {groups.map((g) => (
          <section key={g} className="rounded-xl border border-border bg-card" aria-labelledby={`h-${g}`}>
            <h2 id={`h-${g}`} className="border-b border-border px-5 py-3 font-semibold">
              {g}
            </h2>
            <ul className="divide-y divide-border">
              {checks
                .filter((c) => c.group === g)
                .map((c) => {
                  const Icon = ICON[c.state];
                  return (
                    <li key={c.name} className="flex items-start gap-3 px-5 py-3 text-sm">
                      <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', COLOR[c.state])} aria-label={c.state} />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{c.name}</p>
                        <p className="break-words text-muted-foreground">{c.detail}</p>
                      </div>
                      {c.href && (
                        <Link href={c.href} className="shrink-0 text-primary hover:underline">
                          Open
                        </Link>
                      )}
                    </li>
                  );
                })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
