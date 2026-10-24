import 'server-only';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { planFromRoles, type Plan } from '@/lib/account';
import type { UserStatus } from '@/lib/user-admin';

export const USERS_PER_PAGE = 25;

const PLAN_ROLE_FILTER: Record<Plan, Prisma.UserWhereInput> = {
  admin: { roles: { some: { role: { name: 'admin' } } } },
  paid: { roles: { some: { role: { name: 'paid' } }, none: { role: { name: 'admin' } } } },
  free: { roles: { none: { role: { name: { in: ['paid', 'admin'] } } } } },
};

/** One page of accounts matching the filters, newest first */
export async function listUsers(f: { q: string; plan?: Plan; status?: UserStatus; page: number }) {
  const where: Prisma.UserWhereInput = {
    ...(f.q ? { OR: [{ email: { contains: f.q, mode: 'insensitive' } }, { name: { contains: f.q, mode: 'insensitive' } }] } : {}),
    ...(f.plan ? PLAN_ROLE_FILTER[f.plan] : {}),
    ...(f.status ? { status: f.status } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (f.page - 1) * USERS_PER_PAGE,
      take: USERS_PER_PAGE,
      select: {
        id: true,
        email: true,
        name: true,
        status: true,
        createdAt: true,
        passwordHash: true,
        roles: { select: { role: { select: { name: true } } } },
        accounts: { select: { providerId: true } },
        sessions: { select: { createdAt: true }, orderBy: { createdAt: 'desc' }, take: 1 },
      },
    }),
    prisma.user.count({ where }),
  ]);
  return {
    total,
    users: rows.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      status: u.status as UserStatus,
      plan: planFromRoles(u.roles.map((r) => r.role.name)),
      methods: [...(u.passwordHash ? ['email'] : []), ...u.accounts.map((a) => a.providerId)],
      createdAt: u.createdAt.toISOString(),
      lastSignIn: u.sessions[0]?.createdAt.toISOString() ?? null,
    })),
  };
}

/** How many accounts are on each plan */
export async function planCounts(): Promise<Record<Plan, number>> {
  const [admin, paid, all] = await Promise.all([prisma.user.count({ where: PLAN_ROLE_FILTER.admin }), prisma.user.count({ where: PLAN_ROLE_FILTER.paid }), prisma.user.count()]);
  return { admin, paid, free: all - admin - paid };
}

export const countActiveAdmins = () => prisma.user.count({ where: { status: 'ACTIVE', ...PLAN_ROLE_FILTER.admin } });

/** Puts the account on exactly one plan: its plan role replaces any other plan role */
export async function setUserPlan(userId: string, plan: Plan) {
  const roles = await Promise.all(
    (['free', 'paid', 'admin'] as const).map((name) =>
      prisma.role.upsert({ where: { name }, update: {}, create: { name, description: `${name[0].toUpperCase()}${name.slice(1)} plan` } }),
    ),
  );
  const target = roles.find((r) => r.name === plan)!;
  await prisma.$transaction([
    prisma.userRole.deleteMany({ where: { userId, roleId: { in: roles.filter((r) => r.id !== target.id).map((r) => r.id) } } }),
    prisma.userRole.upsert({ where: { userId_roleId: { userId, roleId: target.id } }, update: {}, create: { userId, roleId: target.id } }),
  ]);
}

/** Ends every session, so the account is signed out on all devices */
export const signOutEverywhere = (userId: string) => prisma.session.deleteMany({ where: { userId } });

/** An account with everything its admin page shows */
export async function loadUser(id: string) {
  const u = await prisma.user.findUnique({
    where: { id },
    include: {
      roles: { include: { role: true } },
      accounts: { select: { providerId: true, createdAt: true } },
      sessions: { orderBy: { createdAt: 'desc' }, select: { id: true, createdAt: true, expiresAt: true, ipAddress: true, userAgent: true } },
    },
  });
  if (!u) return null;
  return {
    id: u.id,
    email: u.email,
    name: u.name ?? '',
    status: u.status as UserStatus,
    plan: planFromRoles(u.roles.map((r) => r.role.name)),
    emailVerified: !!u.emailVerified,
    hasPassword: !!u.passwordHash,
    providers: u.accounts.map((a) => ({ provider: a.providerId, linkedAt: a.createdAt.toISOString() })),
    sessions: u.sessions.filter((s) => s.expiresAt > new Date()).map((s) => ({ id: s.id, createdAt: s.createdAt.toISOString(), ipAddress: s.ipAddress, userAgent: s.userAgent })),
    createdAt: u.createdAt.toISOString(),
  };
}
export type AdminUserView = NonNullable<Awaited<ReturnType<typeof loadUser>>>;
