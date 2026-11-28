import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyPassword } from '@/lib/password';
import { LoginSchema, firstIssue, planFromRoles } from '@/lib/account';
import { crossSiteBlock, rateLimited, signIn } from '@/lib/user-auth';

export async function POST(request: NextRequest) {
  const blocked = await crossSiteBlock(request);
  if (blocked) return blocked;
  if (await rateLimited('login', 10)) {
    return NextResponse.json({ error: 'Too many attempts. Try again in 15 minutes.' }, { status: 429 });
  }

  const parsed = LoginSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: firstIssue(parsed.error) }, { status: 400 });

  const { email, password } = parsed.data;
  const user = await prisma.user.findUnique({
    where: { email },
    include: { roles: { include: { role: true } } },
  });
  const passwordOk = await verifyPassword(password, user?.passwordHash);

  if (!user || !passwordOk) {
    return NextResponse.json({ error: 'Wrong email or password' }, { status: 401 });
  }
  if (user.status !== 'ACTIVE') {
    return NextResponse.json({ error: 'This account is not active. Contact us if you think this is a mistake.' }, { status: 403 });
  }

  const plan = planFromRoles(user.roles.map((r) => r.role.name));

  return signIn(NextResponse.json({ user: { id: user.id, email: user.email, plan } }), user.id, request);
}
