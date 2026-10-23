import { NextRequest, NextResponse } from 'next/server';
import { recordToolEvent } from '@/lib/tool-events';

/** "Was this helpful?" votes */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body.slug !== 'string' || typeof body.helpful !== 'boolean') return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || request.headers.get('x-real-ip') || '::1';
  await recordToolEvent(body.slug, body.helpful ? 'helpful_yes' : 'helpful_no', ip).catch(() => undefined);
  return NextResponse.json({ ok: true });
}
