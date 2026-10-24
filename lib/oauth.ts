import type { OAuthProvider } from '@/lib/account';

/**
 * Google and Facebook sign-in with the OAuth 2.0 authorization-code flow, without an SDK.
 * Each provider is switched on by setting its client ID and secret in the environment.
 */

interface ProviderConfig {
  authUrl: string;
  tokenUrl: string;
  scope: string;
  clientId?: string;
  clientSecret?: string;
  extraParams?: Record<string, string>;
}

const FB_VERSION = 'v19.0';

/** Holds the random state between leaving for the provider and coming back */
export const OAUTH_STATE_COOKIE = 'alltools_oauth_state';
/** Where to go after a successful sign-in */
export const OAUTH_NEXT_COOKIE = 'alltools_oauth_next';

export function providerConfig(provider: OAuthProvider, env: NodeJS.ProcessEnv = process.env): ProviderConfig {
  if (provider === 'google') {
    return {
      authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
      tokenUrl: 'https://oauth2.googleapis.com/token',
      scope: 'openid email profile',
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      extraParams: { prompt: 'select_account' },
    };
  }
  return {
    authUrl: `https://www.facebook.com/${FB_VERSION}/dialog/oauth`,
    tokenUrl: `https://graph.facebook.com/${FB_VERSION}/oauth/access_token`,
    scope: 'email,public_profile',
    clientId: env.FACEBOOK_CLIENT_ID,
    clientSecret: env.FACEBOOK_CLIENT_SECRET,
  };
}

export const isConfigured = (provider: OAuthProvider, env: NodeJS.ProcessEnv = process.env) => {
  const c = providerConfig(provider, env);
  return !!(c.clientId && c.clientSecret);
};

/** Where the provider sends the user back; must match the redirect URI registered with the provider */
export const callbackUrl = (siteUrl: string, provider: OAuthProvider) => `${siteUrl}/api/auth/oauth/${provider}/callback`;

export function authorizationUrl(provider: OAuthProvider, siteUrl: string, state: string, env: NodeJS.ProcessEnv = process.env) {
  const c = providerConfig(provider, env);
  const params = new URLSearchParams({
    client_id: c.clientId ?? '',
    redirect_uri: callbackUrl(siteUrl, provider),
    response_type: 'code',
    scope: c.scope,
    state,
    ...c.extraParams,
  });
  return `${c.authUrl}?${params}`;
}

export interface OAuthProfile {
  id: string;
  email: string;
  name?: string;
  image?: string;
}

/** Swaps the code for an access token and reads the user's profile. Returns null when there is no verified email. */
export async function fetchProfile(provider: OAuthProvider, code: string, siteUrl: string): Promise<OAuthProfile | null> {
  const c = providerConfig(provider);
  const body = new URLSearchParams({
    client_id: c.clientId ?? '',
    client_secret: c.clientSecret ?? '',
    code,
    redirect_uri: callbackUrl(siteUrl, provider),
    grant_type: 'authorization_code',
  });
  const tokenRes = await fetch(c.tokenUrl, { method: 'POST', body, headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(10_000) });
  if (!tokenRes.ok) throw new Error(`${provider} token exchange failed (${tokenRes.status})`);
  const { access_token: accessToken } = (await tokenRes.json()) as { access_token?: string };
  if (!accessToken) throw new Error(`${provider} sent no access token`);

  if (provider === 'google') {
    const res = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`Google profile failed (${res.status})`);
    return parseGoogleProfile(await res.json());
  }
  const fields = 'id,name,email,picture.type(large)';
  const res = await fetch(`https://graph.facebook.com/${FB_VERSION}/me?fields=${encodeURIComponent(fields)}`, { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`Facebook profile failed (${res.status})`);
  return parseFacebookProfile(await res.json());
}

/** Google profile, only when Google has verified the email */
export function parseGoogleProfile(p: { sub?: string; email?: string; email_verified?: boolean; name?: string; picture?: string }): OAuthProfile | null {
  if (!p.sub || !p.email || p.email_verified !== true) return null;
  return { id: p.sub, email: p.email, name: p.name, image: p.picture };
}

/** Facebook only returns an email the person has confirmed; accounts made with a phone number have none */
export function parseFacebookProfile(p: { id?: string; email?: string; name?: string; picture?: { data?: { url?: string; is_silhouette?: boolean } } }): OAuthProfile | null {
  if (!p.id || !p.email) return null;
  const pic = p.picture?.data;
  return { id: p.id, email: p.email, name: p.name, image: pic && !pic.is_silhouette ? pic.url : undefined };
}
