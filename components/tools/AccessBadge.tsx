import { Crown, Lock } from 'lucide-react';
import { ACCESS_LABEL, type ToolAccess } from '@/lib/tool-access';
import { cn } from '@/lib/utils';

/** "Free account" or "Paid plan" next to a locked tool's name in listings; nothing for tools open to everyone */
export function AccessBadge({ access, className }: { access?: ToolAccess; className?: string }) {
  if (!access || access === 'PUBLIC') return null;
  const Icon = access === 'PAID' ? Crown : Lock;
  return (
    <span
      className={cn(
        'ml-1.5 inline-flex translate-y-[-1px] items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 align-middle text-[11px] font-medium',
        access === 'PAID' ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' : 'bg-primary/10 text-primary',
        className,
      )}
    >
      <Icon className="h-3 w-3" aria-hidden />
      {ACCESS_LABEL[access]}
    </span>
  );
}
