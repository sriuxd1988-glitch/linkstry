import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getClientIp } from '@/lib/session';
import { getCurrentUser } from '@/lib/user-auth';

/**
 * Admin access. Admins sign in through the site's Log in popup like everyone else;
 * the admin panel and its API are open to signed-in accounts with the admin role.
 */

export { getClientIp };

export interface AdminUser {
  id: string;
  email: string;
  name: string | null;
}

/** Returns the signed-in admin, or null. Usable from server components and route handlers. */
export async function getAdminUser(): Promise<AdminUser | null> {
  const user = await getCurrentUser();
  if (!user || user.plan !== 'admin') return null;
  return { id: user.id, email: user.email, name: user.name };
}

/**
 * Guard for admin API routes. Returns the admin, or a 401/403 response to send back.
 * Mutating requests must come from this site's own origin (CSRF protection).
 */
export async function requireAdmin(request: Request): Promise<AdminUser | NextResponse> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const origin = request.headers.get('origin');
    const host = (await headers()).get('host');
    if (!origin || !host || new URL(origin).host !== host) {
      return NextResponse.json({ error: 'Cross-site request blocked' }, { status: 403 });
    }
  }

  const user = await getAdminUser();
  if (!user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
  return user;
}

export async function writeAuditLog(
  actorId: string,
  action: string,
  entity: string,
  entityId: string,
  before?: unknown,
  after?: unknown
) {
  await prisma.auditLog.create({
    data: {
      actorId,
      action,
      entity,
      entityId,
      before: before === undefined ? undefined : JSON.parse(JSON.stringify(before)),
      after: after === undefined ? undefined : JSON.parse(JSON.stringify(after)),
      ipAddress: await getClientIp(),
      userAgent: (await headers()).get('user-agent')?.slice(0, 500),
    },
  });
}
