import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getClientIp } from '@/lib/session';
import { rateLimit } from '@/lib/rate-limit';

/**
 * Reveal a burn-after-reading paste. Deleting and reading happen in one statement,
 * so only the first reveal ever sees the content.
 */
export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[A-Za-z0-9]{6,20}$/.test(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const ip = (await getClientIp()) || 'unknown';
  const limit = rateLimit(`paste-reveal:${ip}`, 30, 60 * 1000);
  if (!limit.ok) return NextResponse.json({ error: `Too many requests. Try again in ${limit.retryAfterSec} seconds.` }, { status: 429 });

  const paste = await prisma.paste.delete({ where: { id, burnAfterRead: true } }).catch(() => null);
  if (!paste || (paste.expiresAt && paste.expiresAt < new Date())) {
    return NextResponse.json({ error: 'This paste has already been read or has expired.' }, { status: 404 });
  }
  return NextResponse.json({ content: paste.content });
}
