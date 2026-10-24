import { STATUS_OPTIONS, type ContentStatus } from '@/lib/content-editor';
import { cn } from '@/lib/utils';

const STYLE: Record<ContentStatus, string> = {
  PUBLISHED: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
  DRAFT: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-200',
  HIDDEN: 'bg-muted text-muted-foreground',
};

/** Published / Draft / Hidden, plus "Scheduled" for articles with a future date */
export function ContentStatusBadge({ status, scheduled = false }: { status: ContentStatus; scheduled?: boolean }) {
  return (
    <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', scheduled ? 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300' : STYLE[status])}>
      {scheduled ? 'Scheduled' : STATUS_OPTIONS[status]}
    </span>
  );
}
