import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import { ArrowDownRight, ArrowUpRight, Boxes, Crown, Eye, Inbox, Users, type LucideIcon } from 'lucide-react';
import { PageHeader } from '@/components/admin/ui';
import { PlanBadge } from '@/components/admin/PlanBadge';
import { DashboardChart } from '@/components/admin/DashboardChart';
import { planFromRoles } from '@/lib/account';
import { describeEntry } from '@/lib/audit';
import { dayLabel, percentChange } from '@/lib/dashboard-stats';
import { dashboardStats } from '@/lib/dashboard-stats-server';
import { cn } from '@/lib/utils';

function Kpi({ label, value, note, icon: Icon, href, trend }: { label: string; value: number; note: string; icon: LucideIcon; href: string; trend?: number | null }) {
  return (
    <Link href={href} className="rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/50">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <Icon className="h-5 w-5 text-primary" aria-hidden />
      </div>
      <p className="mt-2 text-3xl font-bold tabular-nums">{value.toLocaleString('en-IN')}</p>
      <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
        {trend != null && trend !== 0 && (
          <span className={cn('inline-flex items-center font-medium', trend > 0 ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400')}>
            {trend > 0 ? <ArrowUpRight className="h-4 w-4" aria-hidden /> : <ArrowDownRight className="h-4 w-4" aria-hidden />}
            {Math.abs(trend)}%
          </span>
        )}
        {note}
      </p>
    </Link>
  );
}

function Panel({ title, href, linkText, children }: { title: string; href?: string; linkText?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-semibold">{title}</h2>
        {href && (
          <Link href={href} className="text-sm text-primary hover:underline">
            {linkText}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => <p className="py-6 text-center text-sm text-muted-foreground">{children}</p>;

export default async function AdminDashboard() {
  const s = await dashboardStats(30);
  const labels = s.labels.map(dayLabel);
  const trend = percentChange(s.viewsThisWeek, s.viewsLastWeek);

  return (
    <div className="max-w-7xl space-y-6">
      <PageHeader title="Dashboard" description="How the site is doing: accounts, visits and what needs your attention." />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Kpi label="Accounts" value={s.accounts} note={`${s.newAccounts} new this week`} icon={Users} href="/admin/users" />
        <Kpi label="Paid accounts" value={s.plans.paid} note={`${s.plans.admin} ${s.plans.admin === 1 ? 'admin' : 'admins'}`} icon={Crown} href="/admin/users?plan=paid" />
        <Kpi label="Tool views this week" value={s.viewsThisWeek} note={trend == null ? 'none last week' : 'vs last week'} icon={Eye} href="/admin/analytics" trend={trend} />
        <Kpi label="Unread messages" value={s.unread} note={s.unread ? 'waiting for a reply' : 'all caught up'} icon={Inbox} href="/admin/messages" />
        <Kpi label="Published tools" value={s.published} note={`${s.locked} need an account or plan`} icon={Boxes} href="/admin/tools" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Sign-ups, last 30 days" href="/admin/users" linkText="All users">
          {s.signups.some(Boolean) ? <DashboardChart chart={{ type: 'bar', labels, series: [{ name: 'Sign-ups', values: s.signups }], format: 'number' }} /> : <Empty>No sign-ups in the last 30 days.</Empty>}
        </Panel>
        <Panel title="Tool views, last 30 days" href="/admin/analytics" linkText="Analytics">
          {s.views.some(Boolean) ? <DashboardChart chart={{ type: 'line', labels, series: [{ name: 'Views', values: s.views }], format: 'number' }} /> : <Empty>No tool views recorded yet.</Empty>}
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Most viewed this week" href="/admin/tools" linkText="Tools">
          {s.topTools.length === 0 ? (
            <Empty>No views this week yet.</Empty>
          ) : (
            <ol className="space-y-2 text-sm">
              {s.topTools.map((t, i) => (
                <li key={t.id} className="flex items-center gap-3">
                  <span className="w-5 text-right tabular-nums text-muted-foreground">{i + 1}</span>
                  <a href={`/tools/${t.slug}`} target="_blank" rel="noopener" className="min-w-0 flex-1 truncate hover:text-primary">
                    {t.name}
                  </a>
                  <span className="tabular-nums text-muted-foreground">{t.views.toLocaleString('en-IN')}</span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
        <Panel title="Newest accounts" href="/admin/users" linkText="All users">
          {s.recentUsers.length === 0 ? (
            <Empty>No accounts yet.</Empty>
          ) : (
            <ul className="space-y-2.5 text-sm">
              {s.recentUsers.map((u) => (
                <li key={u.id} className="flex items-center gap-2">
                  <Link href={`/admin/users/${u.id}`} className="min-w-0 flex-1 truncate hover:text-primary">
                    {u.email}
                  </Link>
                  <PlanBadge plan={planFromRoles(u.roles.map((r) => r.role.name))} />
                  <span className="hidden whitespace-nowrap text-xs text-muted-foreground sm:inline">{formatDistanceToNow(u.createdAt, { addSuffix: true })}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Recent admin changes" href="/admin/audit" linkText="Audit log">
          {s.recentChanges.length === 0 ? (
            <Empty>No changes yet.</Empty>
          ) : (
            <ul className="space-y-2.5 text-sm">
              {s.recentChanges.map((c) => (
                <li key={c.id}>
                  <p className="truncate">{describeEntry(c)}</p>
                  <p className="text-xs text-muted-foreground">
                    {c.actor?.email ?? 'a deleted user'} · {formatDistanceToNow(c.createdAt, { addSuffix: true })}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
