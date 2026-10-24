import { z } from 'zod';
import type { Plan } from '@/lib/account';

/**
 * Managing site accounts in the admin panel: labels, filters and the rules for changing an account.
 * Client-safe; the database work is in user-admin-server.ts.
 */

export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'BANNED';

export const STATUS_LABEL: Record<UserStatus, string> = { ACTIVE: 'Active', INACTIVE: 'Suspended', BANNED: 'Banned' };
export const STATUS_HINT: Record<UserStatus, string> = {
  ACTIVE: 'Can sign in and use the site.',
  INACTIVE: 'Signed out and cannot sign in until reactivated. Use for a temporary hold.',
  BANNED: 'Signed out and blocked for good. The email cannot be used to sign up again.',
};
export const PLANS: Plan[] = ['free', 'paid', 'admin'];

export const UserUpdateSchema = z
  .object({
    name: z.string().trim().max(80),
    plan: z.enum(['free', 'paid', 'admin']),
    status: z.enum(['ACTIVE', 'INACTIVE', 'BANNED']),
  })
  .partial()
  .refine((d) => Object.keys(d).length > 0, 'Nothing to change');
export type UserUpdate = z.infer<typeof UserUpdateSchema>;

/** List filters from the page address (?q=&plan=&status=&page=), with anything unknown ignored */
export function parseUserFilters(params: Record<string, string | undefined>) {
  const plan = PLANS.includes(params.plan as Plan) ? (params.plan as Plan) : undefined;
  const status = params.status && params.status in STATUS_LABEL ? (params.status as UserStatus) : undefined;
  const q = (params.q ?? '').trim().slice(0, 100);
  const page = Math.max(1, Math.min(10_000, Number.parseInt(params.page ?? '1', 10) || 1));
  return { q, plan, status, page };
}

/**
 * Why an admin may not make this change, or null when it is allowed. Admins can't lock themselves out, and the site
 * always keeps at least one active admin.
 */
export function updateBlockedReason(o: { self: boolean; targetPlan: Plan; targetStatus: UserStatus; change: UserUpdate; activeAdmins: number }): string | null {
  const losesAdmin = o.targetPlan === 'admin' && o.targetStatus === 'ACTIVE' && ((o.change.plan && o.change.plan !== 'admin') || (o.change.status && o.change.status !== 'ACTIVE'));
  if (o.self && o.change.plan && o.change.plan !== 'admin') return 'You can’t remove your own admin access. Ask another admin.';
  if (o.self && o.change.status && o.change.status !== 'ACTIVE') return 'You can’t suspend or ban your own account.';
  if (losesAdmin && o.activeAdmins <= 1) return 'This is the only active admin. Make someone else an admin first.';
  return null;
}

export function deleteBlockedReason(o: { self: boolean; targetPlan: Plan; targetStatus: UserStatus; activeAdmins: number }): string | null {
  if (o.self) return 'You can’t delete your own account here.';
  if (o.targetPlan === 'admin' && o.targetStatus === 'ACTIVE' && o.activeAdmins <= 1) return 'This is the only active admin and can’t be deleted.';
  return null;
}

/** A browser and system name from a user-agent string, for the sessions list */
export function describeDevice(ua: string | null | undefined): string {
  if (!ua) return 'Unknown device';
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : /curl\//i.test(ua) ? 'curl' : 'Browser';
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${browser} on ${os}` : browser;
}
