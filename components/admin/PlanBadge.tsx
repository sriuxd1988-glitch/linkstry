import { Crown, Shield, UserRound } from 'lucide-react';
import { PLAN_LABEL, type Plan } from '@/lib/account';
import { STATUS_LABEL, type UserStatus } from '@/lib/user-admin';
import { cn } from '@/lib/utils';

const PLAN_STYLE: Record<Plan, string> = {
  free: 'bg-muted text-foreground',
  paid: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  admin: 'bg-primary/15 text-primary',
};
const PLAN_ICON = { free: UserRound, paid: Crown, admin: Shield } as const;

export function PlanBadge({ plan }: { plan: Plan }) {
  const Icon = PLAN_ICON[plan];
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium', PLAN_STYLE[plan])}>
      <Icon className="h-3 w-3" aria-hidden /> {PLAN_LABEL[plan]}
    </span>
  );
}

const STATUS_STYLE: Record<UserStatus, string> = {
  ACTIVE: 'text-green-700 dark:text-green-400',
  INACTIVE: 'text-amber-700 dark:text-amber-400',
  BANNED: 'text-red-700 dark:text-red-400',
};

export function StatusText({ status }: { status: UserStatus }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-sm', STATUS_STYLE[status])}>
      <span className="h-2 w-2 rounded-full bg-current" aria-hidden /> {STATUS_LABEL[status]}
    </span>
  );
}
