import type { Metadata } from 'next';
import Link from 'next/link';
import { SitePage } from '@/components/site/SitePage';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'How AllTools handles your data.',
};

export default function PrivacyPage() {
  return (
    <SitePage title="Privacy Policy" intro="Short version: the tools are built so that your data stays with you.">
      <h2>Data you enter into tools</h2>
      <p>
        Most tools (encoders, formatters, hash and password generators, converters and image tools) run entirely in
        your browser. What you type or upload into them is not sent to our servers.
      </p>
      <p>
        Network tools (such as DNS Lookup, Website Status Checker, SSL Checker and Open Port Checker) run on our
        server, because a browser cannot perform those checks. The URL, hostname or IP address you enter is sent to our
        server to perform the check and is not stored. What&apos;s My IP shows the address your request came from.
      </p>
      <p>
        Some tools use third-party services: Domain WHOIS queries public domain registries (via rdap.org), and Currency
        Converter fetches exchange rates from the Frankfurter API. Only the domain or currencies you choose are sent.
        Image OCR downloads its text-recognition engine from the jsDelivr CDN the first time you use it; your images
        are still processed only in your browser.
      </p>

      <h2>Pastes</h2>
      <p>
        Text you share with Paste &amp; Share Text is stored on our server until the expiry time you choose, and
        anyone with the link can read it. Please don&apos;t paste passwords or personal data. We keep a one-way hash of
        the creator&apos;s IP address to prevent abuse.
      </p>

      <h2>Short links</h2>
      <p>
        When you create a link with the URL Shortener, we store the long address it points to, the date, and a one-way
        hash of your IP address (to prevent abuse). When someone opens a short link we count the click, but we do not
        store anything about the person who clicked. Links reported as harmful may be disabled.
      </p>

      <h2>Calculators on other websites</h2>
      <p>
        Other websites can show our calculators on their pages using our embed code. An embedded calculator
        works exactly like it does here: what you type stays in your browser. We count the view in the same anonymous
        way as on our own pages. The embedded calculator tells the page it sits on only how tall it is, so the
        page can resize it - never anything you enter.
      </p>

      <h2>Your account</h2>
      <p>
        You can use every tool without an account. If you sign up, we store your email address, a securely hashed
        password (never the password itself) and the date you joined. If you sign up or log in with Google or
        Facebook, we receive only your name, email address, profile picture and that service&apos;s ID for you; we
        never see your Google or Facebook password and we do not post anything on your behalf.
      </p>
      <p>
        While you are logged in, a session cookie keeps you signed in, and we record the time, your IP address and
        browser so you can be signed out of old sessions. Ask through the <Link href="/contact">contact form</Link> to
        delete your account and everything linked to it.
      </p>

      <h2>Contact form</h2>
      <p>
        When you send us a message through the <Link href="/contact">contact form</Link>, we store your name, email
        address, the topic, the tool it is about (if you choose one) and your message, so that we can read it and reply.
        We also keep a one-way hash of your IP address to limit spam; it cannot be turned back into your address.
      </p>
      <p>
        Messages are only seen by the site administrators, are never shared or sold, and are not used for marketing.
        We delete them once they are dealt with, or sooner on request: ask through the contact form and we will remove
        your messages.
      </p>

      <h2>Storage in your browser</h2>
      <p>
        Some pages keep small conveniences in your own browser&apos;s storage, such as an unsent contact-form draft,
        the filters you last used on the guides page, your World Clock cities, game high scores, HTML Editor work or
        the currency you chose in the calculators.
        This stays on your device and is never sent to us. Some of it is cleared when you close the tab; the rest stays
        until you clear your browser data.
      </p>

      <h2>Usage statistics</h2>
      <p>
        For tools that run on our server we keep aggregate daily counts (number of runs, successes and errors per
        tool) to find broken tools and decide what to build next. These counts are not linked to you.
      </p>
      <p>
        We also count how often each tool page is opened (to show &ldquo;Trending this week&rdquo;) and record
        &ldquo;Was this helpful?&rdquo; votes. For these we store only the tool, the time and a one-way hash of your
        IP address, used so that repeated visits within half an hour count once. Nothing you type into a tool is
        included.
      </p>

      <h2>Cookies</h2>
      <p>
        See the <Link href="/cookies">Cookies Policy</Link>.
      </p>

      <h2>Questions</h2>
      <p>
        <Link href="/contact">Contact us</Link> with any privacy questions, or to ask what we hold about you.
      </p>

      <p className="text-sm text-muted-foreground">Last updated: 24 October 2026.</p>
    </SitePage>
  );
}
