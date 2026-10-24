import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

/** Serves an uploaded logo, favicon or share image. A new upload gets a new id, so files can be cached for good. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-z0-9]{10,40}$/i.test(id)) return new NextResponse('Not found', { status: 404 });

  const media = await prisma.media.findUnique({ where: { id }, select: { data: true, mimeType: true } });
  if (!media) return new NextResponse('Not found', { status: 404 });

  return new NextResponse(new Uint8Array(media.data), {
    headers: {
      'Content-Type': media.mimeType,
      'Cache-Control': 'public, max-age=31536000, immutable',
      // next.config.ts adds a Content-Security-Policy that stops SVG files running scripts if opened directly
    },
  });
}
