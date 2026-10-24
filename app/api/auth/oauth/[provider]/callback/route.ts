import { timingSafeEqual } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { OAUTH_PROVIDERS, safeNext, type OAuthProvider } from '@/lib/account';
import { OAUTH_NEXT_COOKIE, OAUTH_STATE_COOKIE, fetchProfile, isConfigured } from '@/lib/oauth';
import { SITE_URL } from '@/lib/site';
import { SignupsClosed, signIn, userForOAuth } from '@/lib/user-auth';

const sameString = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Google or Facebook sends the user back here with a code; sign them in and open the dashboard */
export async function GET(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const fail = (code: string) => {
    const res = NextResponse.redirect(new URL(`/?auth_error=${code}`, request.url));
    res.cookies.delete({ name: OAUTH_STATE_COOKIE, path: '/api/auth/oauth' });
    res.cookies.delete({ name: OAUTH_NEXT_COOKIE, path: '/api/auth/oauth' });
    return res;
  };

  if (!OAUTH_PROVIDERS.includes(provider as OAuthProvider)) return fail('failed');
  if (!isConfigured(provider as OAuthProvider)) return fail('not_configured');

  const url = request.nextUrl;
  if (url.searchParams.get('error')) return fail('cancelled');

  const saved = request.cookies.get(OAUTH_STATE_COOKIE)?.value ?? '';
  const state = url.searchParams.get('state') ?? '';
  const code = url.searchParams.get('code');
  if (!code || !state || !sameString(saved, `${provider}:${state}`)) return fail('state');

  try {
    const profile = await fetchProfile(provider as OAuthProvider, code, SITE_URL);
    if (!profile) return fail('no_email');
    const user = await userForOAuth(provider as OAuthProvider, profile);
    if (user.status !== 'ACTIVE') return fail('blocked');

    const next = safeNext(request.cookies.get(OAUTH_NEXT_COOKIE)?.value) ?? '/dashboard';
    const response = NextResponse.redirect(new URL(next, request.url));
    response.cookies.delete({ name: OAUTH_STATE_COOKIE, path: '/api/auth/oauth' });
    response.cookies.delete({ name: OAUTH_NEXT_COOKIE, path: '/api/auth/oauth' });
    return signIn(response, user.id, request);
  } catch (err) {
    if (err instanceof SignupsClosed) return fail('signups_closed');
    console.error('OAuth sign-in failed:', err);
    return fail('failed');
  }
}
