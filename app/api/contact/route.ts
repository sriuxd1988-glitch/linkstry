import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { getClientIp } from '@/lib/session';
import { hashIp, rateLimit } from '@/lib/rate-limit';
import { ContactSchema } from '@/lib/contact';

export async function POST(request: NextRequest) {
  // Only accept messages sent from this site's own contact form
  const origin = request.headers.get('origin');
  const host = (await headers()).get('host');
  if (!origin || !host || new URL(origin).host !== host) {
    return NextResponse.json({ error: 'Cross-site request blocked' }, { status: 403 });
  }

  const ip = (await getClientIp()) || 'unknown';
  const limit = rateLimit(`contact:${ip}`, 5, 60 * 60 * 1000);
  if (!limit.ok) {
    const minutes = Math.ceil(limit.retryAfterSec / 60);
    return NextResponse.json({ error: `You've sent several messages already. Please try again in ${minutes} minute${minutes === 1 ? '' : 's'}.` }, { status: 429 });
  }

  const parsed = ContactSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return NextResponse.json({ error: issue?.message || 'Invalid input', field: issue?.path[0] }, { status: 400 });
  }

  const { website, ...data } = parsed.data;
  // Pretend success to bots that filled in the honeypot
  if (website) return NextResponse.json({ success: true }, { status: 201 });

  await prisma.contactMessage.create({ data: { ...data, ipHash: hashIp(ip) } });
  return NextResponse.json({ success: true }, { status: 201 });
}
