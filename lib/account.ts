import { z } from 'zod';

/**
 * Shared rules for site accounts, safe to import from client components (the signup/login popup) and the server.
 * Every account has one plan, taken from its roles: admin beats paid, and everyone else is free.
 */

export type Plan = 'free' | 'paid' | 'admin';

export const PLAN_LABEL: Record<Plan, string> = { free: 'Free', paid: 'Paid', admin: 'Admin' };

export function planFromRoles(roles: string[]): Plan {
  if (roles.includes('admin')) return 'admin';
  if (roles.includes('paid')) return 'paid';
  return 'free';
}

export type OAuthProvider = 'google' | 'facebook';
export const OAUTH_PROVIDERS: OAuthProvider[] = ['google', 'facebook'];
export const PROVIDER_LABEL: Record<OAuthProvider | 'email', string> = { google: 'Google', facebook: 'Facebook', email: 'Email and password' };

export const PASSWORD_MIN = 8;

const email = z.string().trim().toLowerCase().email('Enter a valid email address').max(254);

export const LoginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password').max(200),
});

export const SignupSchema = z
  .object({
    email,
    password: z
      .string()
      .min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters`)
      .max(200, 'Use at most 200 characters')
      .refine((p) => /[a-z]/i.test(p) && /\d/.test(p), 'Use at least one letter and one number'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, { message: 'The passwords do not match', path: ['confirmPassword'] });

/** The first problem with a form, worded for the user */
export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Check the form and try again';
}

/** A same-site path to return to after signing in, or null (blocks //evil.com and other open redirects) */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\') || next.length > 300) return null;
  return next;
}

/** Messages for the ?auth_error= codes the OAuth callback sends back */
export const AUTH_ERRORS: Record<string, string> = {
  not_configured: 'That sign-in option is not set up yet. Use your email and password instead.',
  cancelled: 'Sign-in was cancelled.',
  state: 'Your sign-in session expired. Please try again.',
  no_email: 'We could not get a verified email address from that account. Use your email and password instead.',
  blocked: 'This account is not active. Contact us if you think this is a mistake.',
  failed: 'Sign-in failed. Please try again.',
  signups_closed: 'New sign-ups are closed right now. If you already have an account, log in with the email you used.',
};
