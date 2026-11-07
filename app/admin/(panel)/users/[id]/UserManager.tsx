'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { format, formatDistanceToNow } from 'date-fns';
import { ArrowLeft, Ban, CheckCircle2, Crown, KeyRound, Loader2, LogOut, Monitor, Shield, Trash2, UserRound } from 'lucide-react';
import { Field, Section, inputClass } from '@/components/admin/ui';
import { PlanBadge, StatusText } from '@/components/admin/PlanBadge';
import { PLAN_LABEL, PROVIDER_LABEL, type Plan } from '@/lib/account';
import { changedFields, fieldLabel, formatValue } from '@/lib/audit';
import { PLANS, STATUS_HINT, STATUS_LABEL, describeDevice, type UserStatus } from '@/lib/user-admin';
import type { AdminUserView } from '@/lib/user-admin-server';
import { cn } from '@/lib/utils';

const PLAN_HINT: Record<Plan, string> = {
  free: 'Uses tools open to everyone and those that need a free account.',
  paid: 'Also uses tools on the paid plan.',
  admin: 'Everything, plus this admin panel.',
};
const PLAN_ICON = { free: UserRound, paid: Crown, admin: Shield } as const;

export function UserManager({ initial, isSelf, history }: { initial: AdminUserView; isSelf: boolean; history: { id: string; text: string; by: string; at: string; before: unknown; after: unknown }[] }) {
  const router = useRouter();
  const [user, setUser] = useState(initial);
  const [name, setName] = useState(initial.name);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmEmail, setConfirmEmail] = useState('');

  const call = async (key: string, url: string, init: RequestInit, done: string) => {
    setBusy(key);
    setMessage(null);
    try {
      const res = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json' } });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage({ ok: false, text: data.error || 'That didn’t work. Try again.' });
      } else {
        if (data.user) {
          setUser(data.user);
          setName(data.user.name);
        }
        setMessage({ ok: true, text: done });
        router.refresh();
      }
      setBusy(null);
      return res.ok;
    } catch {
      setMessage({ ok: false, text: 'Check your connection and try again.' });
      setBusy(null);
      return false;
    }
  };

  const update = (key: string, body: object, done: string) => call(key, `/api/admin/users/${user.id}`, { method: 'PATCH', body: JSON.stringify(body) }, done);

  const setPlan = (plan: Plan) => {
    if (plan === user.plan) return;
    if (plan === 'admin' && !window.confirm(`Make ${user.email} an admin? They will be able to change everything on the site, including other accounts.`)) return;
    update(`plan-${plan}`, { plan }, `Moved to the ${PLAN_LABEL[plan]} plan.`);
  };
  const setStatus = (status: UserStatus) => {
    if (status === user.status) return;
    if (status !== 'ACTIVE' && !window.confirm(`${status === 'BANNED' ? 'Ban' : 'Suspend'} ${user.email}? They will be signed out everywhere and can’t sign in.`)) return;
    update(`status-${status}`, { status }, status === 'ACTIVE' ? 'Account reactivated.' : `Account ${STATUS_LABEL[status].toLowerCase()} and signed out everywhere.`);
  };
  const remove = async () => {
    const ok = await call('delete', `/api/admin/users/${user.id}`, { method: 'DELETE', body: JSON.stringify({ confirmEmail }) }, 'Account deleted.');
    if (ok) router.push('/admin/users');
  };

  return (
    <div className="max-w-4xl">
      <Link href="/admin/users" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All users
      </Link>
      <div className="mb-6">
        <h1 className="break-all text-2xl font-bold sm:text-3xl">{user.email}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <PlanBadge plan={user.plan} />
          <StatusText status={user.status} />
          <span>Joined {format(new Date(user.createdAt), 'd MMM yyyy')}</span>
          {isSelf && <span className="rounded-full bg-muted px-2 py-0.5 text-xs">This is you</span>}
        </p>
      </div>

      {message && (
        <p role="status" className={cn('mb-4 flex items-center gap-2 rounded-lg p-3 text-sm', message.ok ? 'bg-green-50 text-green-800 dark:bg-green-950/40 dark:text-green-300' : 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300')}>
          {message.ok && <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />} {message.text}
        </p>
      )}

      <div className="space-y-6">
        <Section title="Plan" description="What this account can use. Changes apply on their next page load.">
          <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Plan">
            {PLANS.map((p) => {
              const Icon = PLAN_ICON[p];
              const disabled = !!busy || (isSelf && p !== 'admin');
              return (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={user.plan === p}
                  disabled={disabled}
                  onClick={() => setPlan(p)}
                  title={isSelf && p !== 'admin' ? 'You can’t remove your own admin access' : undefined}
                  className={cn('rounded-xl border-2 p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50', user.plan === p ? 'border-primary bg-primary/5' : 'border-border hover:bg-accent')}
                >
                  <span className="flex items-center gap-2 font-semibold">
                    {busy === `plan-${p}` ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Icon className={cn('h-4 w-4', user.plan === p ? 'text-primary' : 'text-muted-foreground')} aria-hidden />}
                    {PLAN_LABEL[p]}
                  </span>
                  <span className="mt-1 block text-sm text-muted-foreground">{PLAN_HINT[p]}</span>
                </button>
              );
            })}
          </div>
        </Section>

        <Section title="Status">
          <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Status">
            {(Object.keys(STATUS_LABEL) as UserStatus[]).map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={user.status === s}
                disabled={!!busy || (isSelf && s !== 'ACTIVE')}
                onClick={() => setStatus(s)}
                className={cn(
                  'rounded-xl border-2 p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50',
                  user.status === s ? (s === 'ACTIVE' ? 'border-green-600 bg-green-50 dark:bg-green-950/30' : 'border-red-500 bg-red-50 dark:bg-red-950/30') : 'border-border hover:bg-accent',
                )}
              >
                <span className="flex items-center gap-2 font-semibold">
                  {busy === `status-${s}` ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : s === 'ACTIVE' ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : <Ban className="h-4 w-4" aria-hidden />}
                  {STATUS_LABEL[s]}
                </span>
                <span className="mt-1 block text-sm text-muted-foreground">{STATUS_HINT[s]}</span>
              </button>
            ))}
          </div>
        </Section>

        <Section title="Profile">
          <Field id="u-name" label="Display name" hint="Shown on their dashboard. Leave empty to use the start of their email.">
            <div className="flex gap-2">
              <input id="u-name" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} maxLength={80} />
              <button
                type="button"
                onClick={() => update('name', { name }, 'Name saved.')}
                disabled={!!busy || name.trim() === user.name}
                className="shrink-0 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
              >
                {busy === 'name' ? 'Saving…' : 'Save'}
              </button>
            </div>
          </Field>
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-sm font-medium">
              <KeyRound className="h-4 w-4 text-muted-foreground" aria-hidden /> Signs in with
            </p>
            <ul className="flex flex-wrap gap-2 text-sm">
              {user.hasPassword && <li className="rounded-md bg-muted px-2.5 py-1">Email and password</li>}
              {user.providers.map((p) => (
                <li key={p.provider} className="rounded-md bg-muted px-2.5 py-1">
                  {PROVIDER_LABEL[p.provider as keyof typeof PROVIDER_LABEL] ?? p.provider} <span className="text-muted-foreground">· linked {format(new Date(p.linkedAt), 'd MMM yyyy')}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">{user.emailVerified ? 'Email confirmed by Google or Facebook.' : 'Email not confirmed (signed up with a password).'}</p>
          </div>
        </Section>

        <Section
          title="Signed-in devices"
          description="Each device stays signed in for up to 7 days."
          aside={
            user.sessions.length > 0 && (
              <button
                type="button"
                onClick={() => call('signout', `/api/admin/users/${user.id}/signout`, { method: 'POST' }, isSelf ? 'Signed out everywhere, including here.' : 'Signed out on every device.')}
                disabled={!!busy}
                className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50"
              >
                {busy === 'signout' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <LogOut className="h-4 w-4" aria-hidden />} Sign out everywhere
              </button>
            )
          }
        >
          {user.sessions.length === 0 ? (
            <p className="text-sm text-muted-foreground">Not signed in anywhere.</p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border">
              {user.sessions.map((s) => (
                <li key={s.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                  <Monitor className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{describeDevice(s.userAgent)}</span>
                    <span className="block text-xs text-muted-foreground">
                      Signed in {formatDistanceToNow(new Date(s.createdAt), { addSuffix: true })}
                      {s.ipAddress && ` · ${s.ipAddress}`}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        {history.length > 0 && (
          <Section title="Changes to this account">
            <ul className="space-y-2 text-sm">
              {history.map((h) => {
                const changes = changedFields(h.before, h.after);
                return (
                  <li key={h.id}>
                    <span className="font-medium">{h.text.replace(/ account ".*"$/, ' account')}</span>
                    {changes.length > 0 && <span className="text-muted-foreground"> · {changes.map((c) => `${fieldLabel(c.field)}: ${formatValue(c.before)} → ${formatValue(c.after)}`).join(', ')}</span>}
                    <span className="block text-xs text-muted-foreground">
                      by {h.by}, {formatDistanceToNow(new Date(h.at), { addSuffix: true })}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Section>
        )}

        {!isSelf && (
          <section className="rounded-xl border border-red-300 p-5 dark:border-red-900 sm:p-6" aria-labelledby="danger-title">
            <h2 id="danger-title" className="text-lg font-semibold text-red-700 dark:text-red-400">
              Delete account
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">Removes the account, its sign-in methods and devices for good. This can’t be undone. To keep their history, ban them instead.</p>
            <div className="mt-4 flex flex-wrap items-end gap-2">
              <Field id="u-confirm" label={`Type ${user.email} to confirm`}>
                <input id="u-confirm" value={confirmEmail} onChange={(e) => setConfirmEmail(e.target.value)} className={cn(inputClass, 'w-72 max-w-full')} autoComplete="off" />
              </Field>
              <button
                type="button"
                onClick={remove}
                disabled={!!busy || confirmEmail.trim().toLowerCase() !== user.email}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-40"
              >
                {busy === 'delete' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Trash2 className="h-4 w-4" aria-hidden />} Delete account
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
