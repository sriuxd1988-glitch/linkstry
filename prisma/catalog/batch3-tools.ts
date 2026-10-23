import { CatalogTool } from './types';

/**
 * Batch 3: server-side website checks. They run on our server (module "network"), which fetches the
 * page through the SSRF-safe client in lib/net. Each has a full guide, examples and FAQs.
 */

const server = { module: 'network', hideText: true, inputLabel: 'Page URL', placeholder: 'https://example.com' };
const PRIVACY = 'The address you enter is sent to our server, which downloads the page to check it. Nothing is stored.';

export const seoCheckTools: CatalogTool[] = [
  {
    name: 'Meta Tags Analyzer',
    slug: 'meta-tags-analyzer',
    shortDesc: 'Check a page\'s title, description, canonical, robots and social tags',
    longDesc:
      'Analyse the SEO tags of any web page: title length and pixel width, meta description, canonical URL, robots and noindex, viewport, language, H1, Open Graph and Twitter cards, structured data and image alt text - with a score and a clear fix for every problem.',
    type: 'NETWORK',
    mode: 'SERVER',
    featured: true,
    processorConfig: { ...server, runLabel: 'Analyse page' },
    guide: {
      howItWorks: [
        'Our server downloads the page (following redirects, as a browser would) and reads its HTML head - ignoring tags hidden in comments or scripts.',
        'Each important tag is checked against current best practice: title length and estimated pixel width (Google shows about 600px), a 70-160 character description, a canonical URL, no accidental noindex, a mobile viewport and so on.',
        'Every check gets Good, Improve or Missing with a plain-English explanation, and the score is the share of checks passed (Improve counts half).',
        'The full list of meta tags is included as text you can copy.',
      ],
      requirements: ['The full address of a public web page. Pages behind a login cannot be checked.'],
      tips: [
        'Write a unique title and description for every page - duplicates make pages compete with each other in search.',
        'Put the most important words at the start of the title, in case Google shortens it.',
        'A "noindex" robots tag left over from development is one of the most common reasons a page never appears in Google.',
        'Fix Missing items first - they matter more than Improve ones.',
      ],
      limitations: [
        'Only the HTML sent by the server is checked. Tags added later by JavaScript (common in single-page apps) may not be seen - the same problem some search engines have.',
        'Google sometimes rewrites titles and descriptions; good tags make that less likely but cannot prevent it.',
        'The score is a guide to tag hygiene, not a prediction of rankings.',
      ],
      privacy: PRIVACY,
      examples: [
        { label: 'example.com', input: { target: 'https://example.com' } },
        { label: 'wikipedia.org', input: { target: 'https://www.wikipedia.org' } },
        { label: 'github.com', input: { target: 'https://github.com' } },
      ],
    },
    faqs: [
      { q: 'How long should a title tag be?', a: 'About 50-60 characters, or under roughly 600 pixels wide, which is what Google shows on desktop. Longer titles are cut off with "...".' },
      { q: 'Does the meta description affect rankings?', a: 'Not directly, but it is often shown as the snippet under your title. A clear, specific description can make more people click your result.' },
      { q: 'What is a canonical URL?', a: 'A <link rel="canonical"> tag that names the preferred address of a page. It stops search engines treating variations (with tracking parameters, http/https, trailing slashes) as duplicate pages.' },
      { q: 'Why does my page say noindex?', a: 'A robots meta tag with "noindex" tells search engines not to list the page. It is often left on by accident after a site launch - remove it if you want the page in search results.' },
    ],
  },
  {
    name: 'Open Graph Checker',
    slug: 'open-graph-checker',
    shortDesc: 'Preview how a link looks when shared, and check its Open Graph tags',
    longDesc:
      'See how a page will look when shared on Facebook, LinkedIn, WhatsApp, Slack and X: a live preview card, every Open Graph and Twitter card tag, the share image\'s size and type, and what is missing.',
    type: 'NETWORK',
    mode: 'SERVER',
    processorConfig: { ...server, runLabel: 'Check sharing tags', previewHtml: true, previewHeight: 420 },
    guide: {
      howItWorks: [
        'Our server downloads the page and reads its og: and twitter: meta tags.',
        'It then fetches the start of the share image to check it loads and to read its pixel size and type.',
        'A preview card is drawn the way most social networks show links: image, site name, title and description.',
        'Missing required tags (og:title, og:type, og:image, og:url) and common problems such as small images are listed.',
      ],
      requirements: ['The full address of a public page.'],
      tips: [
        'Use a share image of 1200×630 pixels (1.91:1); keep important text away from the edges, as some apps crop to a square.',
        'Use absolute image URLs starting with https:// - some platforms ignore relative ones.',
        'Social networks cache previews. After fixing tags, use Facebook\'s Sharing Debugger or LinkedIn\'s Post Inspector to refresh them.',
      ],
      limitations: ['Each platform styles cards slightly differently; the preview shows the typical layout.', 'Tags added by JavaScript after the page loads are not seen (most social networks do not see them either).'],
      privacy: PRIVACY,
      examples: [
        { label: 'github.com', input: { target: 'https://github.com' } },
        { label: 'wikipedia.org', input: { target: 'https://www.wikipedia.org' } },
        { label: 'example.com (no tags)', input: { target: 'https://example.com' } },
      ],
    },
    faqs: [
      { q: 'What are Open Graph tags?', a: 'Meta tags (og:title, og:description, og:image...) that tell social networks and messaging apps what title, text and picture to show when someone shares your link. Facebook introduced them; almost every platform uses them now.' },
      { q: 'What size should an Open Graph image be?', a: '1200×630 pixels is the standard. Images smaller than about 600×315 are shown as small thumbnails, and very large files (over 5-8 MB) may be ignored.' },
      { q: 'Why does an old image still show when I share my link?', a: 'Platforms cache link previews for days. Update the tags, then ask the platform to re-scrape the page with its debugging tool (Facebook Sharing Debugger, LinkedIn Post Inspector).' },
    ],
  },
  {
    name: 'Page Size Checker',
    slug: 'page-size-checker',
    shortDesc: 'Measure a web page\'s total size, requests and largest files',
    longDesc:
      'Find out how heavy a web page is: the HTML plus every script, stylesheet, image and video it loads, grouped by type, with the number of requests and the largest files - so you know what to optimise first.',
    type: 'NETWORK',
    mode: 'SERVER',
    processorConfig: { ...server, runLabel: 'Measure page' },
    guide: {
      howItWorks: [
        'Our server downloads the page\'s HTML and lists every resource it loads directly: scripts, stylesheets, images (including lazy-loaded ones and icons), video posters and frames.',
        'Up to 80 of those files are downloaded, six at a time, and their sizes are added up by type.',
        'The largest files are listed so you can see what makes the page heavy.',
      ],
      requirements: ['The full address of a public web page.'],
      tips: [
        'Images are usually the biggest part: convert them to WebP or AVIF and resize them to the size they are shown at.',
        'Under 1-2 MB is a good target for most pages; over 3 MB feels slow on mobile data.',
        'Remove scripts you no longer use - JavaScript also costs time to run, not just to download.',
      ],
      limitations: [
        'Sizes are measured uncompressed. Text files (HTML, CSS, JS) usually travel 60-80% smaller with GZIP or Brotli.',
        'Files loaded later by scripts or CSS - web fonts, background images, ads, analytics - are not included, so the real total is often higher. Browser developer tools show the full picture.',
        'The check stops after about 20 seconds or 40 MB.',
      ],
      privacy: PRIVACY,
      examples: [
        { label: 'example.com', input: { target: 'https://example.com' } },
        { label: 'wikipedia.org', input: { target: 'https://www.wikipedia.org' } },
        { label: 'github.com', input: { target: 'https://github.com' } },
      ],
    },
    faqs: [
      { q: 'What is a good web page size?', a: 'Lighter is faster. Under about 1-2 MB is good for most pages; the median web page is around 2.5 MB on mobile. Very heavy pages (5 MB+) load slowly on phones and use visitors\' data.' },
      { q: 'How can I make my page smaller?', a: 'Compress and resize images (WebP or AVIF), lazy-load images below the fold, remove unused JavaScript and CSS, and enable GZIP or Brotli compression on the server.' },
      { q: 'Why is the size different from my browser\'s developer tools?', a: 'Developer tools also count files loaded by scripts and CSS (fonts, background images, trackers) and show compressed transfer sizes. This tool measures what the HTML loads directly, uncompressed.' },
    ],
  },
  {
    name: 'WordPress Theme Detector',
    slug: 'wordpress-theme-detector',
    shortDesc: 'Find which WordPress theme and plugins a website uses',
    longDesc:
      'Check whether a site runs on WordPress and find its theme - name, version, author, and parent theme for child themes - plus the plugins visible in the page and the WordPress version when it is shown.',
    type: 'NETWORK',
    mode: 'SERVER',
    processorConfig: { ...server, inputLabel: 'Website URL', runLabel: 'Detect theme' },
    guide: {
      howItWorks: [
        'Our server downloads the page and looks for WordPress fingerprints: /wp-content/ and /wp-includes/ file paths, the REST API link and the generator tag.',
        'Theme folders (/wp-content/themes/name/) are found in the page, and each theme\'s style.css header is read for its name, version, author and parent theme.',
        'Plugin folders (/wp-content/plugins/name/) referenced by the page are listed.',
      ],
      requirements: ['The address of a public website (the home page usually works best).'],
      tips: [
        'If a child theme is found, the parent theme is the one you would buy or download; the child holds the site\'s customisations.',
        'Search the plugin folder names on wordpress.org/plugins to learn what each plugin does.',
      ],
      limitations: [
        'Plugins that do not load files on the checked page are invisible.',
        'Some sites rename theme folders, load files from a CDN or hide WordPress entirely, so results are a best effort.',
        'Custom themes built for one site have no public product page.',
      ],
      privacy: PRIVACY,
      examples: [
        { label: 'wordpress.org/news', input: { target: 'https://wordpress.org/news/' } },
        { label: 'techcrunch.com', input: { target: 'https://techcrunch.com' } },
        { label: 'Not WordPress (example.com)', input: { target: 'https://example.com' } },
      ],
    },
    faqs: [
      { q: 'How do I find out which WordPress theme a site uses?', a: 'Enter the site address here. The tool reads the theme folder referenced in the page and the theme\'s style.css, which lists its name, version and author.' },
      { q: 'What is a child theme?', a: 'A small theme that inherits everything from a parent theme and holds customisations, so the parent can be updated safely. The detector shows both.' },
      { q: 'Why are some plugins not detected?', a: 'Only plugins that add files (scripts or styles) to the page you checked can be seen. Plugins that work in the background, or only on other pages, leave no trace.' },
    ],
  },
];

export const domainCheckTools: CatalogTool[] = [
  {
    name: 'Domain Age Checker',
    slug: 'domain-age-checker',
    shortDesc: 'Find out how old a domain is and when it was registered',
    longDesc: 'Check the age of up to 10 domains at once - registration date, exact age, expiry date and registrar - using official registry data (RDAP).',
    type: 'NETWORK',
    mode: 'SERVER',
    processorConfig: { module: 'network', hideText: true, inputLabel: 'Domain(s)', placeholder: 'example.com, wikipedia.org', runLabel: 'Check age' },
    guide: {
      howItWorks: [
        'Each domain is looked up in its registry using RDAP, the modern, structured replacement for WHOIS (via rdap.org, which forwards to the right registry).',
        'The registration date gives the age in years and months; the expiry date and registrar are shown too.',
        'Subdomains (blog.example.com) are checked against their registered domain (example.com).',
      ],
      requirements: ['One or more domain names, separated by spaces, commas or new lines (up to 10).'],
      tips: [
        'An old domain is a trust signal for buyers and partners, but age alone does not make a site rank higher.',
        'Checking a domain before buying it second-hand? Also look at its history on the Wayback Machine.',
        'A very new domain on a "bank" or "delivery" email is a common sign of phishing.',
      ],
      limitations: [
        'The registration date is when the current registration began; a domain that expired and was re-registered shows the newer date.',
        'Some country-code registries do not publish RDAP data, so their domains cannot be checked here.',
      ],
      privacy: 'The domain names are sent to our server and to public registry services (RDAP). Nothing is stored.',
      examples: [
        { label: 'google.com', input: { target: 'google.com' } },
        { label: 'Several domains', input: { target: 'wikipedia.org, github.com, openai.com' } },
        { label: 'Subdomain', input: { target: 'blog.cloudflare.com' } },
      ],
    },
    faqs: [
      { q: 'How do I check how old a domain is?', a: 'Enter the domain here. Its registration date from the official registry gives the exact age in years and months.' },
      { q: 'Does domain age help SEO?', a: 'Not directly - Google has said domain age is not a ranking factor. Older sites often rank well because they have had time to earn content, links and trust.' },
      { q: 'Why does a well-known domain look young?', a: 'If it ever expired and was registered again, or moved between some registries, the registration date restarts.' },
    ],
  },
  {
    name: 'Hosting Checker',
    slug: 'hosting-checker',
    shortDesc: 'Find out who hosts a website, its IP, CDN and DNS provider',
    longDesc: 'Find out where a website is hosted: its IP address, the network that owns it, country, reverse DNS, the CDN or platform it uses (Cloudflare, Vercel, Shopify, WP Engine...) and its DNS provider.',
    type: 'NETWORK',
    mode: 'SERVER',
    processorConfig: { module: 'network', hideText: true, inputLabel: 'Website or domain', placeholder: 'example.com', runLabel: 'Check hosting' },
    guide: {
      howItWorks: [
        'The domain is resolved to its public IP address.',
        'The IP is looked up in the regional internet registry (RDAP) to find the network owner and country, and reverse DNS gives the server\'s hostname.',
        'The site\'s HTTP response headers reveal CDNs and platforms such as Cloudflare, CloudFront, Vercel, Netlify, Shopify or WP Engine.',
        'Name servers show who runs the domain\'s DNS. These clues are combined into a best guess of the host.',
      ],
      requirements: ['A domain or website address.'],
      tips: [
        'If a CDN such as Cloudflare is detected, the IP belongs to the CDN, not the origin server - the real host is deliberately hidden.',
        'Hosting companies often rent servers from big clouds, so the network owner may be AWS or Google even when you pay a smaller host.',
        'Use Domain WHOIS to find the registrar, and Domain Age Checker for registration dates.',
      ],
      limitations: ['Results are a best guess from public clues and can be wrong for sites behind proxies or resold hosting.'],
      privacy: 'The domain is sent to our server, which looks up DNS and registry data and requests the home page headers. Nothing is stored.',
      examples: [
        { label: 'github.com', input: { target: 'github.com' } },
        { label: 'wikipedia.org', input: { target: 'wikipedia.org' } },
        { label: 'example.com', input: { target: 'example.com' } },
      ],
    },
    faqs: [
      { q: 'How do I find out who hosts a website?', a: 'Enter the domain here. The tool combines the IP owner, reverse DNS, HTTP headers and name servers to identify the hosting company, cloud or CDN.' },
      { q: 'Why does it say Cloudflare?', a: 'The site uses Cloudflare as a CDN and security proxy. Visitors connect to Cloudflare, which forwards requests to the real server - whose location is hidden on purpose.' },
      { q: 'Is the hosting the same as the domain registrar?', a: 'Not necessarily. The registrar is where the domain name is registered (see Domain WHOIS); the host is where the website files are served from. Many people use different companies for each.' },
    ],
  },
];
