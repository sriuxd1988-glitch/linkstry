import Link from 'next/link';
import { format } from 'date-fns';
import { prisma } from '@/lib/prisma';
import { CONTACT_TOPICS } from '@/lib/contact';
import { MessageList } from './MessageList';

const FILTERS = [
  { value: 'inbox', label: 'Inbox' },
  { value: 'new', label: 'Unread' },
  { value: 'archived', label: 'Archived' },
] as const;

export default async function AdminMessages({ searchParams }: { searchParams: Promise<{ filter?: string; topic?: string }> }) {
  const { filter = 'inbox', topic } = await searchParams;
  const statusWhere = filter === 'archived' ? { status: 'archived' } : filter === 'new' ? { status: 'new' } : { status: { not: 'archived' } };
  const topicWhere = topic && CONTACT_TOPICS.some((t) => t.value === topic) ? { topic } : {};

  const [messages, counts] = await Promise.all([
    prisma.contactMessage.findMany({ where: { ...statusWhere, ...topicWhere }, orderBy: { createdAt: 'desc' }, take: 200 }),
    prisma.contactMessage.groupBy({ by: ['status'], _count: { _all: true } }),
  ]);
  const countOf = (s: string) => counts.find((c) => c.status === s)?._count._all ?? 0;
  const filterCount = { inbox: countOf('new') + countOf('read'), new: countOf('new'), archived: countOf('archived') };

  const href = (f: string, t?: string) => {
    const p = new URLSearchParams();
    if (f !== 'inbox') p.set('filter', f);
    if (t) p.set('topic', t);
    return p.size ? `/admin/messages?${p}` : '/admin/messages';
  };

  return (
    <div className="space-y-6">
      <p className="text-muted-foreground">Messages sent through the public contact form. The newest 200 are shown.</p>

      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.value}
            href={href(f.value, topic)}
            className={`px-3 py-1.5 rounded-full border text-sm ${filter === f.value ? 'bg-primary text-primary-foreground border-primary' : 'border-input hover:bg-accent'}`}
          >
            {f.label} <span className="opacity-70">{filterCount[f.value]}</span>
          </Link>
        ))}
        <span className="mx-2 h-5 w-px bg-border" aria-hidden />
        <Link href={href(filter)} className={`px-3 py-1.5 rounded-full text-sm ${!topic ? 'font-medium text-primary' : 'text-muted-foreground hover:text-foreground'}`}>
          All topics
        </Link>
        {CONTACT_TOPICS.map((t) => (
          <Link
            key={t.value}
            href={href(filter, t.value)}
            className={`px-3 py-1.5 rounded-full text-sm ${topic === t.value ? 'font-medium text-primary' : 'text-muted-foreground hover:text-foreground'}`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      <MessageList messages={messages.map((m) => ({ ...m, createdAt: m.createdAt.toISOString(), createdLabel: format(m.createdAt, 'd MMM yyyy, HH:mm') }))} />
    </div>
  );
}
