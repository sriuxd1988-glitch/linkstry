import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

/** Public click count for a short link (no personal data is collected about visitors) */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const link = await prisma.shortLink.findUnique({ where: { id: code }, select: { id: true, url: true, clicks: true, lastClickedAt: true, createdAt: true, disabled: true } });
  if (!link) return NextResponse.json({ error: 'Link not found' }, { status: 404 });
  return NextResponse.json(link, { headers: { 'Cache-Control': 'no-store' } });
}
