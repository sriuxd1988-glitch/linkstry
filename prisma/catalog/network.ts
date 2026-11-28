import { CatalogCategory, checkbox, field, select } from './types';

// Network & DNS tools live in network-dns.ts

const server = { module: 'network' };

const userAgentOption = (fallback: string) =>
  select(
    'userAgent',
    'Visit as',
    [
      ['default', 'Linkstry checker (honest bot)'],
      ['chrome', 'Desktop browser (Chrome)'],
      ['iphone', 'Mobile browser (iPhone)'],
      ['googlebot', 'Googlebot (search crawler)'],
    ],
    fallback
  );

/**
 * URL & Domain Tools: 8 tools, each with a full guide (how it works,
 * requirements, tips, limitations, privacy), examples and FAQs.
 */
export const urlCatalog: CatalogCategory = {
  category: 'url-domains',
  tools: [
    // 1. Domain Generator
    {
      name: 'Domain Generator',
      slug: 'domain-generator',
      shortDesc: 'Generate domain name ideas from keywords and check which look available',
      longDesc:
        'Get brandable domain name ideas by combining your keywords with popular prefixes (get, try, my...), suffixes (hq, app, labs...) and the extensions you choose. Optionally check public DNS to see which names look unregistered.',
      type: 'TEXT',
      processorConfig: {
        module: 'web',
        compactInput: true,
        runLabel: 'Generate ideas',
        inputLabel: 'Keywords',
        placeholder: 'coffee shop',
        downloadExtension: 'txt',
        options: [
          field('tlds', 'Extensions', 'text', { default: 'com, io, app, net' }),
          select('style', 'Style', [
            ['all', 'All ideas'],
            ['exact', 'Exact keywords only'],
            ['prefix', 'With a prefix (getcoffee...)'],
            ['suffix', 'With a suffix (coffeehq...)'],
          ]),
          field('maxLength', 'Max name length (0 = any)', 'number', { min: 0, max: 63, default: 0 }),
          field('max', 'Maximum ideas', 'number', { min: 1, max: 500, default: 60 }),
          checkbox('hyphens', 'Include hyphenated names', true),
          checkbox('checkAvailability', 'Check availability (first 50, via public DNS)', false),
        ],
      },
      guide: {
        howItWorks: [
          'Your keywords are cleaned (lowercase letters and numbers only) and combined: all together, hyphenated, reversed, and each on its own.',
          'Popular brand prefixes (get, try, my, go, use...) and suffixes (hq, app, labs, hub, ly...) are added to build more ideas.',
          'Each name is paired with every extension you list, skipping names longer than your limit or the 63-character maximum.',
          'If you tick "Check availability", the first 50 names are looked up in public DNS. A name with no DNS records at all is shown as "likely available".',
        ],
        requirements: [
          'One or more keywords, separated by spaces or commas (e.g. "coffee shop").',
          'At least one extension, e.g. com, io, app or co.uk (without the dot is fine).',
          'Nothing to install - ideas are generated in your browser.',
        ],
        tips: [
          'Short names (under 12 characters) are easier to remember and type - set "Max name length".',
          'Hyphenated names are usually available but are harder to say out loud; untick them for cleaner ideas.',
          'With availability checking on, the result text lists only the likely-available names - ready to copy into a registrar search.',
          'Always confirm a name at a registrar before buying: DNS only gives a quick hint.',
        ],
        limitations: [
          'The availability check is a hint: a domain can be registered yet have no DNS records, and premium or reserved names may look free.',
          'Only Latin letters and digits are used; accented and non-Latin keywords are stripped.',
          'Trademark conflicts are not checked.',
        ],
        privacy:
          'Ideas are generated in your browser. Only if you tick "Check availability" are the first 50 names sent to Cloudflare\'s public DNS (cloudflare-dns.com) to look them up.',
        examples: [
          { label: 'coffee shop', input: { text: 'coffee shop' } },
          { label: 'Short names only', input: { text: 'fit', style: 'suffix', maxLength: 8, tlds: 'com, app' } },
          { label: 'Check availability', input: { text: 'pixel garden', tlds: 'com, io', checkAvailability: true, max: 20 } },
        ],
      },
      faqs: [
        { q: 'Does "likely available" mean I can register it?', a: 'Probably, but not certainly. The check asks public DNS whether the name exists. Unregistered names have no DNS, but a few registered names also have none, and registries reserve some names. Confirm at a registrar before you buy.' },
        { q: 'Which extension should I choose?', a: '.com is still the most trusted for businesses. .io and .app are popular with tech products, .co is a common .com alternative, and a country extension (.co.uk, .in, .de) helps local trust and SEO.' },
        { q: 'Why are some keywords ignored?', a: 'Domain names can only contain letters, digits and hyphens (accented letters need special encoding), so other characters are removed from your keywords.' },
        { q: 'Is there a length limit?', a: 'Each part of a domain name can be at most 63 characters. In practice, shorter is better - most memorable domains are under 15 characters.' },
      ],
    },

    // 2. Domain WHOIS
    {
      name: 'Domain WHOIS',
      slug: 'domain-whois',
      shortDesc: 'Look up who a domain is registered with, its age and when it expires',
      longDesc:
        'See a domain\'s registrar, registration and expiry dates, age, status locks, name servers, DNSSEC and abuse contact - using RDAP, the modern replacement for WHOIS.',
      type: 'NETWORK',
      mode: 'SERVER',
      processorConfig: { ...server, hideText: true, inputLabel: 'Domain name', placeholder: 'example.com', runLabel: 'Look up', downloadExtension: 'txt' },
      guide: {
        howItWorks: [
          'You enter a domain (a full URL or email-style address also works - we keep just the domain).',
          'Our server asks rdap.org, which forwards the question to the registry in charge of that extension (Verisign for .com, for example).',
          'If you entered a subdomain like mail.google.com, we step up to the registered domain google.com.',
          'The registry\'s answer is shown in plain English: dates with the domain\'s age, days until expiry, and what each status code means.',
          'If the registry does not support RDAP, we check DNS to tell you whether the domain at least exists.',
        ],
        requirements: [
          'A domain name such as example.com, example.co.uk or münchen.de (international names are converted automatically).',
          'Nothing to install - the lookup runs from our server.',
        ],
        tips: [
          '"client transfer prohibited" is a good sign: it locks the domain so it cannot be moved to another registrar without the owner.',
          'An expiry date within 30 days is highlighted - a forgotten renewal can take a website and email offline.',
          'Use the abuse contact to report spam, phishing or malware hosted on a domain.',
          'Buying a used domain? Its age and registration history can affect trust and SEO.',
        ],
        limitations: [
          'Owner names, emails and addresses are usually hidden for privacy (GDPR), so the registrant often shows as hidden.',
          'Some country-code registries do not offer RDAP; for those we can only confirm the domain exists.',
          'IP addresses have no domain registration - use IP Address Info for IP ownership.',
        ],
        privacy: 'The domain you enter is sent to our server and to the RDAP registry service. Nothing is stored.',
        examples: [
          { label: 'google.com', input: { target: 'google.com' } },
          { label: 'Subdomain: mail.google.com', input: { target: 'https://mail.google.com/mail' } },
          { label: 'wikipedia.org', input: { target: 'wikipedia.org' } },
          { label: 'Unregistered name', input: { target: 'this-name-is-free-a8f3k2.com' } },
        ],
      },
      faqs: [
        { q: 'What is the difference between WHOIS and RDAP?', a: 'Both show domain registration data. WHOIS is the old text-based protocol; RDAP is its modern replacement with structured data, HTTPS and standard status codes. Registries for all generic extensions (.com, .org, .app...) are required to support RDAP.' },
        { q: 'Why is the owner hidden?', a: 'Since GDPR (2018), registries and registrars redact personal details by default. You can usually contact the owner through the registrar\'s contact form or the abuse contact.' },
        { q: 'What happens when a domain expires?', a: 'There is typically a grace period (about 30-45 days) when the owner can still renew, then a "redemption period" (about 30 days) with a fee, then "pending delete" (5 days) before it becomes available to anyone.' },
        { q: 'Can I find out who owns a domain?', a: 'Only if the owner chose to make it public. Otherwise the registrar, creation date and name servers often give useful clues, and the registrar can forward messages.' },
      ],
    },

    // 3. URL Parser
    {
      name: 'URL Parser',
      slug: 'url-parser',
      shortDesc: 'Break a URL into its parts, decode it and remove tracking parameters',
      longDesc:
        'Split a URL into protocol, host, port, path, query parameters and fragment, with percent-encoding decoded. Spots tracking parameters (utm_, fbclid, gclid...), gives you a clean link, and warns about look-alike domains and embedded passwords.',
      type: 'TEXT',
      processorConfig: {
        module: 'web',
        hideText: true,
        compactInput: true,
        runLabel: 'Parse',
        placeholder: 'https://user@example.com:8080/path/page?q=search&lang=en#section',
      },
      guide: {
        howItWorks: [
          'Your URL is read with the same standard URL parser that browsers use (the WHATWG URL standard).',
          'If you leave out the scheme, https:// is assumed. Percent-encoded text such as %20 is decoded so you can read it.',
          'Each query parameter is listed separately; tracking parameters are marked and removed in a "Clean URL".',
          'International domains are shown both in Punycode (xn--...) and readable form, and labels that mix alphabets (e.g. Latin and Cyrillic) are flagged as possible phishing.',
        ],
        requirements: ['A single URL, e.g. https://example.com/page?id=1. A bare domain or path like example.com/page also works.', 'Nothing to install - parsing happens in your browser.'],
        tips: [
          'Copy the "Clean URL" to share links without utm_source, fbclid and other click trackers.',
          'Repeated parameters (a=1&a=2) are flagged because servers treat them differently - some keep the first, some the last, some both.',
          'The default port is shown when none is given: 443 for https and 80 for http.',
        ],
        limitations: [
          'The parser does not visit the URL, so it cannot tell whether the page exists - use the HTTP Status Code Checker for that.',
          'Splitting a domain into subdomain and registered domain needs the public suffix list (e.g. co.uk), so only the top-level domain is shown.',
        ],
        privacy: 'Your URL never leaves your browser.',
        examples: [
          { label: 'Link with tracking', input: { text: 'https://shop.example.com/products/shoes.html?color=red&size=42&utm_source=newsletter&utm_medium=email&fbclid=IwAR2xyz#reviews' } },
          { label: 'International domain', input: { text: 'https://xn--mnchen-3ya.de/stadtplan?zoom=12' } },
          { label: 'Look-alike domain', input: { text: 'https://аpple.com/login' } },
          { label: 'No scheme, repeated parameter', input: { text: 'example.com:8080/search?tag=a&tag=b' } },
        ],
      },
      faqs: [
        { q: 'What are the parts of a URL?', a: 'scheme://user@host:port/path?query#fragment. The scheme (https) is the protocol, the host is the website, the path picks the page, the query passes parameters, and the fragment (#...) jumps to a spot on the page and is never sent to the server.' },
        { q: 'What are UTM and fbclid parameters?', a: 'They tell analytics tools where a click came from (a newsletter, an ad, Facebook). They do not change the page itself, so removing them is safe and makes links shorter and more private.' },
        { q: 'What is %20 in a URL?', a: 'Percent-encoding. Characters that are not allowed in URLs are written as % plus their hex code - %20 is a space, %2F is a slash. The parser decodes them for you.' },
        { q: 'Why is a domain shown as xn--...?', a: 'Domains with non-English letters (e.g. münchen.de) are stored in Punycode (xn--mnchen-3ya.de) because DNS only supports basic ASCII. Browsers convert between the two automatically.' },
      ],
    },

    // 4. SSL Checker
    {
      name: 'SSL Checker',
      slug: 'ssl-checker',
      shortDesc: 'Check a website\'s SSL/TLS certificate, chain and expiry date',
      longDesc:
        'Check whether a site\'s SSL certificate is valid and trusted, matches the hostname, who issued it, which domains it covers, the full chain, key strength, TLS version and how many days until it expires.',
      type: 'NETWORK',
      mode: 'SERVER',
      featured: true,
      processorConfig: {
        ...server,
        hideText: true,
        inputLabel: 'Domain',
        placeholder: 'example.com',
        runLabel: 'Check certificate',
        options: [
          select('port', 'Port', [
            ['443', '443 - HTTPS (websites)'],
            ['8443', '8443 - alternative HTTPS'],
            ['993', '993 - IMAPS (mail)'],
            ['995', '995 - POP3S (mail)'],
            ['465', '465 - SMTPS (mail)'],
            ['636', '636 - LDAPS'],
          ]),
        ],
      },
      guide: {
        howItWorks: [
          'Our server opens a TLS connection to the domain (port 443 unless you pick another, or include one like example.com:8443).',
          'The server sends its certificate plus the intermediate certificates that link it to a trusted root authority.',
          'We check the chain against trusted root certificates, confirm the certificate covers the hostname you entered, and read its dates, key and fingerprint.',
          'Problems (expired, wrong name, missing intermediate, self-signed) are explained in plain English, and expiry within 30 days is flagged.',
        ],
        requirements: ['A domain or URL whose server uses TLS, e.g. example.com or https://example.com.', 'The server must be reachable from the internet.'],
        tips: [
          'Most certificates now last 90 days or less (Let\'s Encrypt, and soon all public CAs), so automate renewal and check after each one.',
          '"An intermediate certificate is missing" often works in desktop browsers but fails on phones and in apps - install the full chain on your server.',
          'Check mail servers with port 993 (IMAP) or 465 (SMTP).',
          'TLS 1.3 is the modern standard; TLS 1.0 and 1.1 are outdated and blocked by browsers.',
        ],
        limitations: [
          'Revocation (OCSP/CRL) is not checked; the OCSP address is shown if the certificate has one.',
          'Servers that need STARTTLS (port 587 or 25 for mail) are not supported - use the SMTP Test tool.',
          'Only the certificate offered for this exact hostname is checked.',
        ],
        privacy: 'The domain you enter is sent to our server, which connects to it. Nothing is stored.',
        examples: [
          { label: 'google.com', input: { target: 'google.com' } },
          { label: 'Expired certificate', input: { target: 'expired.badssl.com' } },
          { label: 'Wrong hostname', input: { target: 'wrong.host.badssl.com' } },
          { label: 'Self-signed', input: { target: 'self-signed.badssl.com' } },
          { label: 'Gmail IMAP (port 993)', input: { target: 'imap.gmail.com', port: '993' } },
        ],
      },
      faqs: [
        { q: 'What does an SSL certificate do?', a: 'It proves a website is really the domain it claims to be and lets the browser set up an encrypted connection (the padlock / https). It is issued by a certificate authority (CA) that browsers trust.' },
        { q: 'SSL or TLS - what is the difference?', a: 'TLS is the modern version of SSL. All SSL versions are obsolete; "SSL certificate" is simply the familiar name. Today\'s sites use TLS 1.2 or 1.3.' },
        { q: 'What is a certificate chain?', a: 'Your certificate is signed by an intermediate CA, which is signed by a root CA built into browsers. The server must send its own certificate plus the intermediates so clients can link it to a trusted root.' },
        { q: 'Why does my site work in Chrome but this tool says the chain is incomplete?', a: 'Desktop browsers can sometimes fetch or remember missing intermediates, but many phones, apps and APIs cannot. Configure your server to send the full chain (often called "fullchain.pem").' },
      ],
    },

    // 5. HTTP Headers Parser
    {
      name: 'HTTP Headers Parser',
      slug: 'http-headers-parser',
      shortDesc: 'Parse raw HTTP headers, explain each one and audit security headers',
      longDesc:
        'Paste raw HTTP request or response headers (from browser dev tools or curl -I) to see them as a table with a plain-English explanation of each, as JSON, and with a security audit: missing security headers, weak values, cookie flags and server version leaks.',
      type: 'TEXT',
      processorConfig: {
        module: 'web',
        runLabel: 'Parse',
        downloadExtension: 'json',
        placeholder: 'HTTP/1.1 200 OK\nContent-Type: text/html; charset=utf-8\nCache-Control: max-age=600',
        options: [select('view', 'Show', [['headers', 'All headers explained'], ['security', 'Security audit']])],
      },
      guide: {
        howItWorks: [
          'Each "Name: value" line is read as a header; a status line (HTTP/1.1 200 OK) or request line (GET / HTTP/1.1) is recognised too.',
          'Folded lines are joined, HTTP/2 pseudo-headers (:status) are supported, and repeated headers such as Set-Cookie are kept as a list in the JSON.',
          'If you paste several responses (curl -IL follows redirects), the last - the final response - is used.',
          'The security audit checks seven key headers (HSTS, CSP, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy, COOP), cookie flags and version leaks.',
        ],
        requirements: [
          'Raw headers copied from your browser (Dev Tools → Network → a request → Headers → "Raw") or from curl -I https://example.com.',
          'Nothing to install - parsing happens in your browser.',
        ],
        tips: [
          'Switch "Show" to Security audit for a checklist, plus copy-ready header lines for everything missing or weak.',
          'Cookies with login sessions should have Secure, HttpOnly and SameSite set.',
          'Server: nginx/1.18.0 or X-Powered-By: PHP/8.1 reveal versions to attackers - hide them.',
          'Use the Website Status Checker or curl -I to fetch a live site\'s headers, then paste them here.',
        ],
        limitations: [
          'Headers are only parsed, not fetched - paste them from your browser or curl.',
          'The audit checks that headers exist with sensible values; it does not prove a Content-Security-Policy actually protects the site.',
        ],
        privacy: 'Your headers never leave your browser. Request headers can contain cookies and tokens, so this matters.',
        examples: [
          {
            label: 'Well-secured response',
            input: {
              text: 'HTTP/2 200\ncontent-type: text/html; charset=utf-8\nstrict-transport-security: max-age=63072000; includeSubDomains; preload\ncontent-security-policy: default-src \'self\'; frame-ancestors \'none\'\nx-content-type-options: nosniff\nreferrer-policy: strict-origin-when-cross-origin\npermissions-policy: camera=(), microphone=()\ncache-control: public, max-age=3600',
            },
          },
          {
            label: 'Security audit (weak site)',
            input: {
              view: 'security',
              text: 'HTTP/1.1 200 OK\nServer: Apache/2.4.41 (Ubuntu)\nX-Powered-By: PHP/7.4.3\nContent-Type: text/html\nSet-Cookie: PHPSESSID=abc123; path=/\nSet-Cookie: theme=dark; Secure; HttpOnly; SameSite=Lax',
            },
          },
          { label: 'Request headers', input: { text: 'GET /api/users HTTP/1.1\nHost: example.com\nUser-Agent: Mozilla/5.0\nAccept: application/json\nAuthorization: Bearer <token>' } },
          { label: 'curl -IL with a redirect', input: { text: 'HTTP/1.1 301 Moved Permanently\nLocation: https://example.com/\n\nHTTP/2 200\ncontent-type: text/html\nx-frame-options: SAMEORIGIN' } },
        ],
      },
      faqs: [
        { q: 'Where do I find the raw headers?', a: 'In Chrome, Edge or Firefox open Dev Tools (F12) → Network, reload, click the first request and look under Headers (tick "Raw"). On the command line, run curl -I https://example.com.' },
        { q: 'Which security headers matter most?', a: 'Strict-Transport-Security (forces HTTPS), Content-Security-Policy (limits scripts, the main defence against XSS), X-Content-Type-Options: nosniff and frame protection (X-Frame-Options or CSP frame-ancestors).' },
        { q: 'Is X-XSS-Protection still needed?', a: 'No. Modern browsers removed the XSS filter it controlled. Use a Content-Security-Policy instead.' },
        { q: 'What do the cookie flags mean?', a: 'Secure sends the cookie only over HTTPS, HttpOnly hides it from JavaScript (blocks theft through XSS), and SameSite limits sending it on cross-site requests (protects against CSRF).' },
      ],
    },

    // 6. URL Unshortener
    {
      name: 'URL Unshortener',
      slug: 'url-unshortener',
      shortDesc: 'See where a short link really goes before you click',
      longDesc:
        'Expand short links (bit.ly, t.co, tinyurl and others) safely to see the final destination, its page title and every redirect along the way - with warnings for dead links, unencrypted pages and look-alike domains.',
      type: 'NETWORK',
      mode: 'SERVER',
      processorConfig: {
        ...server,
        hideText: true,
        inputLabel: 'Short URL',
        placeholder: 'https://bit.ly/...',
        runLabel: 'Expand',
        options: [userAgentOption('chrome')],
      },
      guide: {
        howItWorks: [
          'Our server requests the short link without following it automatically, and reads the redirect (Location header) it answers with.',
          'It repeats this for each hop - checking every destination is a public address - until it reaches a real page. HTML "meta refresh" redirects are followed too.',
          'From the final page we read its title and show the final website, a clean link without tracking parameters and any warnings.',
          'Your browser never visits the link, so nothing on the destination page can run on your device.',
        ],
        requirements: ['A short or redirecting link, e.g. https://bit.ly/abc123 (https:// is optional).'],
        tips: [
          'Check links from emails, SMS and social media before clicking - phishing often hides behind shorteners.',
          'Some shorteners show an interstitial page to bots; "Visit as" a desktop browser (the default) usually gets the real redirect.',
          'A warning about mixed alphabets means the domain may imitate a well-known brand with look-alike letters.',
        ],
        limitations: [
          'Redirects done with JavaScript cannot be followed.',
          'Links that need login or that the service blocked may stop at an error or interstitial page.',
          'Some shorteners count our visit as a click.',
          'We do not scan the destination for malware - an unfamiliar destination still deserves caution.',
        ],
        privacy: 'The link is sent to our server, which visits each hop. Nothing is stored. The link owner may see a visit from our server, not from you.',
        examples: [
          { label: 'aka.ms (Microsoft)', input: { target: 'https://aka.ms/vscode' } },
          { label: 'Short link chain', input: { target: 'https://httpbin.org/redirect/3' } },
          { label: 'http → https', input: { target: 'http://github.com' } },
        ],
      },
      faqs: [
        { q: 'Is it safe to expand a short link here?', a: 'Yes - our server follows the redirects, so nothing from the destination loads in your browser. You only see the final address and its title, then decide whether to visit.' },
        { q: 'Why does the final URL have so many parameters?', a: 'Marketing links add tracking parameters (utm_source, fbclid...). The "Clean link" removes them while keeping the same page.' },
        { q: 'Why did it stop on the shortener\'s own page?', a: 'Some services show a preview or warning page instead of redirecting, or block automated visits. Try a different "Visit as" setting.' },
        { q: 'Which shorteners are supported?', a: 'Any service that redirects with a standard HTTP redirect or meta refresh - bit.ly, t.co, tinyurl.com, ow.ly, rebrand.ly, aka.ms, youtu.be, amzn.to and many more.' },
      ],
    },

    // 7. Redirect Checker
    {
      name: 'Redirect Checker',
      slug: 'redirect-checker',
      shortDesc: 'Trace every redirect of a URL and check it for SEO problems',
      longDesc:
        'Follow a URL\'s redirect chain hop by hop: status codes (301, 302, 307, 308), destinations, timing and meta refresh redirects. Get SEO advice on chains, temporary redirects, http→https and broken final pages, and test as Googlebot or a mobile browser.',
      type: 'NETWORK',
      mode: 'SERVER',
      processorConfig: {
        ...server,
        hideText: true,
        inputLabel: 'URL',
        placeholder: 'http://example.com',
        runLabel: 'Trace redirects',
        options: [userAgentOption('default'), checkbox('followMeta', 'Follow meta refresh redirects', true)],
      },
      guide: {
        howItWorks: [
          'Our server requests the URL and records the status code, the Location it redirects to and the time taken.',
          'It follows each redirect one hop at a time (up to 10), re-checking that every destination is a public address, and stops at the first non-redirect answer.',
          'If enabled, HTML meta refresh redirects are followed as well. A URL that redirects back to itself is reported as a loop.',
          'Findings summarise the chain: number of hops, temporary vs permanent redirects, http→https and the final status.',
        ],
        requirements: ['A URL that should redirect, e.g. http://example.com or an old page address. https:// is assumed if you leave the scheme out.'],
        tips: [
          'Use 301 or 308 for permanent moves so search engines pass the old page\'s ranking to the new one; 302/307 are for temporary moves.',
          'Each extra hop costs time, especially on mobile - update links and sitemaps to point straight to the final URL.',
          'Check http://, https://, www and non-www versions of your homepage: all four should reach the same final URL in one hop.',
          '"Visit as Googlebot" or a mobile browser to catch sites that redirect differently by device or crawler.',
        ],
        limitations: ['JavaScript redirects are not followed.', 'Redirects that depend on cookies, login or your location may differ from what you see in your browser.'],
        privacy: 'The URL is sent to our server, which visits each hop. Nothing is stored.',
        examples: [
          { label: 'http://github.com', input: { target: 'http://github.com' } },
          { label: 'Non-www → www (google.com)', input: { target: 'http://google.com' } },
          { label: '3-hop chain', input: { target: 'https://httpbin.org/redirect/3' } },
          { label: 'As Googlebot', input: { target: 'http://wikipedia.org', userAgent: 'googlebot' } },
        ],
      },
      faqs: [
        { q: '301 vs 302 - which should I use?', a: '301 (or 308) means "moved permanently": browsers cache it and search engines move rankings to the new URL. 302 (or 307) means "temporarily elsewhere": the old URL keeps its ranking. Use 301 for site moves, https upgrades and changed page addresses.' },
        { q: 'What is the difference between 301 and 308?', a: 'Both are permanent. 308 guarantees the request method is kept (a POST stays a POST); 301 lets browsers change POST to GET. For normal pages they behave the same.' },
        { q: 'How many redirects are too many?', a: 'One is ideal. Google follows up to about 10, but every hop adds latency and some ranking signal may be lost. Fix chains of two or more by redirecting straight to the final URL.' },
        { q: 'What is a meta refresh redirect?', a: 'A redirect written in the page\'s HTML (<meta http-equiv="refresh">) rather than sent by the server. It is slower and less reliable for SEO than a 301.' },
      ],
    },

    // 8. HTTP Status Code Checker
    {
      name: 'HTTP Status Code Checker',
      slug: 'http-status-code-checker',
      shortDesc: 'Check the HTTP status codes of up to 20 URLs at once',
      longDesc:
        'Check the HTTP status code of up to 20 URLs in one go to find broken links (404), server errors (500) and redirects - with a plain-English meaning for each code, optional redirect following and a summary by status class.',
      type: 'TEXT',
      mode: 'SERVER',
      processorConfig: {
        ...server,
        hideText: true,
        runLabel: 'Check',
        inputLabel: 'URLs (one per line)',
        placeholder: 'https://example.com\nhttps://example.com/missing-page',
        downloadExtension: 'tsv',
        options: [checkbox('followRedirects', 'Follow redirects to the final page', false), userAgentOption('default')],
      },
      guide: {
        howItWorks: [
          'Paste URLs one per line (spaces or commas also work); duplicates and lines starting with # are skipped.',
          'Our server requests each URL - five at a time, so sites are not flooded - and reads only the first kilobyte of each response.',
          'Each status code is shown with its meaning. With "Follow redirects" on, you see the final status and the path taken (e.g. 301 → 200).',
          'A summary counts OK (2xx), redirects (3xx), client errors (4xx), server errors (5xx) and URLs that could not be reached.',
        ],
        requirements: ['Up to 20 public http:// or https:// URLs (https:// is assumed when the scheme is missing).'],
        tips: [
          'Audit important pages after a site migration: every old URL should give 301 → 200.',
          'Download the results (tab-separated) to open them in a spreadsheet.',
          'A 403 can mean the site blocks automated checks - try "Visit as" a desktop browser.',
          'Error rows explain connection problems (domain not found, timeout, refused).',
        ],
        limitations: [
          'At most 20 URLs per check.',
          'Results show what our server sees; geo-blocked or login-only pages may answer differently for you.',
          'Local and private addresses (localhost, 192.168.x.x) cannot be checked.',
        ],
        privacy: 'The URLs are sent to our server, which requests each one. Nothing is stored.',
        examples: [
          { label: 'Mixed results', input: { text: 'https://example.com\nhttps://httpbin.org/status/404\nhttps://httpbin.org/status/500\nhttp://github.com' } },
          { label: 'Follow redirects', input: { text: 'http://github.com\nhttp://google.com\nhttps://httpbin.org/redirect/2', followRedirects: true } },
        ],
      },
      faqs: [
        { q: 'What do the status code groups mean?', a: '2xx = success, 3xx = redirect to another URL, 4xx = a problem with the request (404 not found, 403 forbidden, 410 gone), 5xx = a problem on the server (500 error, 502 bad gateway, 503 unavailable).' },
        { q: 'What is the difference between 404 and 410?', a: '404 means "not found" (it might come back); 410 means "gone for good". Search engines drop 410 pages from their index a little faster.' },
        { q: 'Why does a page work in my browser but show 403 here?', a: 'Some sites block requests that do not look like a normal browser, or block data-centre IP addresses. Try "Visit as" Desktop browser.' },
        { q: 'Can I check more than 20 URLs?', a: 'Split your list into batches of 20. The limit keeps checks fast and stops the tool being used to flood websites.' },
      ],
    },
  ],
};

export const developerServerTools: CatalogCategory['tools'] = [
  // SMTP Test
  {
    name: 'Online SMTP Test',
    slug: 'smtp-test',
    shortDesc: 'Test a mail server: greeting, encryption, certificate and login methods',
    longDesc:
      'Connect to an SMTP mail server (or the one that receives mail for a domain), read its greeting and capabilities, upgrade with STARTTLS to check the TLS certificate, and see which login methods it offers - without sending any email.',
    type: 'NETWORK',
    mode: 'SERVER',
    processorConfig: {
      ...server,
      inputLabel: 'Mail server, domain or email address',
      placeholder: 'smtp.gmail.com',
      runLabel: 'Test',
      options: [
        select('port', 'Port', [['587', '587 (submission, STARTTLS)'], ['465', '465 (SMTPS, TLS)'], ['25', '25 (server-to-server)'], ['2525', '2525 (alternative)']]),
        checkbox('useMx', 'Find the domain\'s incoming mail server (MX)', false),
        checkbox('starttls', 'Upgrade with STARTTLS and check the certificate', true),
      ],
    },
    guide: {
      howItWorks: [
        'Our server connects to the mail server on the chosen port and reads its 220 greeting.',
        'It sends EHLO to list the server\'s capabilities - maximum message size, encryption, login methods and more - each explained in plain English.',
        'If STARTTLS is offered, the connection is upgraded to encryption, the certificate is checked, and EHLO is sent again (many servers only show login methods once encrypted).',
        'It then says QUIT. No email is sent and no password is used. Enter an email address or tick MX to test the server that receives mail for a domain.',
      ],
      requirements: [
        'A mail server hostname (smtp.example.com), a domain with MX records, or an email address.',
        'The right port: 587 or 465 for sending from apps; 25 for servers receiving mail.',
      ],
      tips: [
        'Setting up an app or printer to send email? Test smtp.yourprovider.com on 587 - you should see STARTTLS and AUTH.',
        'Use the MX option on port 25 to check that a domain\'s incoming mail server is reachable and uses a valid certificate.',
        '"Connection refused" or a timeout usually means a firewall or the wrong port.',
      ],
      limitations: [
        'Login credentials are not tested, and no message is sent.',
        'Some providers block connections from cloud servers on port 25, so a failure there may be our network, not yours.',
      ],
      privacy: 'The hostname is sent to our server, which connects to the mail server. Nothing is stored.',
      examples: [
        { label: 'Gmail (587)', input: { target: 'smtp.gmail.com', port: '587' } },
        { label: 'Outlook (587)', input: { target: 'smtp.office365.com', port: '587' } },
        { label: 'Gmail SMTPS (465)', input: { target: 'smtp.gmail.com', port: '465' } },
        { label: 'Incoming mail for gmail.com', input: { target: 'someone@gmail.com', port: '25' } },
      ],
    },
    faqs: [
      { q: 'Which SMTP port should I use?', a: '587 with STARTTLS is the standard for apps and email clients sending mail. 465 uses TLS from the start and is also widely supported. Port 25 is for servers passing mail to each other and is often blocked for home and cloud connections.' },
      { q: 'What is STARTTLS?', a: 'A command that upgrades a plain connection to an encrypted one. The server offers it in its EHLO reply; once both sides agree, everything (including passwords) is encrypted.' },
      { q: 'Does this send an email?', a: 'No. The test only reads the greeting and capabilities, optionally starts encryption, and disconnects with QUIT.' },
      { q: 'Why are no login methods shown?', a: 'Many servers only advertise AUTH after STARTTLS, to stop passwords being sent unencrypted. Keep the STARTTLS option on to see them. Servers that only receive mail (MX on port 25) usually offer no login at all.' },
    ],
  },
  // GZIP Compression Test
  {
    name: 'GZIP Compression Test',
    slug: 'gzip-compression-test',
    shortDesc: 'Check if a website uses GZIP, Brotli or Zstandard compression',
    longDesc:
      'Check whether a page is served compressed, which encodings the server supports (Brotli, GZIP, Zstandard, Deflate), how big each version is, and how much bandwidth compression saves.',
    type: 'NETWORK',
    mode: 'SERVER',
    processorConfig: { ...server, hideText: true, inputLabel: 'URL', placeholder: 'https://example.com', runLabel: 'Test compression' },
    guide: {
      howItWorks: [
        'Our server follows any redirects to the real page first.',
        'It requests the page the way a browser does, then once for each encoding (Brotli, GZIP, Zstandard, Deflate) and once uncompressed.',
        'Comparing sizes shows which encodings the server supports and how much each one saves.',
        'It also checks the Vary: Accept-Encoding header, which caches need to serve the right version.',
      ],
      requirements: ['A public page or file URL (http:// or https://).'],
      tips: [
        'Text files (HTML, CSS, JavaScript, JSON, SVG) should always be compressed - savings of 60-80% are normal.',
        'Brotli usually beats GZIP by 15-25% for text; enable both so every browser gets the best option.',
        'Images, videos and fonts like WOFF2 are already compressed - compressing them again does not help.',
      ],
      limitations: ['Files larger than 5 MB are only partly downloaded, so their sizes are shown as minimums (+).', 'Results reflect what our server receives; a CDN may behave differently in other regions.'],
      privacy: 'The URL is sent to our server, which downloads the page. Nothing is stored.',
      examples: [
        { label: 'github.com', input: { target: 'https://github.com' } },
        { label: 'wikipedia.org', input: { target: 'https://www.wikipedia.org' } },
        { label: 'example.com', input: { target: 'example.com' } },
      ],
    },
    faqs: [
      { q: 'What is GZIP compression?', a: 'A way for web servers to shrink text files before sending them. The browser unpacks them automatically, so pages load faster and use less data.' },
      { q: 'Brotli or GZIP?', a: 'Brotli (br) compresses text noticeably better and is supported by all modern browsers. Keep GZIP enabled as a fallback for older clients.' },
      { q: 'How do I enable compression?', a: 'On Apache enable mod_deflate (and mod_brotli); on nginx set gzip on (and add the brotli module); most CDNs such as Cloudflare compress automatically.' },
      { q: 'What does Vary: Accept-Encoding do?', a: 'It tells caches and CDNs that the response differs depending on the browser\'s supported compression, so they never serve a compressed file to a client that cannot read it.' },
    ],
  },
  // Source Code Downloader
  {
    name: 'Source Code Downloader',
    slug: 'source-code-downloader',
    shortDesc: 'View and download the HTML, CSS or JavaScript source of a web page',
    longDesc:
      'Fetch the raw source code of any public web page or file (up to 2 MB), optionally beautified, with a summary of its title, scripts, stylesheets, images and links - ready to read, copy or download.',
    type: 'NETWORK',
    mode: 'SERVER',
    processorConfig: {
      ...server,
      inputLabel: 'Page URL',
      placeholder: 'https://example.com',
      runLabel: 'Get source',
      downloadExtension: 'html',
      options: [checkbox('beautify', 'Beautify (indent the code)', false)],
    },
    guide: {
      howItWorks: [
        'Our server requests the URL, following redirects, exactly as a browser would request the raw file.',
        'The response is decoded using the page\'s character set and, if you like, re-indented with js-beautify.',
        'For HTML pages the tool counts scripts, stylesheets, images and links and shows the page title.',
        'Download saves the file with a name based on the URL and the right extension (.html, .css, .js...).',
      ],
      requirements: ['A public http:// or https:// URL of a web page, stylesheet, script, JSON or XML file.'],
      tips: [
        'Turn on Beautify for minified files - they become readable with proper indentation.',
        'Feed the source into the Email or URL Extractor, or the HTML Tags Stripper.',
        'Respect copyright: viewing source is fine, copying a site\'s design or content is not.',
      ],
      limitations: [
        'This is the raw source the server sends. Content built later by JavaScript (single-page apps) is not included.',
        'Pages behind a login, and files over 2 MB, are not fully available.',
      ],
      privacy: 'The URL is sent to our server, which downloads the page. Nothing is stored.',
      examples: [
        { label: 'example.com', input: { target: 'https://example.com' } },
        { label: 'Beautified stylesheet', input: { target: 'https://www.w3.org/StyleSheets/TR/2021/base.css', beautify: true } },
        { label: 'robots.txt', input: { target: 'https://www.google.com/robots.txt' } },
      ],
    },
    faqs: [
      { q: 'Why is the source different from what I see in my browser\'s inspector?', a: 'The inspector shows the live page after JavaScript has run. This tool shows the original file sent by the server, like "View page source".' },
      { q: 'Can I download a whole website?', a: 'No - one file at a time. Use the link counts and the URL Extractor to find related files.' },
      { q: 'Why is the file truncated?', a: 'Downloads are limited to 2 MB to keep the tool fast and fair. Very large pages are cut off with a note.' },
      { q: 'Can I get the source of a page that needs a login?', a: 'No. Our server visits as an anonymous visitor, so it sees the login page instead.' },
    ],
  },
  // Paste & Share Text
  {
    name: 'Paste & Share Text',
    slug: 'paste-share-text',
    shortDesc: 'Share text or code with a private link that expires',
    longDesc:
      'Paste text or code and get a private share link that expires automatically after 1 hour to 30 days - or is deleted after the first view. Warns you before sharing anything that looks like a password or key.',
    type: 'TEXT',
    processorConfig: { widget: 'paste' },
    guide: {
      howItWorks: [
        'Your text is stored on our server under a random 10-character ID, which becomes the share link.',
        'It is deleted automatically when it expires, or - with "Delete after the first view" - as soon as someone opens it.',
        'Burn-after-reading pastes are only revealed when the reader clicks a button, so link previews in chat apps cannot use up the single view.',
        'Pastes are hidden from search engines and not listed anywhere; only people with the link can read them.',
      ],
      requirements: ['Up to 512 KB of text or code.'],
      tips: [
        'Use a short expiry and "Delete after the first view" for anything sensitive.',
        'Do not share passwords or API keys in pastes - the tool warns you if it spots something that looks like one.',
        'Ctrl/⌘ + Enter creates the link from the text box.',
      ],
      limitations: [
        'Pastes are not encrypted end-to-end: they are stored on our server until they expire.',
        'You can create up to 10 pastes every 10 minutes.',
        'Pastes cannot be edited after they are created - create a new one instead.',
      ],
      privacy: 'The text is stored on our server until it expires or is read (with burn after reading). We keep a hashed form of your IP address only to prevent abuse.',
    },
    faqs: [
      { q: 'Who can see my paste?', a: 'Anyone who has the link. Links use random IDs, are not listed anywhere and are hidden from search engines.' },
      { q: 'What does "Delete after the first view" do?', a: 'The paste is deleted from our server the moment someone opens it. The reader sees a warning and must click to reveal it, so chat link previews do not trigger it by accident.' },
      { q: 'Can I delete a paste early?', a: 'Choose the shortest expiry that works for you, or use burn after reading. There is no manual delete button because pastes are not tied to an account.' },
      { q: 'Is it safe for passwords?', a: 'Not recommended - use a password manager\'s secure sharing instead. If you must, use burn after reading and a 1-hour expiry.' },
    ],
  },
];

export const currencyTool: CatalogCategory['tools'][number] = {
  name: 'Currency Converter',
  slug: 'currency-converter',
  shortDesc: 'Convert between world currencies',
  longDesc: 'Convert between 30+ currencies using daily European Central Bank reference rates.',
  type: 'FUN',
  mode: 'SERVER',
  featured: true,
  processorConfig: {
    ...server,
    noTextInput: true,
    hideText: true,
    runLabel: 'Convert',
    options: [
      field('amount', 'Amount', 'number', { min: 0, default: 100 }),
      select('from', 'From', CURRENCY_OPTIONS(), 'USD'),
      select('to', 'To', CURRENCY_OPTIONS(), 'EUR'),
    ],
  },
  guide: {
    howItWorks: [
      'Our server fetches the daily euro reference rates published by the European Central Bank (via the free Frankfurter API) and caches them for an hour.',
      'Your amount is converted at the mid-market rate - the midpoint between buying and selling prices - and also shown in other popular currencies.',
      'An estimate with a typical 3% bank or card fee shows roughly what you would actually receive.',
    ],
    requirements: ['An amount and two of the 30+ supported currencies.'],
    tips: [
      'Compare the "typical bank fee" figure with your bank\'s offer to spot expensive exchange rates.',
      'When paying by card abroad, choose to pay in the local currency - "dynamic currency conversion" at the till is usually worse.',
      'ECB rates are published around 16:00 CET on working days; weekends use Friday\'s rate.',
    ],
    limitations: [
      'Rates are daily reference rates, not live trading prices - fine for planning, not for trading.',
      'Cryptocurrencies and some currencies (for example many in Africa and South America) are not covered by the ECB.',
    ],
    privacy: 'Only the currencies you choose are used on our server to look up rates. Nothing is stored.',
    examples: [
      { label: '100 USD → EUR', input: { amount: 100, from: 'USD', to: 'EUR' } },
      { label: '1,000 GBP → INR', input: { amount: 1000, from: 'GBP', to: 'INR' } },
      { label: '50 EUR → JPY', input: { amount: 50, from: 'EUR', to: 'JPY' } },
    ],
  },
  faqs: [
    { q: 'Where do the exchange rates come from?', a: 'From the European Central Bank\'s daily reference rates, a trusted official source updated once each working day.' },
    { q: 'Why is my bank\'s rate different?', a: 'Banks, card networks and exchange offices add a margin of usually 1-3% (sometimes 5%+ at airports) on top of the mid-market rate shown here.' },
    { q: 'How often are rates updated?', a: 'Once per working day, around 16:00 Central European Time. Rates do not change at weekends or on TARGET holidays.' },
    { q: 'Can I convert cryptocurrencies?', a: 'No - the ECB only publishes rates for about 30 major traditional currencies.' },
  ],
};

function CURRENCY_OPTIONS(): [string, string][] {
  const names: Record<string, string> = {
    USD: 'US Dollar', EUR: 'Euro', GBP: 'British Pound', INR: 'Indian Rupee', JPY: 'Japanese Yen', CNY: 'Chinese Yuan', AUD: 'Australian Dollar',
    CAD: 'Canadian Dollar', CHF: 'Swiss Franc', SGD: 'Singapore Dollar', HKD: 'Hong Kong Dollar', NZD: 'New Zealand Dollar', SEK: 'Swedish Krona',
    NOK: 'Norwegian Krone', DKK: 'Danish Krone', PLN: 'Polish Zloty', CZK: 'Czech Koruna', HUF: 'Hungarian Forint', RON: 'Romanian Leu',
    TRY: 'Turkish Lira', ZAR: 'South African Rand', BRL: 'Brazilian Real', MXN: 'Mexican Peso', KRW: 'South Korean Won', IDR: 'Indonesian Rupiah',
    MYR: 'Malaysian Ringgit', PHP: 'Philippine Peso', THB: 'Thai Baht', ILS: 'Israeli Shekel', ISK: 'Icelandic Krona', BGN: 'Bulgarian Lev',
  };
  return Object.entries(names).map(([code, name]) => [code, `${code} - ${name}`]);
}
