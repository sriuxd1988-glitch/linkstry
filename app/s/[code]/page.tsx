import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { SitePage } from '@/components/site/SitePage';

// Every visit must hit the database (to count the click and see disabled links)
export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Short link', robots: { index: false, follow: false } };

export default async function ShortLinkPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  // Codes are case-sensitive; custom aliases are stored in lower case
  const link = (await prisma.shortLink.findUnique({ where: { id: code } })) ?? (code !== code.toLowerCase() ? await prisma.shortLink.findUnique({ where: { id: code.toLowerCase() } }) : null);
  if (!link) notFound();

  if (link.disabled) {
    return (
      <SitePage title="This link has been disabled" intro="It was reported as spam, phishing or otherwise harmful, so we no longer forward visitors to it.">
        <p>
          If you think this is a mistake, <Link href="/contact">contact us</Link> with the link address.
        </p>
      </SitePage>
    );
  }
  if (link.expiresAt && link.expiresAt < new Date()) {
    return (
      <SitePage title="This link has expired" intro="Its owner set it to stop working after a certain date.">
        <p>
          Need a short link of your own? Try our <Link href="/tools/url-shortener">URL Shortener</Link>.
        </p>
      </SitePage>
    );
  }

  await prisma.shortLink.update({ where: { id: link.id }, data: { clicks: { increment: 1 }, lastClickedAt: new Date() } }).catch(() => undefined);
  redirect(link.url);
}
