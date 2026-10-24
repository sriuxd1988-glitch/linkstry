import { NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'crypto';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getClientIp } from '@/lib/session';
import { hashIp, rateLimit } from '@/lib/rate-limit';

const MAX_BYTES = 512 * 1024;
const EXPIRY_MS = { '1h': 3600e3, '1d': 86400e3, '7d': 7 * 86400e3, '30d': 30 * 86400e3 } as const;

const PasteSchema = z.object({
  content: z.string().min(1, 'Paste some text first'),
  expiresIn: z.enum(['1h', '1d', '7d', '30d']).optional().default('7d'),
  burnAfterRead: z.boolean().optional().default(false),
});

// URL-safe id without look-alike characters
const ALPHABET = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newId(length = 10) {
  return Array.from(randomBytes(length), (b) => ALPHABET[b % ALPHABET.length]).join('');
}

export async function POST(request: NextRequest) {
  const ip = (await getClientIp()) || 'unknown';
  const limit = rateLimit(`paste:${ip}`, 10, 10 * 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json({ error: `Too many pastes. Try again in ${limit.retryAfterSec} seconds.` }, { status: 429 });
  }

  const parsed = PasteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid input' }, { status: 400 });
  }
  if (Buffer.byteLength(parsed.data.content, 'utf8') > MAX_BYTES) {
    return NextResponse.json({ error: 'Pastes can be at most 512 KB' }, { status: 413 });
  }

  // Clear out expired pastes now and then
  if (Math.random() < 0.05) {
    await prisma.paste.deleteMany({ where: { expiresAt: { lt: new Date() } } }).catch(() => undefined);
  }

  const paste = await prisma.paste.create({
    data: {
      id: newId(),
      content: parsed.data.content,
      expiresAt: new Date(Date.now() + EXPIRY_MS[parsed.data.expiresIn]),
      burnAfterRead: parsed.data.burnAfterRead,
      ipHash: hashIp(ip),
    },
  });

  return NextResponse.json({ id: paste.id, path: `/p/${paste.id}`, expiresAt: paste.expiresAt, burnAfterRead: paste.burnAfterRead }, { status: 201 });
}
