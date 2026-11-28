import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AuthPage } from '@/components/site/AuthPage';

export const metadata: Metadata = {
  title: 'Create Account',
  description: 'Create your free account to access 449+ online tools and utilities.',
};

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <AuthPage mode="signup" />
    </Suspense>
  );
}
