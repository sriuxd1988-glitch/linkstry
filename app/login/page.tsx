import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AuthPage } from '@/components/site/AuthPage';

export const metadata: Metadata = {
  title: 'Sign In',
  description: 'Sign in to access your tools, favorites, and dashboard.',
};

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <AuthPage mode="login" />
    </Suspense>
  );
}
