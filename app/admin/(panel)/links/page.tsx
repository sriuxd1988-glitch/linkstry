import Link from 'next/link';
import { format } from 'date-fns';
import { prisma } from '@/lib/prisma';
import { LinkList } from './LinkList';

/** Short links made with the URL Shortener: search them and disable reported ones */
export default async function AdminLinks({ searchParams }: { searchParams: Promise<{ q?: string; filter?: string }> }) {
  const { q = '', filter = 'all' } = await searchParams;
  // Accept a full short URL as well as a bare code
  const term = q.trim().replace(/^.*\/s\//, '');
  const where = {
    ...(term ? { OR: [{ id: { contains: term, mode: 'insensitive' as const } }, { url: { contains: term, mode: 'insensitive' as const } }] } : {}),
    ...(filter === 'disabled' ? { disabled: true } : {}),
  };
  const [links, total, disabled] = await Promise.all([
    prisma.shortLink.findMany({ where, orderBy: filter === 'popular' ? { clicks: 'desc' } : { createdAt: 'desc' }, take: 200 }),
    prisma.shortLink.count(),
    prisma.shortLink.count({ where: { disabled: true } }),
  ]);

  const tabs = [
    { value: 'all', label: `Newest (${total})` },
    { value: 'popular', label: 'Most clicked' },
    { value: 'disabled', label: `Disabled (${disabled})` },
  ];

  return (
    <div className="space-y-6">
      <p className="text-muted-foreground">
        Links created with the URL Shortener. Disable any that are reported as spam or phishing (see the &ldquo;Report a harmful short link&rdquo; topic in{' '}
        <Link href="/admin/messages?topic=report-link" className="text-primary hover:underline">
          Messages
        </Link>
        ). The newest 200 matching links are shown.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <form className="flex-1 min-w-[240px]">
          {filter !== 'all' && <input type="hidden" name="filter" value={filter} />}
          <input
            name="q"
            defaultValue={q}
            placeholder="Search by code, short URL or destination"
            className="w-full px-3 py-2 border border-input bg-background rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent"
          />
        </form>
        <div className="flex gap-2">
          {tabs.map((t) => (
            <Link
              key={t.value}
              href={`/admin/links?${new URLSearchParams({ ...(t.value !== 'all' ? { filter: t.value } : {}), ...(q ? { q } : {}) })}`}
              className={`px-3 py-1.5 rounded-full border text-sm ${filter === t.value ? 'bg-primary text-primary-foreground border-primary' : 'border-input hover:bg-accent'}`}
            >
              {t.label}
            </Link>
          ))}
        </div>
      </div>
      <LinkList links={links.map((l) => ({ id: l.id, url: l.url, clicks: l.clicks, disabled: l.disabled, created: format(l.createdAt, 'd MMM yyyy, HH:mm') }))} />
    </div>
  );
}
