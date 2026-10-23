import type { Metadata } from 'next';
import Link from 'next/link';
import { SitePage } from '@/components/site/SitePage';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'Terms for using AllTools.',
};

export default function TermsPage() {
  return (
    <SitePage title="Terms of Service" intro="By using AllTools you agree to these terms.">
      <h2>Using the tools</h2>
      <p>
        The tools are free to use for personal and commercial purposes. Please do not use them to attack, scan or
        overload systems you do not own, or to break the law.
      </p>

      <h2>No warranty</h2>
      <p>
        The tools are provided &ldquo;as is&rdquo;. We work to keep results accurate, but you are responsible for
        checking any output before relying on it, especially for security-sensitive work.
      </p>

      <h2>Changes</h2>
      <p>
        Tools may be added, changed or removed at any time, and these terms may be updated. Questions?{' '}
        <Link href="/contact">Contact us</Link>.
      </p>
    </SitePage>
  );
}
