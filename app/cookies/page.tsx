import type { Metadata } from 'next';
import Link from 'next/link';
import { SitePage } from '@/components/site/SitePage';

export const metadata: Metadata = {
  title: 'Cookies Policy',
  description: 'How AllTools uses cookies.',
};

export default function CookiesPage() {
  return (
    <SitePage title="Cookies Policy" intro="AllTools does not use advertising or tracking cookies.">
      <p>
        Visitors using the tools do not receive any cookies. The only cookie we set is a sign-in session cookie for
        site administrators, which is strictly necessary for the admin dashboard to work.
      </p>
      <p>
        A few pages and tools store small preferences in your browser&apos;s own storage (for example an unsent
        contact-form draft, your World Clock cities or a game high score). That is not a cookie and is never sent to
        us; you can remove it at any time by clearing your browser data for this site.
      </p>
      <p>
        If that changes, this page will be updated first. See also our <Link href="/privacy">Privacy Policy</Link>.
      </p>
    </SitePage>
  );
}
