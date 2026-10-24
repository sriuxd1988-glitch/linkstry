import { randomBytes } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { OAUTH_PROVIDERS, safeNext, type OAuthProvider } from '@/lib/account';
import { OAUTH_NEXT_COOKIE, OAUTH_STATE_COOKIE, authorizationUrl, isConfigured } from '@/lib/oauth';
import { SITE_URL } from '@/lib/site';

/** Sends the user to Google or Facebook, remembering a random state to check when they come back */
export async function GET(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  if (!OAUTH_PROVIDERS.includes(provider as OAuthProvider)) return NextResponse.json({ error: 'Unknown provider' }, { status: 404 });
  if (!isConfigured(provider as OAuthProvider)) return NextResponse.redirect(new URL('/?auth_error=not_configured', request.url));

  const state = randomBytes(24).toString('base64url');
  const response = NextResponse.redirect(authorizationUrl(provider as OAuthProvider, SITE_URL, state));
  const cookie = { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: '/api/auth/oauth', maxAge: 10 * 60 };
  response.cookies.set(OAUTH_STATE_COOKIE, `${provider}:${state}`, cookie);
  const next = safeNext(request.nextUrl.searchParams.get('next'));
  if (next) response.cookies.set(OAUTH_NEXT_COOKIE, next, cookie);
  return response;
}
