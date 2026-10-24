import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getClientIp } from '@/lib/session';
import { hashIp, rateLimit } from '@/lib/rate-limit';
import { resolvePublic } from '@/lib/net';
import { SITE_URL } from '@/lib/site';
import { checkDestination, newCode, proFeatureRequested, ShortenSchema } from '@/lib/short-links';

const ownHost = () => new URL(SITE_URL).hostname;

export async function POST(request: NextRequest) {
  const ip = (await getClientIp()) || 'unknown';
  const limit = rateLimit(`shorten:${ip}`, 20, 10 * 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json({ error: `You have made a lot of links. Please try again in ${limit.retryAfterSec} seconds.` }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  // Locked features are refused here too, not just hidden in the page
  const pro = proFeatureRequested(body);
  if (pro) return NextResponse.json({ error: `${pro} is part of AllTools Pro, which is coming soon.` }, { status: 403 });

  const parsed = ShortenSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid input' }, { status: 400 });

  const dest = checkDestination(parsed.data.url, ownHost());
  if (!dest.ok) return NextResponse.json({ error: dest.error }, { status: 400 });
  try {
    // The domain must exist and point to the public internet (no links into private networks)
    await resolvePublic(dest.url.hostname);
  } catch (e) {
    const code = (e as { code?: string }).code;
    const error = code === 'DNS_FAILED' ? `The website ${dest.url.hostname} does not seem to exist - check the address` : 'Links to private, local or reserved network addresses cannot be shortened';
    return NextResponse.json({ error }, { status: 400 });
  }

  const alias = parsed.data.alias || '';
  if (alias && (await prisma.shortLink.findUnique({ where: { id: alias } }))) {
    return NextResponse.json({ error: `The alias "${alias}" is already taken - try another` }, { status: 409 });
  }
  let id = alias;
  for (let attempt = 0; !id && attempt < 5; attempt++) {
    const candidate = newCode();
    if (!(await prisma.shortLink.findUnique({ where: { id: candidate } }))) id = candidate;
  }
  if (!id) return NextResponse.json({ error: 'Could not create a link right now - please try again' }, { status: 503 });

  const link = await prisma.shortLink.create({ data: { id, url: dest.url.toString(), ipHash: hashIp(ip) } });
  return NextResponse.json({ code: link.id, shortUrl: `${SITE_URL}/s/${link.id}`, url: link.url, createdAt: link.createdAt }, { status: 201 });
}
