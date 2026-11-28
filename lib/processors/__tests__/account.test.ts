import { describe, expect, it } from 'vitest';
import { AUTH_ERRORS, LoginSchema, SignupSchema, firstIssue, planFromRoles } from '@/lib/account';
import { authorizationUrl, callbackUrl, isConfigured, parseFacebookProfile, parseGoogleProfile } from '@/lib/oauth';

const signup = (password: string, confirmPassword = password, email = 'Asha@Example.com ') => SignupSchema.safeParse({ email, password, confirmPassword });
const issue = (r: ReturnType<typeof signup>) => (r.success ? null : firstIssue(r.error));

describe('account plans', () => {
  it('takes the highest plan from the roles', () => {
    expect(planFromRoles([])).toBe('free');
    expect(planFromRoles(['free'])).toBe('free');
    expect(planFromRoles(['free', 'paid'])).toBe('paid');
    expect(planFromRoles(['paid', 'admin'])).toBe('admin');
    expect(planFromRoles(['admin'])).toBe('admin');
  });
});

describe('signup and login forms', () => {
  it('accepts a good signup and normalises the email', () => {
    const r = signup('secret123');
    expect(r.success).toBe(true);
    expect(r.success && r.data.email).toBe('asha@example.com');
  });

  it('explains what is wrong with a signup', () => {
    expect(issue(signup('secret123', 'secret124'))).toBe('The passwords do not match');
    expect(issue(signup('short1'))).toBe('Use at least 8 characters');
    expect(issue(signup('onlyletters'))).toBe('Use at least one letter and one number');
    expect(issue(signup('12345678'))).toBe('Use at least one letter and one number');
    expect(issue(signup('secret123', 'secret123', 'not-an-email'))).toBe('Enter a valid email address');
  });

  it('needs an email and a password to log in', () => {
    expect(LoginSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true);
    const r = LoginSchema.safeParse({ email: 'a@b.co', password: '' });
    expect(r.success ? null : firstIssue(r.error)).toBe('Enter your password');
  });

  it('has a message for every OAuth error code', () => {
    for (const code of ['not_configured', 'cancelled', 'state', 'no_email', 'blocked', 'failed']) expect(AUTH_ERRORS[code]).toBeTruthy();
  });
});

describe('Google and Facebook sign-in', () => {
  const env = { GOOGLE_CLIENT_ID: 'gid', GOOGLE_CLIENT_SECRET: 'gsecret', FACEBOOK_CLIENT_ID: 'fid' } as unknown as NodeJS.ProcessEnv;

  it('is only switched on with both an ID and a secret', () => {
    expect(isConfigured('google', env)).toBe(true);
    expect(isConfigured('facebook', env)).toBe(false);
    expect(isConfigured('google', {} as NodeJS.ProcessEnv)).toBe(false);
  });

  it('builds the provider sign-in URL', () => {
    const g = new URL(authorizationUrl('google', 'https://linkstry.com', 'abc', env));
    expect(g.origin + g.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(Object.fromEntries(g.searchParams)).toMatchObject({
      client_id: 'gid',
      redirect_uri: 'https://linkstry.com/api/auth/oauth/google/callback',
      response_type: 'code',
      scope: 'openid email profile',
      state: 'abc',
    });
    expect(g.searchParams.has('client_secret')).toBe(false);

    const f = new URL(authorizationUrl('facebook', 'https://linkstry.com', 'xyz', env));
    expect(f.hostname).toBe('www.facebook.com');
    expect(f.searchParams.get('scope')).toBe('email,public_profile');
    expect(f.searchParams.get('redirect_uri')).toBe(callbackUrl('https://linkstry.com', 'facebook'));
  });

  it('only trusts a Google email that Google has verified', () => {
    expect(parseGoogleProfile({ sub: '1', email: 'a@b.co', email_verified: true, name: 'A', picture: 'p' })).toEqual({ id: '1', email: 'a@b.co', name: 'A', image: 'p' });
    expect(parseGoogleProfile({ sub: '1', email: 'a@b.co', email_verified: false })).toBeNull();
    expect(parseGoogleProfile({ sub: '1' })).toBeNull();
  });

  it('needs an email from Facebook and skips the default silhouette picture', () => {
    expect(parseFacebookProfile({ id: '9', name: 'B' })).toBeNull();
    expect(parseFacebookProfile({ id: '9', email: 'b@c.co', picture: { data: { url: 'u', is_silhouette: true } } })?.image).toBeUndefined();
    expect(parseFacebookProfile({ id: '9', email: 'b@c.co', picture: { data: { url: 'u', is_silhouette: false } } })?.image).toBe('u');
  });
});
