/**
 * The built-in pages' starting text, in Markdown. The seed copies them into the database, where the admin edits them;
 * these are also what "Restore original" puts back. `summary` is shown under the title and in search results.
 */

export interface DefaultPage {
  slug: string;
  title: string;
  summary: string;
  content: string;
}

export const DEFAULT_PAGES: DefaultPage[] = [
  {
    slug: 'privacy',
    title: 'Privacy Policy',
    summary: 'Short version: the tools are built so that your data stays with you. What we collect, why, and how to have it deleted, in plain English.',
    content: `## Data you enter into tools

Most tools (encoders, formatters, hash and password generators, converters and image tools) run entirely in your browser. What you type or upload into them is not sent to our servers.

Network tools (such as DNS Lookup, Website Status Checker, SSL Checker and Open Port Checker) run on our server, because a browser cannot perform those checks. The URL, hostname or IP address you enter is sent to our server to perform the check and is not stored. What's My IP shows the address your request came from.

Some tools use third-party services: Domain WHOIS queries public domain registries (via rdap.org), and Currency Converter fetches exchange rates from the Frankfurter API. Only the domain or currencies you choose are sent. Image OCR downloads its text-recognition engine from the jsDelivr CDN the first time you use it; your images are still processed only in your browser.

## Pastes

Text you share with Paste & Share Text is stored on our server until the expiry time you choose, and anyone with the link can read it. Please don't paste passwords or personal data. We keep a one-way hash of the creator's IP address to prevent abuse.

## Short links

When you create a link with the URL Shortener, we store the long address it points to, the date, and a one-way hash of your IP address (to prevent abuse). When someone opens a short link we count the click, but we do not store anything about the person who clicked. Links reported as harmful may be disabled.

## Calculators on other websites

Other websites can show our calculators on their pages using our embed code. An embedded calculator works exactly like it does here: what you type stays in your browser. We count the view in the same anonymous way as on our own pages. The embedded calculator tells the page it sits on only how tall it is, so the page can resize it - never anything you enter.

## Your account

You can use every tool without an account. If you sign up, we store your email address, a securely hashed password (never the password itself) and the date you joined. If you sign up or log in with Google or Facebook, we receive only your name, email address, profile picture and that service's ID for you; we never see your Google or Facebook password and we do not post anything on your behalf.

While you are logged in, a session cookie keeps you signed in, and we record the time, your IP address and browser so you can be signed out of old sessions. Ask through the [contact form](/contact) to delete your account and everything linked to it.

## Contact form

When you send us a message through the [contact form](/contact), we store your name, email address, the topic, the tool it is about (if you choose one) and your message, so that we can read it and reply. We also keep a one-way hash of your IP address to limit spam; it cannot be turned back into your address.

Messages are only seen by the site administrators, are never shared or sold, and are not used for marketing. We delete them once they are dealt with, or sooner on request: ask through the contact form and we will remove your messages.

## Storage in your browser

Some pages keep small conveniences in your own browser's storage, such as an unsent contact-form draft, the filters you last used on the guides page, your World Clock cities, game high scores, HTML Editor work or the currency you chose in the calculators. This stays on your device and is never sent to us. Some of it is cleared when you close the tab; the rest stays until you clear your browser data.

## Usage statistics

For tools that run on our server we keep aggregate daily counts (number of runs, successes and errors per tool) to find broken tools and decide what to build next. These counts are not linked to you.

We also count how often each tool page is opened (to show "Trending this week") and record "Was this helpful?" votes. For these we store only the tool, the time and a one-way hash of your IP address, used so that repeated visits within half an hour count once. Nothing you type into a tool is included.

## Cookies

See the [Cookies Policy](/cookies).

## Questions

[Contact us](/contact) with any privacy questions, or to ask what we hold about you.
`,
  },
  {
    slug: 'terms',
    title: 'Terms of Service',
    summary: 'The simple rules for using our free online tools: what you can use them for, our no-warranty notice, and how these terms may change.',
    content: `## Using the tools

The tools are free to use for personal and commercial purposes. Please do not use them to attack, scan or overload systems you do not own, or to break the law.

## No warranty

The tools are provided "as is". We work to keep results accurate, but you are responsible for checking any output before relying on it, especially for security-sensitive work.

## Changes

Tools may be added, changed or removed at any time, and these terms may be updated. Questions? [Contact us](/contact).
`,
  },
  {
    slug: 'cookies',
    title: 'Cookies Policy',
    summary: 'We do not use advertising or tracking cookies. Here are the only cookies we set (to keep you signed in) and what is stored in your browser.',
    content: `Visitors using the tools do not receive any cookies. The only cookies we set are strictly necessary ones for signing in:

- a session cookie when you log in to your account, which keeps you signed in for up to 7 days or until you log out;
- a short-lived cookie (10 minutes) while you log in with Google or Facebook, to check that the reply really belongs to your sign-in.

A few pages and tools store small preferences in your browser's own storage (for example an unsent contact-form draft, your World Clock cities or a game high score). That is not a cookie and is never sent to us; you can remove it at any time by clearing your browser data for this site.

If that changes, this page will be updated first. See also our [Privacy Policy](/privacy).
`,
  },
];

/**
 * Addresses a custom page can't use, because the site already has a page or feature there
 * (custom pages live at the top level: yoursite.com/refund-policy).
 */
export const RESERVED_SLUGS = [
  'about', 'admin', 'api', 'apple-icon', 'blog', 'categories', 'contact', 'dashboard', 'embed', 'favicon.ico', 'icon', 'icon.svg',
  'login', 'manifest.webmanifest', 'media', 'og', 'opengraph-image', 'p', 'pricing', 'robots.txt', 's', 'samples', 'sitemap',
  'sitemap.xml', 'tools', '_next',
];
