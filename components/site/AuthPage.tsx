'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  User,
  Shield,
  ShieldCheck,
  Check,
  CheckCircle2,
  Sparkles,
  ArrowUpRight,
  ArrowRight,
  Loader2,
  Layers,
  Wrench,
  Zap,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { ThemeToggle } from './ThemeToggle';
import { useSiteConfig } from './SiteConfigProvider';
import { LoginSchema, SignupSchema, firstIssue, safeNext, AUTH_ERRORS } from '@/lib/account';
import { cn } from '@/lib/utils';

interface AuthPageProps {
  mode: 'login' | 'signup';
}

export function AuthPage({ mode: initialMode }: AuthPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNext(searchParams.get('next'));
  const authError = searchParams.get('auth_error');

  const { branding, system } = useSiteConfig();
  const signupsOpen = system.signupsOpen;

  const mode = !signupsOpen && initialMode === 'signup' ? 'login' : initialMode;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [error, setError] = useState<string | null>(authError ? AUTH_ERRORS[authError] ?? AUTH_ERRORS.failed : null);
  const [busy, setBusy] = useState(false);
  const [demoRole, setDemoRole] = useState<'admin' | 'user' | null>(null);

  const fillCredentials = (role: 'admin' | 'user') => {
    setError(null);
    setDemoRole(role);
    if (role === 'admin') {
      setEmail('admin@linkstry.com');
      setPassword('change-me-please');
    } else {
      setEmail('user@linkstry.com');
      setPassword('change-me-please');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'signup' && !agreeTerms) {
      return setError('Please agree to the Terms of Service and Privacy Policy to continue.');
    }

    const payload = mode === 'login' ? { email, password } : { email, password, confirmPassword };
    const validator = mode === 'login' ? LoginSchema : SignupSchema;
    const check = validator.safeParse(payload);
    if (!check.success) {
      return setError(firstIssue(check.error));
    }

    setBusy(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        if (next) {
          window.location.href = next;
        } else if (data.user?.plan === 'admin') {
          window.location.href = '/admin/dashboard';
        } else {
          window.location.href = '/dashboard';
        }
        return;
      }
      setError(data.error || 'Something went wrong. Please check your details and try again.');
    } catch {
      setError('Could not connect to the server. Check your connection and try again.');
    }
    setBusy(false);
  };

  return (
    <div className="grid min-h-screen bg-background text-foreground min-[1040px]:grid-cols-[1.08fr_1fr] transition-colors">
      {/* Left Column: Form & Navigation */}
      <div className="flex flex-col justify-between p-6 sm:p-10 lg:p-12">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-4">
          <Link href="/" className="transition-transform hover:scale-[1.02] flex items-center">
            <BrandLogo branding={branding} size="md" />
          </Link>
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="text-xs sm:text-sm text-muted-foreground">
              {mode === 'login' ? (
                <>
                  <span className="hidden sm:inline">Don&apos;t have an account? </span>
                  {signupsOpen ? (
                    <Link
                      href={next ? `/signup?next=${encodeURIComponent(next)}` : '/signup'}
                      className="font-bold text-[#864FFE] hover:underline"
                    >
                      Sign up
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">Signups closed</span>
                  )}
                </>
              ) : (
                <>
                  <span className="hidden sm:inline">Already have an account? </span>
                  <Link
                    href={next ? `/login?next=${encodeURIComponent(next)}` : '/login'}
                    className="font-bold text-[#864FFE] hover:underline"
                  >
                    Sign in
                  </Link>
                </>
              )}
            </div>
            <ThemeToggle />
          </div>
        </header>

        {/* Center Container: Main Form */}
        <main className="flex flex-1 items-center justify-center py-10 sm:py-14">
          <div className="w-full max-w-[424px]">
            {/* Heading */}
            <div className="mb-8">
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground mb-2.5">
                {mode === 'login' ? 'Welcome back' : 'Create your account'}
              </h1>
              <p className="text-sm sm:text-[15px] text-muted-foreground leading-relaxed">
                {mode === 'login'
                  ? 'Sign in to access your tools, favorites, and dashboard.'
                  : 'Free forever. Instant access to 449+ tools. No credit card required.'}
              </p>
            </div>

            {/* Error Message */}
            {error && (
              <div
                className="mb-6 rounded-2xl bg-destructive/10 border border-destructive/20 p-4 text-sm text-destructive font-medium flex items-start gap-3 animate-in fade-in duration-200"
                role="alert"
              >
                <span className="mt-0.5 shrink-0 text-base">⚠️</span>
                <span className="leading-snug">{error}</span>
              </div>
            )}

            {/* Quick Demo Pill Buttons (Login Mode Only) */}
            {mode === 'login' && (
              <div className="mb-6 rounded-2xl border border-border/80 bg-muted/30 p-3.5 backdrop-blur-xs">
                <div className="flex items-center justify-between gap-2 mb-2.5 px-0.5">
                  <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-[#864FFE]" />
                    Quick Fill Credentials
                  </span>
                  <span className="text-[11px] text-muted-foreground/80">Click pill to fill</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => fillCredentials('admin')}
                    className={cn(
                      'group relative flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-all duration-200 cursor-pointer',
                      email === 'admin@linkstry.com'
                        ? 'border-[#864FFE] bg-[#864FFE]/10 ring-2 ring-[#864FFE]/25 text-foreground shadow-xs'
                        : 'border-border/70 bg-card hover:border-[#864FFE]/50 hover:bg-card/90 text-foreground'
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={cn(
                          'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors',
                          email === 'admin@linkstry.com'
                            ? 'bg-[#864FFE] text-white shadow-xs'
                            : 'bg-muted text-muted-foreground group-hover:text-foreground'
                        )}
                      >
                        <Shield className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold leading-tight truncate">Admin</p>
                        <p className="text-[10px] text-muted-foreground leading-tight truncate">Full access</p>
                      </div>
                    </div>
                    {email === 'admin@linkstry.com' ? (
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#864FFE] text-white text-[10px]">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold text-[#864FFE] opacity-0 group-hover:opacity-100 transition-opacity">
                        Fill →
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => fillCredentials('user')}
                    className={cn(
                      'group relative flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-all duration-200 cursor-pointer',
                      email === 'user@linkstry.com'
                        ? 'border-[#864FFE] bg-[#864FFE]/10 ring-2 ring-[#864FFE]/25 text-foreground shadow-xs'
                        : 'border-border/70 bg-card hover:border-[#864FFE]/50 hover:bg-card/90 text-foreground'
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={cn(
                          'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors',
                          email === 'user@linkstry.com'
                            ? 'bg-[#864FFE] text-white shadow-xs'
                            : 'bg-muted text-muted-foreground group-hover:text-foreground'
                        )}
                      >
                        <User className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold leading-tight truncate">User</p>
                        <p className="text-[10px] text-muted-foreground leading-tight truncate">Free member</p>
                      </div>
                    </div>
                    {email === 'user@linkstry.com' ? (
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#864FFE] text-white text-[10px]">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold text-[#864FFE] opacity-0 group-hover:opacity-100 transition-opacity">
                        Fill →
                      </span>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {/* Full Name (Sign up only) */}
              {mode === 'signup' && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                    Your Name
                  </label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground/70" />
                    <input
                      id="auth-name"
                      type="text"
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Jane Doe"
                      className="w-full h-12 pl-12 pr-4 rounded-xl border border-input bg-card text-foreground placeholder:text-muted-foreground/60 text-sm focus:outline-none focus:border-[#864FFE] focus:ring-4 focus:ring-[#864FFE]/15 transition-all shadow-xs"
                    />
                  </div>
                </div>
              )}

              {/* Email Address */}
              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground/70" />
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full h-12 pl-12 pr-4 rounded-xl border border-input bg-card text-foreground placeholder:text-muted-foreground/60 text-sm focus:outline-none focus:border-[#864FFE] focus:ring-4 focus:ring-[#864FFE]/15 transition-all shadow-xs"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="auth-password" className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Password
                  </label>
                  {mode === 'login' && (
                    <span className="text-xs text-muted-foreground cursor-default" title="Contact administrator to reset password">
                      Forgot password?
                    </span>
                  )}
                </div>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground/70" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'login' ? 'Enter your password' : 'At least 8 characters (letters + numbers)'}
                    className="w-full h-12 pl-12 pr-12 rounded-xl border border-input bg-card text-foreground placeholder:text-muted-foreground/60 text-sm focus:outline-none focus:border-[#864FFE] focus:ring-4 focus:ring-[#864FFE]/15 transition-all shadow-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground transition-colors"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Confirm Password (Sign up only) */}
              {mode === 'signup' && (
                <div>
                  <label htmlFor="auth-confirm" className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground/70" />
                    <input
                      id="auth-confirm"
                      type={showConfirm ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat your password"
                      className="w-full h-12 pl-12 pr-12 rounded-xl border border-input bg-card text-foreground placeholder:text-muted-foreground/60 text-sm focus:outline-none focus:border-[#864FFE] focus:ring-4 focus:ring-[#864FFE]/15 transition-all shadow-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((v) => !v)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground transition-colors"
                      aria-label={showConfirm ? 'Hide password' : 'Show password'}
                    >
                      {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              )}

              {/* Login Options: Remember Me */}
              {mode === 'login' && (
                <div className="flex items-center pt-1">
                  <label className="flex items-center gap-2.5 text-xs sm:text-sm text-muted-foreground cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded text-[#864FFE] border-input focus:ring-[#864FFE] accent-[#864FFE]"
                    />
                    <span>Remember my session</span>
                  </label>
                </div>
              )}

              {/* Signup Terms Agreement */}
              {mode === 'signup' && (
                <div className="flex items-start gap-2.5 pt-1 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    id="terms-check"
                    checked={agreeTerms}
                    onChange={(e) => setAgreeTerms(e.target.checked)}
                    className="w-4 h-4 mt-0.5 rounded text-[#864FFE] border-input focus:ring-[#864FFE] accent-[#864FFE] shrink-0"
                  />
                  <label htmlFor="terms-check" className="cursor-pointer leading-snug">
                    I agree to the{' '}
                    <Link href="/terms" target="_blank" className="font-semibold text-foreground underline hover:text-[#864FFE]">
                      Terms of Service
                    </Link>{' '}
                    and{' '}
                    <Link href="/privacy" target="_blank" className="font-semibold text-foreground underline hover:text-[#864FFE]">
                      Privacy Policy
                    </Link>
                    .
                  </label>
                </div>
              )}

              {/* Submit CTA Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="group relative w-full h-12 rounded-full bg-[#864FFE] hover:bg-[#723be8] text-white font-semibold text-base transition-all duration-300 flex items-center justify-between pl-6 pr-1.5 shadow-[0_4px_16px_rgba(134,79,254,0.35)] hover:shadow-[0_8px_24px_rgba(134,79,254,0.45)] hover:-translate-y-0.5 active:scale-[0.99] disabled:opacity-60 disabled:pointer-events-none"
                >
                  <span>{busy ? (mode === 'login' ? 'Signing in…' : 'Creating account…') : mode === 'login' ? 'Sign in' : 'Create free account'}</span>
                  <span className="w-9 h-9 rounded-full bg-white text-black flex items-center justify-center shadow-xs transition-transform duration-300 group-hover:scale-105 shrink-0">
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[#864FFE]" />
                    ) : (
                      <ArrowRight className="h-4 w-4 text-[#864FFE] transition-transform duration-300 group-hover:translate-x-0.5" />
                    )}
                  </span>
                </button>
              </div>
            </form>

            {/* Bottom Security Sub-footer */}
            <div className="mt-8 pt-6 border-t border-border/60 flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0" />
              <span>Secure authentication · Zero tracking · Privacy protected</span>
            </div>
          </div>
        </main>

        {/* Footer */}
        <footer className="text-center text-xs text-muted-foreground/80 py-2">
          © {new Date().getFullYear()} {branding.siteName}. All rights reserved.
        </footer>
      </div>

      {/* Right Column: Visual Brand Showcase (like vidtry.io) */}
      <aside className="hidden min-[1040px]:flex flex-col justify-between p-10 m-4 rounded-3xl overflow-hidden relative text-white bg-[#0F0C20] border border-[#231C42] shadow-2xl">
        {/* Multi-layered atmospheric lighting */}
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#864FFE]/30 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-cyan-500/15 blur-3xl pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(134,79,254,0.25)_0%,transparent_60%)] pointer-events-none" />

        {/* Top Kicker */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-xs font-bold uppercase tracking-[0.16em] text-white/90">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>{branding.siteName.toUpperCase()} · DIGITAL TOOLBOX</span>
          </div>
          <span className="text-xs font-semibold tracking-wider text-white/60">449+ TOOLS READY</span>
        </div>

        {/* Center Mockup Card (Floating Glass Preview) */}
        <div className="relative z-10 my-auto py-8">
          <div className="mx-auto max-w-sm rounded-2xl border border-white/20 bg-white/10 p-6 backdrop-blur-xl shadow-[0_30px_70px_-20px_rgba(0,0,0,0.65)] hover:scale-[1.02] transition-transform duration-500">
            {/* Header row */}
            <div className="flex items-center gap-3.5 mb-5">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#864FFE] to-[#5B21B6] flex items-center justify-center text-white shadow-lg">
                <Zap className="h-6 w-6" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-sm text-white truncate">Image Compressor</h3>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold tracking-wide border border-emerald-500/30">
                    FREE
                  </span>
                </div>
                <p className="text-xs text-white/70 mt-0.5">WebP, PNG, JPG · In-browser</p>
              </div>
            </div>

            {/* Simulated progress visualization */}
            <div className="space-y-2 mb-4">
              <div className="flex justify-between text-xs font-medium text-white/90">
                <span>Optimizing file size</span>
                <span className="text-emerald-400 font-bold">-92% saved</span>
              </div>
              <div className="h-2 w-full bg-white/15 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-[#864FFE] via-purple-400 to-emerald-400 rounded-full w-[92%]" />
              </div>
              <div className="flex justify-between text-[11px] text-white/60 pt-0.5">
                <span>4.8 MB → 384 KB</span>
                <span>Ready in 14ms</span>
              </div>
            </div>

            {/* Badges footer */}
            <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-white/80">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                <span>100% Client-side</span>
              </span>
              <span className="text-white/50">Zero upload limits</span>
            </div>
          </div>
        </div>

        {/* Bottom Feature Showcase & Typography */}
        <div className="relative z-10 space-y-4">
          <h2 className="text-3xl xl:text-4xl font-bold tracking-tight text-white leading-[1.12]">
            Every utility you need. <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-white via-purple-200 to-[#A78BFA]">
              Zero ads, zero friction.
            </span>
          </h2>
          <p className="text-sm xl:text-base text-white/75 max-w-md leading-relaxed">
            Converters, formatters, calculators, SEO generators, and developer security tools — all in one private, lighting-fast workspace.
          </p>

          <div className="flex flex-wrap gap-2 pt-2">
            {['449+ Free Tools', 'Client-Side Privacy', 'No Credit Card', 'Instant Results'].map((pill) => (
              <span
                key={pill}
                className="px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-white/90 backdrop-blur-sm"
              >
                {pill}
              </span>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
