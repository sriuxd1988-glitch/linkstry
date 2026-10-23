import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyPassword } from '@/lib/password';
import { createSession, setSessionCookie, getClientIp } from '@/lib/auth';

const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(200),
});

// Simple in-memory limiter: 5 failed attempts per IP per 15 minutes
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;
const failures = new Map<string, { count: number; resetAt: number }>();

function isLimited(key: string): boolean {
  const entry = failures.get(key);
  if (!entry || entry.resetAt < Date.now()) return false;
  return entry.count >= MAX_FAILURES;
}

function recordFailure(key: string) {
  const entry = failures.get(key);
  if (!entry || entry.resetAt < Date.now()) {
    failures.set(key, { count: 1, resetAt: Date.now() + WINDOW_MS });
  } else {
    entry.count++;
  }
}

export async function POST(request: NextRequest) {
  const ip = (await getClientIp()) || 'unknown';

  if (isLimited(ip)) {
    return NextResponse.json({ error: 'Too many failed attempts. Try again later.' }, { status: 429 });
  }

  const parsed = LoginSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Enter a valid email and password' }, { status: 400 });
  }

  const { email, password } = parsed.data;
  const user = await prisma.user.findUnique({
    where: { email },
    include: { roles: { include: { role: true } } },
  });

  const passwordOk = await verifyPassword(password, user?.passwordHash);
  const isAdmin = user?.roles.some((r) => r.role.name === 'admin');

  if (!user || !passwordOk || !isAdmin || user.status !== 'ACTIVE') {
    recordFailure(ip);
    return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
  }

  failures.delete(ip);

  const { token, expiresAt } = await createSession(user.id, {
    ipAddress: ip,
    userAgent: request.headers.get('user-agent') || undefined,
  });

  const response = NextResponse.json({ user: { id: user.id, email: user.email, name: user.name } });
  setSessionCookie(response, token, expiresAt);
  return response;
}
