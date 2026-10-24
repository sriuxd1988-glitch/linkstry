import 'server-only';
import { readdir } from 'fs/promises';
import path from 'path';
import { prisma } from '@/lib/prisma';
import { verifyPassword } from '@/lib/password';
import { isConfigured } from '@/lib/oauth';
import { getSiteConfig } from '@/lib/site-config-server';
import { SITE_URL } from '@/lib/site';

export type CheckState = 'ok' | 'warn' | 'fail' | 'info';
export interface Check {
  group: string;
  name: string;
  state: CheckState;
  detail: string;
  /** Where to fix it */
  href?: string;
}

/** The worst state among the checks, for the summary at the top */
export function overall(checks: Check[]): CheckState {
  if (checks.some((c) => c.state === 'fail')) return 'fail';
  if (checks.some((c) => c.state === 'warn')) return 'warn';
  return 'ok';
}

/** The password .env.example ships with; an admin still using it is a serious risk */
const EXAMPLE_PASSWORD = 'change-me-please';

async function timed<T>(fn: () => Promise<T>): Promise<{ value?: T; ms: number; error?: string }> {
  const start = performance.now();
  try {
    return { value: await fn(), ms: Math.round(performance.now() - start) };
  } catch (err) {
    return { ms: Math.round(performance.now() - start), error: err instanceof Error ? err.message.split('\n')[0] : String(err) };
  }
}

export async function runHealthChecks(): Promise<Check[]> {
  const checks: Check[] = [];
  const add = (c: Check) => checks.push(c);

  // ---------- Database ----------
  const db = await timed(() => prisma.$queryRaw`SELECT 1`);
  add(db.error ? { group: 'Database', name: 'Connection', state: 'fail', detail: `Can’t reach the database: ${db.error}` } : { group: 'Database', name: 'Connection', state: db.ms > 500 ? 'warn' : 'ok', detail: `Answered in ${db.ms} ms` });
  if (db.error) return checks;

  const applied = await timed(() => prisma.$queryRaw<{ migration_name: string }[]>`SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`);
  const shipped = await readdir(path.join(process.cwd(), 'prisma', 'migrations')).catch(() => null);
  if (applied.error || !shipped) {
    add({ group: 'Database', name: 'Migrations', state: 'info', detail: 'Couldn’t compare the migrations (the migrations folder isn’t deployed with the site).' });
  } else {
    const done = new Set(applied.value!.map((m) => m.migration_name));
    const missing = shipped.filter((m) => /^\d{14}_/.test(m) && !done.has(m));
    add(missing.length ? { group: 'Database', name: 'Migrations', state: 'fail', detail: `${missing.length} not applied (${missing.join(', ')}). Run npx prisma migrate deploy.` } : { group: 'Database', name: 'Migrations', state: 'ok', detail: `All ${done.size} applied` });
  }

  // ---------- Security ----------
  const admins = await prisma.user.findMany({ where: { status: 'ACTIVE', roles: { some: { role: { name: 'admin' } } } }, select: { email: true, passwordHash: true } });
  const weak = [];
  for (const a of admins) if (a.passwordHash && (await verifyPassword(EXAMPLE_PASSWORD, a.passwordHash))) weak.push(a.email);
  add(weak.length ? { group: 'Security', name: 'Admin passwords', state: 'fail', detail: `${weak.join(', ')} still ${weak.length === 1 ? 'uses' : 'use'} the example password from .env.example. Change it now.` } : { group: 'Security', name: 'Admin passwords', state: 'ok', detail: `${admins.length} active ${admins.length === 1 ? 'admin' : 'admins'}, none using the example password` });

  const prod = process.env.NODE_ENV === 'production';
  const localUrl = /localhost|127\.0\.0\.1/.test(SITE_URL);
  add(
    !process.env.NEXT_PUBLIC_SITE_URL
      ? { group: 'Security', name: 'Site address', state: prod ? 'fail' : 'warn', detail: 'NEXT_PUBLIC_SITE_URL isn’t set, so links in the sitemap, share cards and sign-in use http://localhost:3000.' }
      : prod && localUrl
        ? { group: 'Security', name: 'Site address', state: 'fail', detail: `NEXT_PUBLIC_SITE_URL is ${SITE_URL} on the live site.` }
        : prod && !SITE_URL.startsWith('https://')
          ? { group: 'Security', name: 'Site address', state: 'warn', detail: `${SITE_URL} isn’t HTTPS, so secure cookies and HSTS are off.` }
          : { group: 'Security', name: 'Site address', state: 'ok', detail: SITE_URL },
  );

  // ---------- Settings ----------
  const { system, ads } = await getSiteConfig();
  add(system.maintenance ? { group: 'Settings', name: 'Maintenance mode', state: 'warn', detail: 'On: visitors see the maintenance page.', href: '/admin/settings' } : { group: 'Settings', name: 'Maintenance mode', state: 'ok', detail: 'Off' });
  add(system.searchVisible ? { group: 'Settings', name: 'Search engines', state: 'ok', detail: 'The site can be listed' } : { group: 'Settings', name: 'Search engines', state: 'warn', detail: 'Hidden from search results.', href: '/admin/settings' });
  add({ group: 'Settings', name: 'Sign-ups', state: 'info', detail: system.signupsOpen ? 'Open' : 'Closed: only existing accounts can log in', href: '/admin/settings' });
  add({ group: 'Settings', name: 'Google and Facebook sign-in', state: 'info', detail: [isConfigured('google') ? 'Google on' : 'Google not set up', isConfigured('facebook') ? 'Facebook on' : 'Facebook not set up'].join(' · ') + '. Keys go in .env.' });
  add({ group: 'Settings', name: 'Ads', state: 'info', detail: ads.enabled ? `${ads.units.filter((u) => u.active).length} active` : 'Off', href: '/admin/ads' });
  add({ group: 'Settings', name: 'PageSpeed API key', state: 'info', detail: process.env.PAGESPEED_API_KEY ? 'Set: the Page Speed Test shows Lighthouse scores' : 'Not set (optional): the Page Speed Test runs its own checks only' });

  // ---------- Content ----------
  const [tools, posts, pages, categories] = await Promise.all([
    prisma.tool.count({ where: { status: 'PUBLISHED' } }),
    prisma.blogPost.count(),
    prisma.page.count({ where: { system: true } }),
    prisma.toolCategory.count({ where: { status: 'ACTIVE' } }),
  ]);
  add(tools ? { group: 'Content', name: 'Tools', state: 'ok', detail: `${tools} published in ${categories} categories` } : { group: 'Content', name: 'Tools', state: 'fail', detail: 'No published tools. Run npm run db:seed.' });
  add(posts ? { group: 'Content', name: 'Blog', state: 'ok', detail: `${posts} posts` } : { group: 'Content', name: 'Blog', state: 'warn', detail: 'Not seeded: the blog shows the built-in guides. Run npm run db:seed.' });
  add(pages >= 3 ? { group: 'Content', name: 'Pages', state: 'ok', detail: 'Privacy, terms and cookies are in place' } : { group: 'Content', name: 'Pages', state: 'fail', detail: 'Privacy, terms or cookies missing. Run npm run db:seed.' });

  // ---------- Tools ----------
  const since = new Date(Date.now() - 7 * 86_400_000);
  const usage = await prisma.toolUsage.groupBy({ by: ['toolId'], where: { date: { gte: since } }, _sum: { runs: true, errorCount: true } });
  const runs = usage.reduce((n, u) => n + (u._sum.runs ?? 0), 0);
  const errors = usage.reduce((n, u) => n + (u._sum.errorCount ?? 0), 0);
  const worst = usage.filter((u) => (u._sum.errorCount ?? 0) > 0).sort((a, b) => (b._sum.errorCount ?? 0) - (a._sum.errorCount ?? 0)).slice(0, 3);
  const names = new Map((await prisma.tool.findMany({ where: { id: { in: worst.map((w) => w.toolId) } }, select: { id: true, name: true } })).map((t) => [t.id, t.name]));
  const rate = runs ? (errors / runs) * 100 : 0;
  add({
    group: 'Tools',
    name: 'Server tool errors (7 days)',
    state: rate > 20 && errors > 10 ? 'warn' : 'ok',
    detail: runs ? `${errors} of ${runs} runs failed (${rate.toFixed(1)}%)${worst.length ? `. Most: ${worst.map((w) => `${names.get(w.toolId)} (${w._sum.errorCount})`).join(', ')}` : ''}` : 'No server tool runs this week',
    href: '/admin/analytics',
  });

  // ---------- Server ----------
  const mem = process.memoryUsage();
  add({ group: 'Server', name: 'Runtime', state: 'info', detail: `Node ${process.version} · up ${Math.round(process.uptime() / 60)} min · ${Math.round(mem.rss / 1024 / 1024)} MB memory · ${prod ? 'production' : 'development'}` });

  return checks;
}
