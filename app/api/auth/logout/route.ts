import { NextRequest, NextResponse } from 'next/server';
import { destroySession } from '@/lib/session';
import { USER_COOKIE, crossSiteBlock } from '@/lib/user-auth';

export async function POST(request: NextRequest) {
  const blocked = await crossSiteBlock(request);
  if (blocked) return blocked;
  await destroySession(request.cookies.get(USER_COOKIE)?.value);
  const response = NextResponse.json({ success: true });
  response.cookies.delete(USER_COOKIE);
  return response;
}
