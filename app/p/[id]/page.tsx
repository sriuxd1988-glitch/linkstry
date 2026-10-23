import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { SitePage } from '@/components/site/SitePage';
import { CopyButton } from './CopyButton';
import { RevealPaste } from './RevealPaste';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Shared text',
  // Pastes are private-by-link: keep them out of search engines
  robots: { index: false, follow: false },
};

export default async function PastePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[A-Za-z0-9]{6,20}$/.test(id)) notFound();

  const paste = await prisma.paste.findUnique({ where: { id } });
  if (!paste) notFound();
  if (paste.expiresAt && paste.expiresAt < new Date()) {
    await prisma.paste.delete({ where: { id } }).catch(() => undefined);
    notFound();
  }
  if (paste.burnAfterRead) {
    return (
      <SitePage title="Shared text">
        <RevealPaste id={paste.id} />
        <p>
          <Link href="/tools/paste-share-text">Create your own paste</Link>
        </p>
      </SitePage>
    );
  }
  await prisma.paste.update({ where: { id }, data: { views: { increment: 1 } } });

  const expires = paste.expiresAt
    ? paste.expiresAt.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }) + ' UTC'
    : 'never';

  return (
    <SitePage title="Shared text">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>
          {paste.content.length.toLocaleString('en-US')} characters · {paste.views + 1} views · expires {expires}
        </span>
        <CopyButton text={paste.content} />
      </div>
      <pre className="p-4 border border-input bg-muted/50 rounded-lg font-mono text-sm overflow-auto whitespace-pre-wrap break-words max-h-[70vh]">
        {paste.content}
      </pre>
      <p>
        <Link href="/tools/paste-share-text">Create your own paste</Link>
      </p>
    </SitePage>
  );
}
