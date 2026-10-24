import type { Plan } from '@/lib/account';

/**
 * Who may use a tool. PUBLIC: anyone. FREE: any signed-in account. PAID: a paid plan (admins count as paid).
 * Client-safe, so the tool page and the server apply the same rule.
 */

export type ToolAccess = 'PUBLIC' | 'FREE' | 'PAID';

export const ACCESS_LEVELS: ToolAccess[] = ['PUBLIC', 'FREE', 'PAID'];

export const ACCESS_LABEL: Record<ToolAccess, string> = { PUBLIC: 'Everyone', FREE: 'Free account', PAID: 'Paid plan' };

export const ACCESS_HINT: Record<ToolAccess, string> = {
  PUBLIC: 'Anyone can use it, no account needed.',
  FREE: 'Visitors sign up (free) or log in to use it.',
  PAID: 'Only paid-plan members (and admins) can use it.',
};

/** Whether someone on `plan` (null when signed out) may use a tool */
export function canUseTool(access: ToolAccess | undefined, plan: Plan | null): boolean {
  if (!access || access === 'PUBLIC') return true;
  if (!plan) return false;
  if (access === 'FREE') return true;
  return plan === 'paid' || plan === 'admin';
}

/** Why a visitor can't use the tool, for the lock message: they need to sign in, or they need a paid plan */
export const lockReason = (access: ToolAccess, plan: Plan | null): 'signin' | 'upgrade' | null =>
  canUseTool(access, plan) ? null : !plan ? 'signin' : 'upgrade';
