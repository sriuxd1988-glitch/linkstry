import { CatalogCategory, checkbox, field, select, when } from './types';

const m = 'seo';

const policyFields = [
  field('company', 'Company or owner name', 'text', { placeholder: 'Acme Ltd' }),
  field('website', 'Website name or URL', 'text', { placeholder: 'acme.com' }),
  field('email', 'Contact email', 'text', { placeholder: 'privacy@acme.com' }),
  field('country', 'Country / jurisdiction', 'text', { placeholder: 'United Kingdom' }),
];

const formatOption = select('format', 'Output format', [
  ['markdown', 'Markdown (.md)'],
  ['html', 'HTML (paste into a web page)'],
  ['text', 'Plain text'],
]);

const policyPrivacy = 'Everything is generated in your browser. The details you enter are not sent to our server or stored.';

/**
 * SEO & Web Generators: 7 tools, each with a full guide (how it works,
 * requirements, tips, limitations, privacy), examples and FAQs.
 */
export const seoCatalog: CatalogCategory = {
  category: 'seo-web-generators',
  tools: [
    // 1. SEO Tags Generator
    {
      name: 'SEO Tags Generator',
      slug: 'seo-tags-generator',
      shortDesc: 'Generate meta tags and Open Graph tags, with a Google result preview',
      longDesc:
        'Create the title, description, canonical, robots, Open Graph and Twitter meta tags for a web page. See how it will look in Google results and when shared, with length and pixel-width checks and an SEO score.',
      type: 'TEXT',
      featured: true,
      processorConfig: {
        module: m,
        noTextInput: true,
        downloadExtension: 'html',
        previewHtml: true,
        previewHeight: 560,
        options: [
          field('title', 'Page title', 'text', { wide: true, placeholder: 'Free Online Tools | AllTools' }),
          field('description', 'Meta description', 'textarea', { placeholder: 'A short summary shown in search results' }),
          field('canonical', 'Page URL (canonical)', 'text', { placeholder: 'https://example.com/page' }),
          field('image', 'Share image URL', 'text', { placeholder: 'https://example.com/og.png' }),
          field('imageAlt', 'Share image description', 'text'),
          field('siteName', 'Site name', 'text'),
          field('author', 'Author', 'text'),
          field('keywords', 'Keywords (optional)', 'text'),
          field('locale', 'Language / locale', 'text', { default: 'en_US', placeholder: 'en_US' }),
          field('themeColor', 'Theme colour (mobile browser bar)', 'text', { placeholder: '#4f46e5' }),
          select('robots', 'Search engines', [
            ['index, follow', 'Show in results, follow links'],
            ['noindex, follow', 'Hide from results, follow links'],
            ['index, nofollow', 'Show in results, ignore links'],
            ['noindex, nofollow', 'Hide from results, ignore links'],
          ]),
          select('ogType', 'Content type', [['website', 'Website / page'], ['article', 'Article / blog post'], ['product', 'Product'], ['profile', 'Profile']]),
          when(field('publishedTime', 'Published date', 'date'), 'ogType', 'article'),
          checkbox('includeTwitter', 'Include Twitter / X card tag', true),
        ],
      },
      guide: {
        howItWorks: [
          'Fill in the details of one page: at least a title, ideally a description, page URL and share image.',
          'The tool writes the HTML tags for the <head> of your page: basic SEO tags, Open Graph tags (used by Facebook, LinkedIn, WhatsApp, Slack) and a Twitter / X card tag.',
          'Special characters are escaped, so quotes and ampersands cannot break your HTML.',
          'A preview shows roughly how the page appears in Google results and as a shared link, and the checks table flags lengths and missing pieces.',
        ],
        requirements: [
          'A page title (everything else is optional but recommended).',
          'Full URLs (https://...) for the page URL and share image.',
          'Access to your page\'s HTML <head>, or a CMS/SEO plugin field where you can paste tags.',
        ],
        tips: [
          'Keep titles to about 50-60 characters and under ~600px wide; wide letters like W and M use more space than i or l.',
          'Write the description as an advert for the page - 120-160 characters, with the main benefit first.',
          'Share images work best at 1200 × 630 px. Use an absolute https:// URL.',
          'Every page should have a unique title and description.',
          'Google may rewrite your title or description if it thinks something else matches the search better.',
        ],
        limitations: [
          'The previews are approximations - Google and social networks change their layouts and may crop differently.',
          'Tags help search engines understand a page; they do not guarantee rankings.',
          'Social networks cache previews; after changing tags use their debug tools (e.g. Facebook Sharing Debugger) to refresh.',
        ],
        privacy: 'Everything is generated in your browser. Your share image is loaded from its URL only to show the preview.',
        examples: [
          {
            label: 'Product page',
            input: {
              title: 'Trail Running Shoes - Lightweight & Waterproof | RunFast',
              description: 'Grip any terrain with our lightest waterproof trail shoe. Free returns within 60 days and next-day delivery on all sizes.',
              canonical: 'https://runfast.example/shoes/trail-pro',
              image: 'https://picsum.photos/id/103/1200/630',
              siteName: 'RunFast',
              ogType: 'product',
            },
          },
          {
            label: 'Blog article',
            input: {
              title: 'How to Choose a Domain Name: 9 Practical Tips',
              description: 'Short, memorable and easy to spell: learn how to pick a domain name that works for your brand and search engines.',
              canonical: 'https://blog.example.com/choose-domain-name',
              ogType: 'article',
              publishedTime: '2026-10-01',
              author: 'Sam Lee',
            },
          },
          { label: 'Title too long', input: { title: 'The Complete and Ultimate Guide to Everything You Will Ever Need to Know About WordPress Website Maintenance' } },
          { label: 'Private page (noindex)', input: { title: 'Thank you for your order', robots: 'noindex, nofollow' } },
        ],
      },
      faqs: [
        { q: 'Where do I put these tags?', a: 'Inside the <head> section of your page\'s HTML. In WordPress, Shopify and most CMSs, an SEO setting or plugin (e.g. Yoast, Rank Math) has fields for the title, description and share image instead.' },
        { q: 'Do meta keywords help SEO?', a: 'No. Google and Bing have ignored the keywords meta tag for years. It does no harm, so it is optional here.' },
        { q: 'What is a canonical URL?', a: 'The main address of a page. If the same content is reachable at several URLs (with tracking parameters, http and https, www and non-www), the canonical tells search engines which one to index.' },
        { q: 'What are Open Graph tags?', a: 'Tags created by Facebook that control the title, description and image shown when a link is shared. LinkedIn, WhatsApp, Slack, Discord and X (as a fallback) read them too.' },
      ],
    },

    // 2. Twitter Card Generator
    {
      name: 'Twitter Card Generator',
      slug: 'twitter-card-generator',
      shortDesc: 'Generate Twitter / X card meta tags with a live preview',
      longDesc:
        'Create the meta tags that control how your links look when shared on X (Twitter): summary, large image, player (video/audio) and app cards, with a preview, image size advice and handle validation.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        noTextInput: true,
        downloadExtension: 'html',
        previewHtml: true,
        previewHeight: 440,
        options: [
          select('card', 'Card type', [
            ['summary_large_image', 'Summary with large image'],
            ['summary', 'Summary (small square image)'],
            ['player', 'Player (video or audio)'],
            ['app', 'App (download link)'],
          ]),
          field('title', 'Title', 'text'),
          field('description', 'Description', 'textarea'),
          field('image', 'Image URL', 'text', { placeholder: 'https://example.com/card.png' }),
          field('imageAlt', 'Image alt text', 'text'),
          field('site', 'Site @username', 'text', { placeholder: '@yoursite' }),
          field('creator', 'Creator @username', 'text', { placeholder: '@author' }),
          when(field('playerUrl', 'Player URL (https iframe)', 'text', { placeholder: 'https://example.com/embed/video' }), 'card', 'player'),
          when(field('playerWidth', 'Player width (px)', 'number', { min: 1, max: 4000, default: 1280 }), 'card', 'player'),
          when(field('playerHeight', 'Player height (px)', 'number', { min: 1, max: 4000, default: 720 }), 'card', 'player'),
          when(field('appIdIphone', 'App Store ID', 'text', { placeholder: '284882215' }), 'card', 'app'),
          when(field('appIdGooglePlay', 'Google Play package', 'text', { placeholder: 'com.example.app' }), 'card', 'app'),
        ],
      },
      guide: {
        howItWorks: [
          'Pick a card type and fill in the title, description and image.',
          'The tool writes the twitter: meta tags for your page\'s <head>, escaping special characters and normalising @usernames (a full x.com profile link works too).',
          'A preview shows the card layout - large image above the text, or a small square image beside it.',
          'Checks give image size guidance for the chosen card and flag missing alt text.',
        ],
        requirements: [
          'A title. An image is strongly recommended for summary cards.',
          'For player cards: an https:// URL of an embeddable player, plus its width and height.',
          'For app cards: your App Store ID and/or Google Play package name.',
        ],
        tips: [
          'X falls back to your Open Graph tags (og:title, og:description, og:image) when twitter: tags are missing - so you often only need twitter:card.',
          'Large image cards get more attention; use 1200 × 628 px images.',
          'Image alt text makes your card accessible to people using screen readers.',
        ],
        limitations: [
          'X shows link previews differently in apps and on the web and may crop images; the preview is an approximation.',
          'X caches cards for about a week; changes may take time to appear.',
          'Player cards must be approved for the player to play inline.',
        ],
        privacy: 'Everything is generated in your browser. Your image is loaded from its URL only to show the preview.',
        examples: [
          {
            label: 'Large image card',
            input: {
              card: 'summary_large_image',
              title: 'We redesigned our dashboard',
              description: 'Faster, cleaner and fully keyboard-accessible. Here is what changed and why.',
              image: 'https://picsum.photos/id/180/1200/628',
              imageAlt: 'Laptop showing the new dashboard',
              site: '@acme',
            },
          },
          { label: 'Small summary card', input: { card: 'summary', title: 'Acme Docs', description: 'Guides and API reference for Acme.', image: 'https://picsum.photos/id/0/400/400', site: 'https://x.com/acme' } },
          { label: 'Video player', input: { card: 'player', title: 'Product tour (2 min)', playerUrl: 'https://www.youtube.com/embed/aqz-KE-bpKQ', playerWidth: 1280, playerHeight: 720, image: 'https://picsum.photos/id/1/1280/720' } },
        ],
      },
      faqs: [
        { q: 'Do I need Twitter tags if I already have Open Graph tags?', a: 'Usually only twitter:card. X reads og:title, og:description and og:image when the twitter: versions are missing.' },
        { q: 'Which card type should I use?', a: 'Summary with large image for articles, products and landing pages; summary for profiles, docs and pages without a strong image; player for embeddable video or audio; app to promote a mobile app.' },
        { q: 'How do I test my card?', a: 'Paste your link into a draft post on X - the preview appears before you publish. The official Card Validator no longer shows previews.' },
        { q: 'Why is my old image still showing?', a: 'X caches cards. Changing the image file name (or adding ?v=2 to the image URL) forces a fresh fetch.' },
      ],
    },

    // 3. Privacy Policy Generator
    {
      name: 'Privacy Policy Generator',
      slug: 'privacy-policy-generator',
      shortDesc: 'Generate a privacy policy for your website, with GDPR and CCPA sections',
      longDesc:
        'Create a starter privacy policy based on what your website collects - analytics, cookies, accounts, payments, newsletters and advertising - with optional GDPR (EU/UK) and CCPA (California) sections. Download it as Markdown, HTML or plain text. Always have it reviewed by a lawyer.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        noTextInput: true,
        downloadExtension: 'md',
        previewHtml: true,
        previewHeight: 600,
        options: [
          ...policyFields,
          formatOption,
          checkbox('analytics', 'Uses analytics (e.g. Google Analytics)', true),
          checkbox('cookies', 'Uses cookies', true),
          checkbox('accounts', 'Users can create accounts', false),
          checkbox('payments', 'Takes payments', false),
          checkbox('newsletter', 'Has a newsletter', false),
          checkbox('advertising', 'Shows ads (e.g. AdSense)', false),
          checkbox('gdpr', 'Visitors from the EU / UK (GDPR section)', false),
          checkbox('ccpa', 'Visitors from California (CCPA section)', false),
          checkbox('childrenSection', 'Include a section about children', true),
        ],
      },
      guide: {
        howItWorks: [
          'You describe your website: who runs it, how to contact you, and what data it collects.',
          'The tool assembles a policy from plain-English sections that match your answers - only the sections that apply are included.',
          'GDPR and CCPA sections add the legal bases, rights and complaint routes those laws require you to explain.',
          'You get a formatted preview plus the text in Markdown, HTML or plain text, with today\'s date as "last updated".',
        ],
        requirements: [
          'Your company or personal name, website name and a contact email that you check.',
          'An honest list of what your site collects - include services like Google Analytics, Stripe, Mailchimp or AdSense.',
        ],
        tips: [
          'Link the policy in your site footer and anywhere you collect data (sign-up and checkout forms).',
          'Using Google Analytics or AdSense? Their terms require you to have a privacy policy that mentions them.',
          'If you have EU or UK visitors, you will usually also need a cookie consent banner for non-essential cookies.',
          'Update the policy whenever you add a new tool or service that handles visitor data.',
        ],
        limitations: [
          'This is a template, not legal advice. Laws differ by country and industry (health, finance and children\'s services have extra rules).',
          'It cannot know the specific third-party services you use - name them yourself if required.',
        ],
        privacy: policyPrivacy,
        examples: [
          { label: 'Blog with analytics', input: { company: 'Sam Lee', website: 'samwrites.blog', email: 'hello@samwrites.blog', country: 'Australia' } },
          {
            label: 'Online shop (EU)',
            input: { company: 'Acme GmbH', website: 'acme-shop.de', email: 'privacy@acme-shop.de', country: 'Germany', accounts: true, payments: true, newsletter: true, gdpr: true },
          },
          {
            label: 'Ad-supported site (US, HTML)',
            input: { company: 'Recipe Hub LLC', website: 'recipehub.example', email: 'privacy@recipehub.example', country: 'United States', advertising: true, ccpa: true, format: 'html' },
          },
        ],
      },
      faqs: [
        { q: 'Do I need a privacy policy?', a: 'Almost certainly, if your site collects any personal data - including analytics, contact forms or email sign-ups. Laws such as GDPR and CCPA require one, as do Google Analytics, AdSense, app stores and payment providers.' },
        { q: 'Is this policy GDPR compliant?', a: 'Ticking the GDPR option adds the sections GDPR requires you to explain (legal bases, rights, complaints, transfers). Compliance also depends on what you actually do - consent banners, data processing agreements and records - so have it reviewed.' },
        { q: 'What is the difference between a privacy policy and terms of service?', a: 'A privacy policy explains what personal data you collect and how you use it. Terms of service are the rules for using your site and limit your liability. Most sites need both.' },
        { q: 'Which format should I choose?', a: 'HTML to paste into a page builder or website code, Markdown for static site generators (Hugo, Jekyll, Next.js) and GitHub, plain text for app store listings or emails.' },
      ],
    },

    // 4. Terms of Service Generator
    {
      name: 'Terms of Service Generator',
      slug: 'terms-of-service-generator',
      shortDesc: 'Generate terms of service for your website or app',
      longDesc:
        'Create starter terms of service for your website or app: accounts, payments, subscriptions and refunds, user content, minimum age, liability and governing law. Download as Markdown, HTML or plain text. Always have them reviewed by a lawyer.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        noTextInput: true,
        downloadExtension: 'md',
        previewHtml: true,
        previewHeight: 600,
        options: [
          ...policyFields,
          formatOption,
          field('minimumAge', 'Minimum age (optional)', 'number', { min: 1, max: 99, placeholder: '13' }),
          checkbox('accounts', 'Users can create accounts', false),
          checkbox('payments', 'Has paid features', false),
          when(checkbox('subscriptions', 'Subscriptions renew automatically', false), 'payments', true),
          when(field('refundDays', 'Refund window in days (blank = no refunds)', 'number', { min: 1, max: 365 }), 'payments', true),
          checkbox('userContent', 'Users can post content', false),
        ],
      },
      guide: {
        howItWorks: [
          'You describe your service: who runs it, how to contact you and which features it has.',
          'The tool builds numbered sections from plain-English clauses - accounts, payments, user content and so on are only included if you tick them.',
          'Payment terms adapt to your answers: automatic renewal, and either a refund window or no refunds.',
          'You get a formatted preview and the text in Markdown, HTML or plain text.',
        ],
        requirements: ['Your company or personal name, website name and a contact email.', 'The country whose laws should apply (used in the governing law section).'],
        tips: [
          'Link your terms in the footer and ask users to accept them at sign-up or checkout.',
          'Subscriptions: many places (including the EU and several US states) require clear auto-renewal terms and an easy way to cancel.',
          'EU consumers usually have a 14-day right to withdraw from online purchases, whatever your refund policy says.',
        ],
        limitations: ['This is a template, not legal advice - consumer protection law differs a lot between countries.', 'It does not cover marketplaces, regulated industries or detailed SLAs.'],
        privacy: policyPrivacy,
        examples: [
          {
            label: 'SaaS with subscriptions',
            input: { company: 'Acme Inc.', website: 'acme.app', email: 'legal@acme.app', country: 'the State of Delaware, USA', accounts: true, payments: true, subscriptions: true, refundDays: 30, minimumAge: 16 },
          },
          { label: 'Community site', input: { company: 'Garden Friends', website: 'gardenfriends.example', email: 'admin@gardenfriends.example', country: 'United Kingdom', accounts: true, userContent: true, minimumAge: 13 } },
          { label: 'Simple website (plain text)', input: { company: 'Studio North', website: 'studionorth.example', email: 'hi@studionorth.example', format: 'text' } },
        ],
      },
      faqs: [
        { q: 'Are terms of service legally required?', a: 'Not always, but they protect you: they set the rules, limit your liability, explain payments and refunds, and let you close accounts that misuse your service. App stores and payment providers often require them.' },
        { q: 'Terms of service, terms of use, terms and conditions - what is the difference?', a: 'They are names for the same kind of agreement. Use whichever fits your site; the content is what matters.' },
        { q: 'How do users agree to my terms?', a: 'The strongest way is an unticked checkbox or button saying "I agree to the Terms" at sign-up or checkout. A link in the footer alone is weaker.' },
        { q: 'Can I change my terms later?', a: 'Yes. Update the date, and for important changes notify users (for example by email) before they take effect.' },
      ],
    },

    // 5. Robots.txt Generator
    {
      name: 'Robots.txt Generator',
      slug: 'robots-txt-generator',
      shortDesc: 'Create a robots.txt file and test which pages crawlers may visit',
      longDesc:
        'Generate a robots.txt that tells search engines which pages to crawl - with presets for WordPress and online shops, sitemap, crawl delay and AI crawler blocking - and test any path to see whether Googlebot or GPTBot is allowed.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        noTextInput: true,
        downloadExtension: 'txt',
        textFirst: true,
        options: [
          select('preset', 'Start from', [['none', 'Blank'], ['wordpress', 'WordPress site'], ['ecommerce', 'Online shop']]),
          select('defaultAccess', 'All crawlers', [['allow', 'Allowed'], ['disallow', 'Blocked from the whole site']]),
          field('sitemap', 'Sitemap URL', 'text', { placeholder: 'https://example.com/sitemap.xml' }),
          when(field('disallowPaths', 'Blocked paths (one per line)', 'textarea', { placeholder: '/admin\n/private/' }), 'defaultAccess', 'allow'),
          field('allowPaths', 'Always allowed paths (one per line)', 'textarea', { placeholder: '/public/' }),
          field('crawlDelay', 'Crawl delay (seconds, optional)', 'number', { min: 1, max: 60 }),
          checkbox('blockAiCrawlers', 'Block AI crawlers (GPTBot, ClaudeBot, CCBot, Google-Extended...)', false),
          field('testPaths', 'Test paths (one per line, optional)', 'textarea', { placeholder: '/blog/my-post\n/admin/settings' }),
        ],
      },
      guide: {
        howItWorks: [
          'Choose a preset or start blank, then list paths to block or always allow. Pasted full URLs are trimmed to their path.',
          'The tool writes the rules into a "User-agent: *" group that applies to all crawlers, plus an AI-crawler group if you block them, and your Sitemap line.',
          'Enter test paths to check them against your rules the way Google does: the longest matching rule wins, Allow beats Disallow in a tie, and * and $ wildcards work.',
          'Download the file - it is saved as robots.txt, ready to upload to your site\'s root (https://example.com/robots.txt).',
        ],
        requirements: ['Access to upload a file to the root of your domain (or a robots.txt setting in your CMS).', 'Optionally, the URL of your XML sitemap.'],
        tips: [
          'robots.txt controls crawling, not indexing: a blocked page can still appear in Google if other sites link to it. Use a noindex tag to keep a page out of results.',
          'Do not block CSS and JavaScript files - Google needs them to render your pages.',
          'Use * to match anything and $ to match the end: "Disallow: /*.pdf$" blocks all PDF files.',
          'Paths are case-sensitive: /Admin and /admin are different.',
        ],
        limitations: [
          'Well-behaved crawlers follow robots.txt; bad bots ignore it. It is not a security tool - never rely on it to hide private pages.',
          'Google ignores Crawl-delay (Bing and Yandex respect it).',
          'Blocking AI crawlers only works for companies that honour robots.txt and use these names.',
        ],
        privacy: 'Everything is generated in your browser.',
        examples: [
          { label: 'WordPress + tests', input: { preset: 'wordpress', sitemap: 'https://example.com/sitemap_index.xml', testPaths: '/blog/hello-world\n/wp-admin/options.php\n/wp-admin/admin-ajax.php\n/?s=shoes' } },
          { label: 'Online shop, no AI crawlers', input: { preset: 'ecommerce', blockAiCrawlers: true, sitemap: 'https://shop.example.com/sitemap.xml', testPaths: '/products/red-shoes\n/cart\n/products?sort=price' } },
          { label: 'Wildcards ($ and *)', input: { disallowPaths: '/*.pdf$\n/private/', allowPaths: '/private/press-kit.pdf', testPaths: '/files/report.pdf\n/files/report.pdf?v=2\n/private/notes\n/private/press-kit.pdf' } },
          { label: 'Staging site (block all)', input: { defaultAccess: 'disallow' } },
        ],
      },
      faqs: [
        { q: 'Where do I put robots.txt?', a: 'In the root of your domain, so it loads at https://yourdomain.com/robots.txt. Each subdomain (blog.example.com) needs its own file.' },
        { q: 'Will Disallow remove a page from Google?', a: 'No. Disallow stops crawling, but a page Google already knows about (or that is linked from elsewhere) can stay indexed without a description. To remove a page, allow crawling and add <meta name="robots" content="noindex">.' },
        { q: 'Should I block AI crawlers?', a: 'It is a business choice. Blocking stops participating companies from using your content to train models; it does not affect Google Search rankings (Google-Extended only controls Gemini training).' },
        { q: 'What does an empty "Disallow:" mean?', a: 'Nothing is blocked - all crawlers may visit every page. It is the standard way to say "allow everything".' },
      ],
    },

    // 6. HTACCESS Redirect Generator
    {
      name: 'HTACCESS Redirect Generator',
      slug: 'htaccess-redirect-generator',
      shortDesc: 'Generate Apache .htaccess or nginx redirect rules',
      longDesc:
        'Create redirect rules for Apache (.htaccess) or nginx: individual pages (including old URLs with query strings), force HTTPS, www or non-www in a single hop, trailing slashes, and moving to a new domain.',
      type: 'CODE',
      processorConfig: {
        module: m,
        noTextInput: true,
        downloadExtension: 'htaccess',
        textFirst: true,
        options: [
          select('format', 'Web server', [['apache', 'Apache (.htaccess)'], ['nginx', 'nginx']]),
          select('type', 'Redirect type', [
            ['pages', 'Individual pages'],
            ['https', 'Force HTTPS'],
            ['https-www', 'Force HTTPS + www (one hop)'],
            ['https-non-www', 'Force HTTPS + no www (one hop)'],
            ['to-www', 'Add www'],
            ['to-non-www', 'Remove www'],
            ['domain', 'Move to a new domain'],
            ['trailing-remove', 'Remove trailing slash'],
            ['trailing-add', 'Add trailing slash'],
          ]),
          select('status', 'Status code', [['301', '301 Permanent'], ['302', '302 Temporary']]),
          when(field('mappings', 'Redirects: old path, space, new URL (one per line)', 'textarea', { placeholder: '/old-page /new-page\n/product.php?id=5 /products/blue-mug\nhttps://example.com/blog/old https://example.com/blog/new' }), 'type', 'pages'),
          when(select('match', 'Match', [['exact', 'Exact page only'], ['prefix', 'Page and everything below it']]), 'type', 'pages'),
          when(field('newDomain', 'New domain', 'text', { placeholder: 'https://new-site.com' }), 'type', 'domain'),
          when(field('siteDomain', 'Your domain', 'text', { placeholder: 'example.com' }), 'format', 'nginx'),
          when(checkbox('behindProxy', 'Site is behind Cloudflare or a load balancer', false), 'format', 'apache'),
        ],
      },
      guide: {
        howItWorks: [
          'Choose your web server (Apache or nginx) and the kind of redirect.',
          'For individual pages, list each old path and its new URL. Full old URLs are trimmed to their path; old URLs with ?query=strings get a special rule, because simple redirects ignore query strings.',
          '"Exact page only" redirects just that address (with or without a trailing slash); "everything below it" also moves /old/sub-page to /new/sub-page.',
          'HTTPS + www rules redirect every variant in a single hop, which is faster and better for SEO than chaining two redirects.',
        ],
        requirements: [
          'Apache: access to the .htaccess file in your site\'s root folder (mod_rewrite enabled - most hosts have it).',
          'nginx: access to your server configuration and permission to reload nginx.',
        ],
        tips: [
          'Use 301 for permanent moves so search engines transfer rankings; 302 only for temporary changes.',
          'Back up your existing .htaccess first - a typo can take the whole site down with a 500 error.',
          'Behind Cloudflare or a load balancer, Apache may think every request is http; tick the proxy option to avoid a redirect loop.',
          'After deploying, test the old URLs with our Redirect Checker.',
        ],
        limitations: [
          'Redirect rules are tried in order; if your .htaccess already has rules (e.g. WordPress), put these above the "# BEGIN WordPress" block.',
          'For nginx, SSL certificate lines are left as comments - copy them from your existing server block.',
          'Other servers (IIS, Caddy, Netlify, Vercel) use different syntax.',
        ],
        privacy: 'Everything is generated in your browser.',
        examples: [
          { label: 'Page redirects (Apache)', input: { type: 'pages', mappings: '/old-page /new-page\n/about-us.html /about\n/product.php?id=5 /products/blue-mug' } },
          { label: 'HTTPS + www (Apache)', input: { type: 'https-www' } },
          { label: 'HTTPS + no www (nginx)', input: { type: 'https-non-www', format: 'nginx', siteDomain: 'example.com' } },
          { label: 'Move to a new domain', input: { type: 'domain', newDomain: 'https://new-brand.com' } },
          { label: 'Whole blog section (nginx)', input: { type: 'pages', format: 'nginx', match: 'prefix', mappings: '/blog /articles' } },
        ],
      },
      faqs: [
        { q: 'What is an .htaccess file?', a: 'A configuration file for Apache web servers that applies to the folder it is in and all folders below. It is commonly used for redirects, HTTPS and caching rules. Its name starts with a dot, so it may be hidden in your file manager.' },
        { q: 'Why did my site show a "too many redirects" error?', a: 'Usually a loop: e.g. Cloudflare connects to your server over http while your rule forces https. Tick "Site is behind Cloudflare or a load balancer", or set Cloudflare SSL to "Full".' },
        { q: 'Redirect vs RedirectMatch vs RewriteRule?', a: 'Redirect matches a path prefix, RedirectMatch uses a regular expression (we use it for exact matches), and RewriteRule (mod_rewrite) can also look at the host, HTTPS and query string.' },
        { q: 'Does nginx read .htaccess files?', a: 'No. nginx is configured centrally in its server blocks, so choose nginx as the web server to get the equivalent rules.' },
      ],
    },

    // 7. HTML Tags Stripper
    {
      name: 'HTML Tags Stripper',
      slug: 'html-tags-stripper',
      shortDesc: 'Remove HTML tags and keep clean, readable text',
      longDesc:
        'Strip all HTML tags, scripts and styles from HTML and keep readable plain text - with paragraphs, list bullets and table cells preserved, links optionally kept as text (url), and image alt text included if you like.',
      type: 'TEXT',
      processorConfig: {
        module: m,
        placeholder: '<h1>Title</h1>\n<p>Some <b>bold</b> text &amp; <a href="https://example.com">a link</a>.</p>',
        options: [
          checkbox('keepLineBreaks', 'Keep line and paragraph breaks', true),
          checkbox('decodeEntities', 'Decode HTML entities (&amp; to &)', true),
          select('links', 'Links', [['text', 'Keep the link text only'], ['inline', 'Keep text and URL: text (url)']]),
          when(checkbox('listBullets', 'Show list items as "- " bullets', true), 'keepLineBreaks', true),
          checkbox('imageAlt', 'Keep image descriptions as [Image: alt text]', false),
        ],
      },
      guide: {
        howItWorks: [
          'Comments, <script>, <style>, <svg> and <head> blocks are removed completely, including their contents.',
          'Block elements (paragraphs, headings, list items, table rows) become line breaks; list items get "- " bullets and table cells are separated by tabs.',
          'All remaining tags are removed, entities like &amp; and &nbsp; are decoded, and extra spaces and blank lines are tidied up.',
          'Optionally, links keep their URL in brackets and images are replaced by their alt text.',
        ],
        requirements: ['Some HTML - a page source, an email template, or rich text copied from an editor. Nothing to install.'],
        tips: [
          'To get a page\'s HTML, use our Source Code Downloader or your browser\'s "View page source".',
          'Choose "text (url)" for links when converting newsletters or articles to plain-text emails.',
          'Table cells are tab-separated, so you can paste tables straight into a spreadsheet.',
          'Use "Use as input" to feed the result into the Word Counter or other text tools.',
        ],
        limitations: [
          'Text added by JavaScript after the page loads is not in the HTML source, so it cannot be extracted.',
          'Layout from CSS (columns, hidden elements) is ignored - hidden text is kept.',
          'Badly broken HTML may leave stray characters.',
        ],
        privacy: 'Your HTML never leaves your browser.',
        examples: [
          {
            label: 'Article with links',
            input: {
              text: '<article>\n  <h1>Release notes</h1>\n  <p>Version 2.0 is <strong>out now</strong>. Read the <a href="https://example.com/docs">documentation</a> or <a href="#faq">jump to the FAQ</a>.</p>\n  <ul><li>Faster search</li><li>Dark mode</li></ul>\n  <img src="chart.png" alt="Speed comparison chart">\n</article>',
              links: 'inline',
              imageAlt: true,
            },
          },
          { label: 'Table to tab-separated', input: { text: '<table><tr><th>Plan</th><th>Price</th></tr><tr><td>Basic</td><td>&euro;5</td></tr><tr><td>Pro</td><td>&euro;12</td></tr></table>' } },
          {
            label: 'Email with styles and scripts',
            input: { text: '<html><head><style>p{color:red}</style><title>Hi</title></head><body><script>track()</script><p>Hi&nbsp;Sam,</p><p>Your order <b>#1234</b> has shipped.<br>Thanks!</p></body></html>' },
          },
        ],
      },
      faqs: [
        { q: 'Is the content of <script> and <style> removed too?', a: 'Yes - their contents are code, not readable text, so the whole block is removed, along with HTML comments and SVG graphics.' },
        { q: 'What does "Decode HTML entities" do?', a: 'Turns codes like &amp;, &lt;, &copy; and &nbsp; back into the characters they stand for (&, <, ©, space).' },
        { q: 'Can I keep the links?', a: 'Choose "Keep text and URL" and each link becomes "link text (https://...)". In-page links (#section) and javascript: links are left as plain text.' },
        { q: 'Is it safe to paste HTML here?', a: 'Yes. The HTML is treated as text and never rendered or run, and it stays in your browser.' },
      ],
    },
  ],
};
