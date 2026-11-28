import 'server-only';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createSession, hashToken } from '@/lib/session';
import { planFromRoles, type OAuthProvider, type Plan } from '@/lib/account';
import { getSiteConfig } from '@/lib/site-config-server';

/** Thrown when a new person tries to sign up with Google or Facebook while sign-ups are closed */
export class SignupsClosed extends Error {}

/**
 * Site accounts (free, paid and admin users) signed in from the Login / Sign up popup.
 * Uses the same sessions table as the admin panel, with its own cookie, so signing in here does not open the admin panel.
 */

export const USER_COOKIE = 'linkstry_session';

export interface SiteUser {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  plan: Plan;
  createdAt: Date;
  /** How the account can sign in: 'email' when it has a password, plus each linked provider */
  methods: string[];
}

const userInclude = { roles: { include: { role: true } }, accounts: { select: { providerId: true } } } as const;

/** The signed-in user for this request, or null. Cached so a page and its layout share one lookup. */
export const getCurrentUser = cache(async (): Promise<SiteUser | null> => {
  const c = await cookies();
  const token = c.get(USER_COOKIE)?.value || c.get('alltools_session')?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({ where: { token: hashToken(token) }, include: { user: { include: userInclude } } });
  if (!session || session.expiresAt < new Date() || session.user.status !== 'ACTIVE') return null;

  const { user } = session;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    image: user.image,
    plan: planFromRoles(user.roles.map((r) => r.role.name)),
    createdAt: user.createdAt,
    methods: [...(user.passwordHash ? ['email'] : []), ...user.accounts.map((a) => a.providerId)],
  };
});

/** Starts a session and puts its cookie on the response */
export async function signIn(response: NextResponse, userId: string, request: Request) {
  const h = await headers();
  const { token, expiresAt } = await createSession(userId, {
    ipAddress: h.get('x-forwarded-for')?.split(',')[0].trim() || h.get('x-real-ip') || undefined,
    userAgent: request.headers.get('user-agent') || undefined,
  });
  response.cookies.set(USER_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  });
  return response;
}

/** New accounts start on the free plan */
export async function giveFreePlan(userId: string) {
  const role = await prisma.role.upsert({ where: { name: 'free' }, update: {}, create: { name: 'free', description: 'Free plan' } });
  await prisma.userRole.upsert({ where: { userId_roleId: { userId, roleId: role.id } }, update: {}, create: { userId, roleId: role.id } });
}

/**
 * Finds or creates the user for a Google or Facebook profile. A provider account that was seen before signs in
 * to the same user; otherwise a verified email links it to the existing account with that email, or makes a new one.
 */
export async function userForOAuth(provider: OAuthProvider, profile: { id: string; email: string; name?: string; image?: string }) {
  const linked = await prisma.account.findUnique({ where: { providerId_accountId: { providerId: provider, accountId: profile.id } }, include: { user: true } });
  if (linked) return linked.user;

  const email = profile.email.toLowerCase();
  let user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    // A Google or Facebook login for someone new is a sign-up, which the System settings can turn off
    if (!(await getSiteConfig()).system.signupsOpen) throw new SignupsClosed();
    user = await prisma.user.create({ data: { email, name: profile.name, image: profile.image, emailVerified: new Date() } });
    await giveFreePlan(user.id);
  } else if (!user.emailVerified || (!user.image && profile.image)) {
    user = await prisma.user.update({ where: { id: user.id }, data: { emailVerified: user.emailVerified ?? new Date(), image: user.image ?? profile.image } });
  }
  await prisma.account.create({ data: { userId: user.id, providerId: provider, accountId: profile.id } });
  return user;
}

/** Form posts must come from this site (CSRF protection); returns a 403 response otherwise */
export async function crossSiteBlock(request: Request): Promise<NextResponse | null> {
  const origin = request.headers.get('origin');
  const host = (await headers()).get('host');
  if (origin && host && new URL(origin).host === host) return null;
  return NextResponse.json({ error: 'Cross-site request blocked' }, { status: 403 });
}

// Simple in-memory limiter per IP and action, like the admin login's
const attempts = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 15 * 60 * 1000;

export async function rateLimited(action: string, max: number): Promise<boolean> {
  const h = await headers();
  const key = `${action}:${h.get('x-forwarded-for')?.split(',')[0].trim() || h.get('x-real-ip') || 'unknown'}`;
  const entry = attempts.get(key);
  if (!entry || entry.resetAt < Date.now()) {
    attempts.set(key, { count: 1, resetAt: Date.now() + WINDOW_MS });
    return false;
  }
  entry.count++;
  return entry.count > max;
}
