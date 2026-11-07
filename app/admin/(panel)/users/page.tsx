import Link from 'next/link';
import { format, formatDistanceToNow } from 'date-fns';
import { ChevronLeft, ChevronRight, Search, Users, X } from 'lucide-react';
import { PageHeader, inputClass } from '@/components/admin/ui';
import { PlanBadge, StatusText } from '@/components/admin/PlanBadge';
import { PLAN_LABEL, PROVIDER_LABEL } from '@/lib/account';
import { PLANS, STATUS_LABEL, parseUserFilters, type UserStatus } from '@/lib/user-admin';
import { USERS_PER_PAGE, listUsers, planCounts } from '@/lib/user-admin-server';
import { cn } from '@/lib/utils';

export default async function AdminUsers({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const f = parseUserFilters(await searchParams);
  const [{ users, total }, counts] = await Promise.all([listUsers(f), planCounts()]);
  const pages = Math.max(1, Math.ceil(total / USERS_PER_PAGE));
  const all = counts.free + counts.paid + counts.admin;
  const href = (p: Partial<typeof f>) => {
    const next = { ...f, ...p };
    const q = new URLSearchParams();
    if (next.q) q.set('q', next.q);
    if (next.plan) q.set('plan', next.plan);
    if (next.status) q.set('status', next.status);
    if (next.page > 1) q.set('page', String(next.page));
    return `/admin/users${q.size ? `?${q}` : ''}`;
  };
  const filtered = !!(f.q || f.plan || f.status);

  return (
    <div className="max-w-6xl">
      <PageHeader title="Users" description="Everyone with an account. Open an account to change its plan, suspend or ban it, sign it out or delete it." />

      <nav className="mb-4 flex flex-wrap gap-2" aria-label="Filter by plan">
        {[undefined, ...PLANS].map((p) => (
          <Link
            key={p ?? 'all'}
            href={href({ plan: p, page: 1 })}
            aria-current={f.plan === p ? 'page' : undefined}
            className={cn('rounded-full border px-3 py-1 text-sm', f.plan === p ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-accent')}
          >
            {p ? PLAN_LABEL[p] : 'All'} <span className="opacity-70">{p ? counts[p] : all}</span>
          </Link>
        ))}
      </nav>

      {/* A plain GET form, so search and filters live in the address and work without JavaScript */}
      <form action="/admin/users" className="mb-4 flex flex-wrap items-center gap-2">
        {f.plan && <input type="hidden" name="plan" value={f.plan} />}
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input name="q" defaultValue={f.q} placeholder="Search by email or name" aria-label="Search users" className={cn(inputClass, 'pl-9')} />
        </div>
        <select name="status" defaultValue={f.status ?? ''} aria-label="Filter by status" className={cn(inputClass, 'w-auto')}>
          <option value="">Any status</option>
          {(Object.keys(STATUS_LABEL) as UserStatus[]).map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover">
          Search
        </button>
        {filtered && (
          <Link href="/admin/users" className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground">
            <X className="h-4 w-4" aria-hidden /> Clear
          </Link>
        )}
      </form>

      {users.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center text-muted-foreground">
          <Users className="mx-auto h-8 w-8" aria-hidden />
          <p className="mt-2">{filtered ? 'No accounts match.' : 'No one has signed up yet.'}</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Account</th>
                <th className="px-4 py-2.5 font-medium">Plan</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Signs in with</th>
                <th className="px-4 py-2.5 font-medium">Joined</th>
                <th className="px-4 py-2.5 font-medium">Last sign-in</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3">
                    <Link href={`/admin/users/${u.id}`} className="font-medium hover:text-primary">
                      {u.email}
                    </Link>
                    {u.name && <p className="text-xs text-muted-foreground">{u.name}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <PlanBadge plan={u.plan} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusText status={u.status} />
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{u.methods.map((m) => (m === 'email' ? 'Password' : (PROVIDER_LABEL[m as keyof typeof PROVIDER_LABEL] ?? m))).join(', ') || '-'}</td>
                  <td className="px-4 py-3 text-muted-foreground" title={format(new Date(u.createdAt), 'd MMM yyyy, HH:mm')}>
                    {format(new Date(u.createdAt), 'd MMM yyyy')}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{u.lastSignIn ? formatDistanceToNow(new Date(u.lastSignIn), { addSuffix: true }) : 'Not signed in'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        <span>
          {total} {total === 1 ? 'account' : 'accounts'}
          {pages > 1 && ` · page ${f.page} of ${pages}`}
        </span>
        {pages > 1 && (
          <span className="flex gap-2">
            {f.page > 1 && (
              <Link href={href({ page: f.page - 1 })} className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 hover:bg-accent">
                <ChevronLeft className="h-4 w-4" aria-hidden /> Previous
              </Link>
            )}
            {f.page < pages && (
              <Link href={href({ page: f.page + 1 })} className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 hover:bg-accent">
                Next <ChevronRight className="h-4 w-4" aria-hidden />
              </Link>
            )}
          </span>
        )}
      </div>
    </div>
  );
}
