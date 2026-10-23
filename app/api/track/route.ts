import { NextRequest, NextResponse } from 'next/server';
import { recordToolEvent } from '@/lib/tool-events';

/** Counts a tool page view (sent with navigator.sendBeacon); always answers 204 */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || request.headers.get('x-real-ip') || '::1';
  if (body && typeof body.slug === 'string') await recordToolEvent(body.slug, 'tool_view', ip).catch(() => undefined);
  return new NextResponse(null, { status: 204 });
}
