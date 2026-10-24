import { createHash, randomBytes } from 'crypto';
import { headers } from 'next/headers';
import { prisma } from '@/lib/prisma';

/**
 * Login sessions. The browser holds a random token in an httpOnly cookie; the database stores only its SHA-256.
 */

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function createSession(userId: string, meta: { ipAddress?: string; userAgent?: string } = {}) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await prisma.session.create({
    data: { userId, token: hashToken(token), expiresAt, ipAddress: meta.ipAddress, userAgent: meta.userAgent?.slice(0, 500) },
  });
  return { token, expiresAt };
}

export async function destroySession(token: string | undefined) {
  if (!token) return;
  await prisma.session.deleteMany({ where: { token: hashToken(token) } });
}

export async function getClientIp(): Promise<string | undefined> {
  const h = await headers();
  return h.get('x-forwarded-for')?.split(',')[0].trim() || h.get('x-real-ip') || undefined;
}
