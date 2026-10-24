import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/password';
import { SignupSchema, firstIssue } from '@/lib/account';
import { crossSiteBlock, giveFreePlan, rateLimited, signIn } from '@/lib/user-auth';
import { getSiteConfig } from '@/lib/site-config-server';

export async function POST(request: NextRequest) {
  const blocked = await crossSiteBlock(request);
  if (blocked) return blocked;
  if (!(await getSiteConfig()).system.signupsOpen) {
    return NextResponse.json({ error: 'New sign-ups are closed right now.' }, { status: 403 });
  }
  if (await rateLimited('signup', 10)) {
    return NextResponse.json({ error: 'Too many sign-ups from your network. Try again later.' }, { status: 429 });
  }

  const parsed = SignupSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: firstIssue(parsed.error) }, { status: 400 });

  const { email, password } = parsed.data;
  if (await prisma.user.findUnique({ where: { email } })) {
    return NextResponse.json({ error: 'An account with this email already exists. Log in instead.' }, { status: 409 });
  }

  const user = await prisma.user.create({ data: { email, passwordHash: await hashPassword(password) } });
  await giveFreePlan(user.id);

  return signIn(NextResponse.json({ user: { id: user.id, email: user.email } }, { status: 201 }), user.id, request);
}
