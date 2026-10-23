import { CatalogTool, checkbox, field, select, when } from './types';

/**
 * Batch 5: whole-site checks on our server (module "audit"), the Open Graph Generator, Internet Speed Test
 * and Speech to Text. Each has a full guide, examples and FAQs.
 */

const audit = { module: 'audit', inputLabel: 'Page URL', placeholder: 'https://example.com' };
const PRIVACY = 'The address you enter is sent to our server, which downloads the page to check it. Nothing is stored.';

export const batch5SeoTools: CatalogTool[] = [
  {
    name: 'Website SEO Score Checker',
    slug: 'website-seo-score',
    shortDesc: 'Score a page out of 100 for SEO, speed, mobile and security - with a fix list',
    longDesc:
      'A one-click SEO audit of any page: 30+ checks across content and tags, technical SEO (robots.txt, sitemap, redirects, canonical), speed, mobile, security (HTTPS, mixed content, HSTS) and social sharing. You get an overall score, a score per area and a prioritised list of what to fix.',
    type: 'NETWORK',
    mode: 'SERVER',
    featured: true,
    processorConfig: { ...audit, hideText: true, runLabel: 'Check SEO score', loadingNote: 'Checking the page, robots.txt, sitemap and server - about 5 seconds' },
    guide: {
      howItWorks: [
        'Our server downloads the page like a browser would (following redirects) and reads its HTML: title, description, headings, links, images, structured data and the files it loads.',
        'It also fetches robots.txt, looks for an XML sitemap, tests whether the server compresses pages, and checks that the http:// address redirects to https://.',
        'Each check is rated Good, Improve or Missing with a plain-English reason. Scores are the share of checks passed (Improve counts half), overall and for each area.',
        'The fix list is ordered by importance and can be copied as text to share with your developer.',
      ],
      requirements: ['The address of a public web page. Pages behind a login, or sites that block automated visitors, cannot be checked.'],
      tips: [
        'Fix the red "Missing / problem" items first - a blocked robots.txt, a noindex tag or a missing title can stop a page appearing in Google at all.',
        'Check your most important pages one by one: the home page, top products or services, and popular articles.',
        'For loading speed in more depth, follow up with the Page Speed Test; for social cards, the Open Graph Checker.',
        'Re-run the check after making changes - results are not cached.',
      ],
      limitations: [
        'Only the HTML your server sends is checked. Content added later by JavaScript may not be seen (some search engines have the same problem).',
        'The score measures good practice, not your actual Google ranking - content quality, links and competition matter most.',
        'Speed checks are measured from our server, not from your visitors\' devices.',
      ],
      privacy: PRIVACY,
      examples: [
        { label: 'python.org', input: { target: 'https://www.python.org' } },
        { label: 'example.com', input: { target: 'https://example.com' } },
      ],
    },
    faqs: [
      { q: 'What is a good SEO score?', a: '80 or more (grade B or A) means the basics are in good shape. Below 65, there are usually missing tags or technical problems worth fixing.' },
      { q: 'Will a higher score improve my Google ranking?', a: 'It removes technical obstacles, which helps search engines find and understand your page. Rankings still depend mostly on useful content and other sites linking to you.' },
      { q: 'Why does my page fail "Amount of text"?', a: 'Search engines rely on text to understand a page. Thin pages (under about 300 words) struggle to rank for anything specific. Product and contact pages can be shorter.' },
      { q: 'Is my website changed or stored?', a: 'No. We only read the public page, like any visitor, and nothing is saved.' },
    ],
  },
  {
    name: 'Page Speed Test',
    slug: 'page-speed-test',
    shortDesc: 'Test how fast a web page loads and what slows it down',
    longDesc:
      'Measure a page\'s server response time, page weight, number of requests, compression and render-blocking files, with estimated load times on broadband, 4G and 3G - plus Google Lighthouse scores and real-user Core Web Vitals when available. Get a clear list of what to speed up.',
    type: 'NETWORK',
    mode: 'SERVER',
    featured: true,
    processorConfig: {
      ...audit,
      hideText: true,
      runLabel: 'Test speed',
      loadingNote: 'Downloading the page and every file it loads - this can take up to a minute',
      options: [select('strategy', 'Test for', [['mobile', 'Mobile'], ['desktop', 'Desktop']])],
    },
    guide: {
      howItWorks: [
        'Our server requests the page and times each step: DNS lookup, time to the first byte (how quickly the server starts answering) and the full HTML download.',
        'It then downloads every script, stylesheet, image, font and video the page references (up to 80) to measure the total page weight.',
        'It checks compression (gzip or Brotli), counts files that block the page from showing (scripts without defer/async, stylesheets in the head) and spots oversized or old-format images.',
        'From the size and number of requests, it estimates how long the page takes to load on fast broadband, 4G and slow 3G. When Google PageSpeed data is available, Lighthouse lab scores and real-user Core Web Vitals (LCP, INP, CLS) are added.',
      ],
      requirements: ['The address of a public web page.'],
      tips: [
        'Images are usually the biggest win: resize them to the size they are shown at and use WebP or AVIF.',
        'A slow first byte (over 0.8 s) points to the server: add page caching, use a CDN, or upgrade hosting.',
        'Add defer to scripts that are not needed to show the page, so text appears sooner.',
        'Test on Mobile - most visitors use phones, and Google ranks pages by their mobile version.',
      ],
      limitations: [
        'Measurements are taken from our server\'s location; visitors further away will see slower times.',
        'Without Google\'s data, the page is not run in a real browser, so JavaScript-heavy pages may load more files than we can see.',
        'Results vary from run to run - test two or three times and compare.',
      ],
      privacy: 'The address is sent to our server (and, when enabled, to Google PageSpeed Insights), which load the public page to measure it. Nothing is stored.',
      examples: [
        { label: 'python.org (mobile)', input: { target: 'https://www.python.org', strategy: 'mobile' } },
        { label: 'wikipedia.org (desktop)', input: { target: 'https://www.wikipedia.org', strategy: 'desktop' } },
      ],
    },
    faqs: [
      { q: 'How fast should a web page load?', a: 'Aim for the main content to appear within 2.5 seconds on mobile (Google\'s "Largest Contentful Paint" target) and a total page weight under about 1.5 MB.' },
      { q: 'What is time to first byte (TTFB)?', a: 'How long the server takes to start sending the page after the request. Under 0.8 s is good; slow TTFB usually means the server builds every page from scratch - caching fixes it.' },
      { q: 'Why is my score different from other speed tests?', a: 'Every tool measures from a different place, on a different simulated device and network. Compare results from the same tool over time rather than between tools.' },
      { q: 'What are Core Web Vitals?', a: 'Google\'s three user-experience measurements: LCP (loading), INP (responsiveness) and CLS (visual stability). They come from real Chrome users, so only busier sites have them.' },
    ],
  },
  {
    name: 'XML Sitemap Generator',
    slug: 'xml-sitemap-generator',
    shortDesc: 'Crawl your website and create a sitemap.xml file',
    longDesc:
      'Enter your home page and get a ready-to-upload sitemap.xml: the site is crawled link by link (up to 500 pages), pages blocked by robots.txt, marked noindex or pointing to another canonical URL are left out, and optional lastmod, changefreq and priority values are added.',
    type: 'NETWORK',
    mode: 'SERVER',
    processorConfig: {
      ...audit,
      inputLabel: 'Website (home page)',
      runLabel: 'Generate sitemap',
      downloadExtension: 'xml',
      loadingNote: 'Crawling your site page by page - up to about a minute for big sites',
      options: [
        select('maxPages', 'Maximum pages', [['100', '100 pages'], ['50', '50 pages'], ['250', '250 pages'], ['500', '500 pages']]),
        select('lastmod', 'Last modified date', [['server', 'From the server (when it says)'], ['today', 'Today\'s date'], ['none', 'Leave out']]),
        select('changefreq', 'Change frequency', [['none', 'Leave out (recommended)'], ['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['yearly', 'Yearly']]),
        checkbox('priority', 'Add priority by depth (home page 1.0)'),
        checkbox('respectRobots', 'Follow robots.txt rules', true),
      ],
    },
    guide: {
      howItWorks: [
        'Starting from your home page, our server reads each page, collects the links to other pages on the same site and visits them in turn - closest pages first.',
        'Pages that are blocked by robots.txt, marked noindex, redirect elsewhere, return an error or point to a different canonical URL are skipped, so the sitemap only lists pages you want indexed.',
        'Tracking parameters (utm_*, fbclid...) are removed and every address is listed once. Images, PDFs and other files are not included.',
        'The result is a standard sitemap.xml (sitemaps.org protocol) you can download, upload to your site\'s root folder and submit to Google Search Console and Bing Webmaster Tools.',
      ],
      requirements: ['A public website whose pages link to each other with normal <a href> links.', 'Up to 500 pages per run - bigger sites should use a sitemap plugin or their CMS\'s built-in sitemap.'],
      tips: [
        'After uploading, add "Sitemap: https://yoursite.com/sitemap.xml" to robots.txt so every search engine finds it.',
        'Google ignores changefreq and priority, so leaving them out keeps the file clean. An accurate lastmod does help.',
        'Pages missing from the result are not linked from anywhere - consider linking them from a menu or related pages.',
        'WordPress, Shopify, Wix and most other platforms already create a sitemap automatically (often /sitemap.xml or /sitemap_index.xml) - check before uploading one.',
      ],
      limitations: [
        'Links created only by JavaScript (some single-page apps) cannot be followed.',
        'The crawl stops at your page limit or after about a minute, whichever comes first.',
        'Password-protected pages and pages only reachable through forms or search are not found.',
      ],
      privacy: 'Your website address is sent to our server, which crawls the public pages politely (a few at a time, honouring robots.txt crawl delays). Nothing is stored.',
      examples: [
        { label: 'htmx.org (50 pages)', input: { target: 'https://htmx.org', maxPages: '50' } },
        { label: 'example.com', input: { target: 'https://example.com' } },
      ],
    },
    faqs: [
      { q: 'What is an XML sitemap?', a: 'A file listing the pages of your site that you want search engines to know about. It helps them find new and deep pages faster, especially on new sites with few links.' },
      { q: 'Where do I put sitemap.xml?', a: 'In the root folder of your website, so it opens at https://yoursite.com/sitemap.xml. Then submit that address in Google Search Console under "Sitemaps".' },
      { q: 'Why are some of my pages missing?', a: 'They were not linked from the pages we crawled, were blocked by robots.txt or noindex, redirected, or the page limit was reached. The table shows why each skipped URL was left out.' },
      { q: 'How often should I update my sitemap?', a: 'Whenever you add or remove pages. If your site changes often, use a plugin or your CMS so the sitemap updates itself.' },
    ],
  },
  {
    name: 'Open Graph Generator',
    slug: 'open-graph-generator',
    shortDesc: 'Create Open Graph and Twitter Card tags with a live preview',
    longDesc:
      'Write the meta tags that control how your page looks when shared on Facebook, LinkedIn, WhatsApp, Slack, Discord and X: title, description, image, type and more - with checks, article and product extras, and a preview of the shared card.',
    type: 'TEXT',
    processorConfig: {
      module: 'seo',
      noTextInput: true,
      runLabel: 'Generate tags',
      outputLabel: 'Open Graph tags',
      downloadExtension: 'html',
      previewHtml: true,
      previewHeight: 640,
      options: [
        field('title', 'Title (og:title)', 'text', { placeholder: 'The 10 best hiking trails in Wales' }),
        field('description', 'Description', 'textarea', { placeholder: 'Our pick of the most beautiful walks, from easy coastal paths to Snowdon.' }),
        field('url', 'Page URL', 'text', { placeholder: 'https://example.com/hiking-wales' }),
        field('image', 'Image URL (1200 × 630)', 'text', { placeholder: 'https://example.com/images/share.jpg' }),
        field('imageAlt', 'Image description (alt)', 'text'),
        field('imageWidth', 'Image width (px)', 'number'),
        field('imageHeight', 'Image height (px)', 'number'),
        field('siteName', 'Site name', 'text', { placeholder: 'Example Travel' }),
        select('type', 'Type', [['website', 'Website / page'], ['article', 'Article / blog post'], ['product', 'Product'], ['profile', 'Profile'], ['book', 'Book'], ['video.other', 'Video']]),
        field('locale', 'Locale', 'text', { default: 'en_US' }),
        when(field('author', 'Author', 'text'), 'type', 'article'),
        when(field('publishedTime', 'Published (e.g. 2026-05-01T09:00:00Z)', 'text'), 'type', 'article'),
        when(field('section', 'Section / category', 'text'), 'type', 'article'),
        when(field('price', 'Price', 'text', { placeholder: '19.99' }), 'type', 'product'),
        when(field('currency', 'Currency', 'text', { placeholder: 'USD' }), 'type', 'product'),
        select('twitter', 'X (Twitter) card', [['summary_large_image', 'Large image'], ['summary', 'Small square image'], ['none', 'Leave out']]),
        when(field('twitterSite', 'X handle of the site', 'text', { placeholder: '@example' }), 'twitter', 'summary_large_image', 'summary'),
      ],
    },
    guide: {
      howItWorks: [
        'Open Graph is a set of <meta property="og:..."> tags, created by Facebook, that nearly every app now reads when someone shares a link.',
        'Fill in the fields and the tags are written for you, with special characters escaped so the HTML stays valid.',
        'Each important tag is checked (length, absolute https image URL, recommended 1200 × 630 size), and a preview shows roughly how the link card will look on Facebook, LinkedIn and X.',
        'Copy the tags into the <head> of your page - or into your CMS\'s "social" or "custom head" settings.',
      ],
      requirements: ['The page title and URL, ideally a share image hosted online (an absolute https:// address).'],
      tips: [
        'Make the image 1200 × 630 px and keep important text in the centre - some apps crop the edges or show it square.',
        'Write the title for people in a feed: it can be catchier than your SEO title.',
        'After publishing, check the real result with our Open Graph Checker, or Facebook\'s Sharing Debugger (which also refreshes Facebook\'s cache).',
      ],
      limitations: ['The preview is an approximation - each app draws cards slightly differently and may change its design.', 'Apps cache link previews; changes can take a while to show for links already shared.'],
      privacy: 'The tags are generated in your browser. The preview loads your image from its own address.',
      examples: [
        {
          label: 'Blog article',
          input: {
            title: 'How to choose a strong password',
            description: 'Long passphrases beat complex short passwords. Here is how to create one you can remember.',
            url: 'https://example.com/blog/strong-passwords',
            image: 'https://images.unsplash.com/photo-1563013544-824ae1b704d3?auto=format&fit=crop&w=1200&h=630&q=80',
            imageAlt: 'A padlock on a laptop keyboard',
            imageWidth: 1200,
            imageHeight: 630,
            siteName: 'Example Blog',
            type: 'article',
            author: 'Jane Smith',
            publishedTime: '2026-05-01T09:00:00Z',
            twitterSite: '@example',
          },
        },
        { label: 'Product, small card', input: { title: 'Canvas tote bag', description: 'Sturdy organic cotton tote with an inside pocket.', url: 'https://shop.example.com/tote', type: 'product', price: '24.00', currency: 'EUR', twitter: 'summary' } },
      ],
    },
    faqs: [
      { q: 'What are Open Graph tags?', a: 'Meta tags in a page\'s HTML that tell Facebook, LinkedIn, WhatsApp, Slack and others which title, description and image to show when the page is shared.' },
      { q: 'What size should an Open Graph image be?', a: '1200 × 630 pixels (a 1.91:1 ratio), under 5 MB, as JPG or PNG. Use at least 600 × 315 or apps may show a small thumbnail instead.' },
      { q: 'Do I need separate Twitter tags?', a: 'Only twitter:card. X reads og:title, og:description and og:image when its own tags are missing - this generator adds just the card type and, optionally, your handle.' },
      { q: 'Why does Facebook still show my old image?', a: 'Facebook caches previews. Paste your URL into Facebook\'s Sharing Debugger and click "Scrape again".' },
    ],
  },
];

export const isItDownTool: CatalogTool = {
  name: 'Is It Down Right Now?',
  slug: 'is-it-down',
  shortDesc: 'Check if a website is down for everyone or just for you',
  longDesc: 'Find out whether a website is really down: our server checks it from outside your network, twice if needed, and tells you if it is up, returning errors, not responding or has a broken domain - with tips for both cases.',
  type: 'NETWORK',
  mode: 'SERVER',
  processorConfig: { module: 'audit', hideText: false, textFirst: true, inputLabel: 'Website', placeholder: 'example.com', runLabel: 'Is it down?' },
  guide: {
    howItWorks: [
      'First the domain name is looked up. If it has no DNS records, the site is down for everyone (or the name is misspelled).',
      'Then our server requests the home page (following redirects) with a 12-second timeout, and tries a second time if the first attempt fails.',
      'A normal answer means the site is up and the problem is probably on your side; a 5xx error means the server is failing; no answer at all means it is down or blocking visitors.',
    ],
    requirements: ['A website address or domain name, like youtube.com.'],
    tips: [
      'Up for us but not for you? Try a private window, another browser, mobile data instead of Wi-Fi, or flushing your DNS cache.',
      'Sites can be blocked by a school, office or country firewall even when they are up.',
      'For an ongoing problem, check the service\'s official status page or social media account.',
    ],
    limitations: ['We check from one location. A site can be down in one region and up in another.', 'Some sites block automated checks and may look down here while working in browsers.'],
    privacy: 'The address is sent to our server to make the check. Nothing is stored.',
    examples: [
      { label: 'github.com', input: { target: 'github.com' } },
      { label: 'A domain that does not exist', input: { target: 'this-site-does-not-exist-12345.com' } },
    ],
  },
  faqs: [
    { q: 'How do I know if a website is down for everyone?', a: 'Check it here. Our server tries from outside your network - if it loads for us, the site is up and the problem is between you and the site.' },
    { q: 'Why does a site load here but not for me?', a: 'Common causes are an old DNS entry on your device, a browser extension, your Wi-Fi network or router, or a firewall at work, school or in your country.' },
    { q: 'What does a 503 error mean?', a: 'The server is temporarily unavailable - usually overloaded or under maintenance. Try again in a few minutes.' },
  ],
};

export const speedTestTool: CatalogTool = {
  name: 'Internet Speed Test',
  slug: 'internet-speed-test',
  shortDesc: 'Test your download speed, upload speed and ping',
  longDesc: 'Check your internet connection in about 20 seconds: download and upload speed in Mbps, ping and jitter, with what your speed is good for and a history of your recent results. No app, no ads.',
  type: 'NETWORK',
  featured: true,
  processorConfig: { widget: 'speed-test' },
  guide: {
    howItWorks: [
      'Ping: your browser sends a dozen tiny requests to our server and measures the round-trip time; the middle value is your ping and the variation between them is jitter.',
      'Download: four parallel connections download random data for about 8 seconds, growing the file size as your connection speeds up. The first second is ignored while the connection warms up.',
      'Upload: three connections send random data to our server (which reads and discards it) for about 7 seconds.',
      'Speeds are megabits per second (Mbps). Random data is used so nothing along the way can compress it and make the result look faster.',
    ],
    requirements: ['A modern browser. Close downloads, video streams and other tabs for an accurate result.', 'On fast connections a test can use a few hundred MB of data - keep that in mind on a capped mobile plan.'],
    tips: [
      'Test with a cable instead of Wi-Fi to see whether Wi-Fi is the bottleneck.',
      'Run the test at different times of day - evenings are often slower when everyone is online.',
      'Your result is lower than your plan? Restart the router, then contact your provider with several test results.',
      '25 Mbps per person is plenty for 4K streaming; video calls need about 3 Mbps up and down.',
    ],
    limitations: [
      'This measures the speed between you and our server. Speeds to other websites, or results from speed tests with servers near you, can differ.',
      'Very fast connections (over about 500 Mbps) may be limited by your device, browser or our server rather than your line.',
    ],
    privacy: 'Only random test data is exchanged; nothing you send is stored. Your results are kept in this browser only.',
  },
  faqs: [
    { q: 'What is a good internet speed?', a: 'For one person, 10-25 Mbps download handles HD/4K streaming and video calls. Families and home offices benefit from 100 Mbps or more. Upload matters for video calls and backups - 5-10 Mbps is comfortable.' },
    { q: 'What is ping?', a: 'The time for a message to reach the server and come back, in milliseconds. Under 30 ms is excellent for gaming; over 150 ms makes calls and games feel laggy.' },
    { q: 'Why is my Wi-Fi slower than my plan?', a: 'Walls, distance from the router, older devices and neighbours\' networks all reduce Wi-Fi speed. Test next to the router or with a cable to compare.' },
    { q: 'Does the test use my data allowance?', a: 'Yes. On a fast connection one test can transfer a few hundred MB, because it downloads as much as it can in 8 seconds.' },
  ],
};

export const speechToTextTool: CatalogTool = {
  name: 'Speech to Text',
  slug: 'speech-to-text',
  shortDesc: 'Type with your voice - free online dictation in 30+ languages',
  longDesc: 'Speak and watch your words appear as text, using your browser\'s built-in speech recognition. Supports 30+ languages and spoken punctuation in English ("comma", "full stop", "new line"). Edit, copy or download the transcript.',
  type: 'TEXT',
  featured: true,
  processorConfig: { widget: 'speech-to-text' },
  guide: {
    howItWorks: [
      'Your browser listens through the microphone (after asking your permission) and converts speech to text with its built-in speech recognition.',
      'Words appear in grey while you are still speaking and are added to the transcript once a phrase is finished. Listening restarts automatically after pauses until you press stop.',
      'In English you can say "comma", "full stop", "question mark", "new line" or "new paragraph" and the symbol is typed for you; sentences start with a capital letter.',
      'The transcript is kept in this browser, so you can come back to it, edit it, copy it or download it as a text file.',
    ],
    requirements: [
      'Google Chrome, Microsoft Edge or Safari (Mac, iPhone, iPad). Firefox does not support speech recognition yet.',
      'A microphone, permission to use it, and in Chrome and Edge an internet connection.',
    ],
    tips: ['Use a headset or speak close to the microphone in a quiet room for the best accuracy.', 'Speak in full phrases at a normal pace - pausing mid-sentence can split it awkwardly.', 'Choose the exact language and accent (e.g. English (India)) to improve recognition.'],
    limitations: [
      'Accuracy depends on your browser\'s engine, your microphone and background noise; names and technical terms are often misheard.',
      'Spoken punctuation works in English only. There is no speaker labelling or uploading of audio files.',
    ],
    privacy:
      'Nothing is sent to our server. However, Chrome and Edge send your voice to Google or Microsoft to be recognised (Safari can recognise speech on the device), under their privacy policies. Avoid dictating passwords or very sensitive information.',
  },
  faqs: [
    { q: 'Is this speech to text free?', a: 'Yes - there is no limit on time or words, and no account is needed.' },
    { q: 'Why does it say my browser is not supported?', a: 'Speech recognition is built into Chrome, Edge and Safari but not Firefox. Open the page in one of those browsers.' },
    { q: 'How do I allow microphone access?', a: 'When the browser asks, choose Allow. If you blocked it earlier, click the microphone or lock icon in the address bar, set Microphone to Allow, and reload the page.' },
    { q: 'Can I transcribe an audio file?', a: 'Not with this tool - it listens to your microphone live. Playing a recording near the microphone can work in a quiet room, but the quality will be lower.' },
  ],
};

export const urlShortenerTool: CatalogTool = {
  name: 'URL Shortener',
  slug: 'url-shortener',
  shortDesc: 'Turn long links into short ones, with a custom alias and QR code',
  longDesc:
    'Make a long web address short and easy to share: paste it, optionally choose your own alias (like /s/summer-sale), and get a short link plus a QR code. Click counts show how often your link was used. Free, no sign-up. Password protection, expiry dates and custom domains are coming in Pro.',
  type: 'NETWORK',
  featured: true,
  processorConfig: { widget: 'url-shortener' },
  guide: {
    howItWorks: [
      'Your long link is checked (a real http/https address on the public internet - not a private network, and not another link shortener) and stored on our server under a random 7-character code or the alias you choose.',
      'The short link points to our site: when someone opens it, the click is counted and their browser is sent straight on to the original address.',
      'A QR code for the short link is drawn in your browser, ready to download for posters, menus and packaging.',
      'Your recent links are listed in this browser, with an "Update clicks" button to see how often each was opened.',
    ],
    requirements: ['A full web address, like https://example.com/page (https:// is added if you leave it out).'],
    tips: [
      'Use a custom alias that says what the link is (/s/spring-menu) - people trust links they can read.',
      'Short links are perfect for printed material, SMS, social bios and anywhere a long address would be cut off or mistyped.',
      'Print the QR code at least 2 × 2 cm (about 1 inch) so phones can scan it easily.',
      'Track a campaign by adding utm_ parameters to the long link before shortening it.',
    ],
    limitations: [
      'Links cannot be edited or deleted after creating them - make a new one instead.',
      'Click counts are totals only; we do not track who clicked, where from, or on which device.',
      'Links reported for spam, phishing or malware are disabled. Shortening a link to deceive people breaks our terms.',
      'Password protection, expiration dates and custom domains are Pro features that are not available yet.',
    ],
    privacy:
      'The long link and a one-way hash of your IP address (to prevent abuse) are stored on our server. People who open a short link are counted, but no personal information about them is stored.',
    examples: [
      { label: 'Wikipedia article', input: { url: 'https://en.wikipedia.org/wiki/URL_shortening' } },
      { label: 'With a custom alias', input: { url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Getting_started/Web_standards/How_the_web_works', alias: 'how-the-web-works' } },
    ],
  },
  faqs: [
    { q: 'Is this URL shortener free?', a: 'Yes. Shortening links, custom aliases, QR codes and click counts are free with no account. Pro features (password protection, expiry dates and custom domains) are coming later.' },
    { q: 'Do short links expire?', a: 'No - free links keep working. Links are only disabled if they are reported and found to be harmful.' },
    { q: 'Can I change where a short link goes?', a: 'Not at the moment. Create a new short link for the new address.' },
    { q: 'Why can I not shorten a bit.ly or TinyURL link?', a: 'Chains of short links hide where a link really goes, which is how scams spread. Shorten the original, full address instead.' },
    { q: 'How do I report a harmful short link?', a: 'Use the contact form and choose "Report a harmful short link". Include the short address; we check reports and disable abusive links.' },
  ],
};

export const onlineNotepadTool: CatalogTool = {
  name: 'Online Notepad',
  slug: 'online-notepad',
  shortDesc: 'A free notepad in your browser - many notes, autosave, find & replace',
  longDesc:
    'Write plain-text notes that save automatically in your browser: keep as many notes as you like, search and sort them, open and save .txt files, find & replace, insert the date, special characters or emoji, and switch word wrap, font and spellcheck - with familiar menus and keyboard shortcuts, like Windows Notepad.',
  type: 'TEXT',
  featured: true,
  processorConfig: { widget: 'online-notepad' },
  guide: {
    howItWorks: [
      'Everything you type is saved in your browser\'s local storage a moment after you stop typing - there is no account and nothing is uploaded.',
      'Notes are listed in the sidebar with their title (or first line), a preview and when they were last edited. Search looks through titles and text; sort by last edited, newest or title.',
      'The File menu opens .txt (and other text) files as new notes, saves a note as a .txt file, exports every note as a ZIP, and prints. The Edit menu has undo, redo, cut, copy, select all and find & replace with match case and whole word.',
      'Insert the current date and time (F5, as in Windows Notepad), special characters or emoji; switch word wrap, font, text size, spellcheck, the status bar (line, column, words, characters) and full screen.',
    ],
    requirements: ['Any modern browser. Notes stay on the device and browser where you wrote them.', 'Browsers allow about 5 MB of storage per site - plenty for thousands of pages of text.'],
    tips: [
      'Press Ctrl/⌘ + S to download the current note as a .txt file, and use File → Export all notes (ZIP) now and then as a backup.',
      'Private/incognito windows delete their storage when closed - use a normal window for notes you want to keep.',
      'Open several .txt files at once with Ctrl/⌘ + O: each becomes its own note.',
      'Turn word wrap off to keep long lines (code, CSV, logs) on one line and scroll sideways.',
    ],
    limitations: [
      'Plain text only - for headings, bold and lists, use the Online Text Editor.',
      'Notes do not sync between devices or browsers, and clearing your browser data deletes them.',
      'Files over 2 MB, and binary files such as Word documents, cannot be opened.',
    ],
    privacy: 'Your notes never leave your device: they are stored only in this browser\'s local storage and are not sent to our server.',
    examples: [
      {
        label: 'Shopping list',
        input: { title: 'Weekend shopping', content: 'Groceries\n- Milk\n- Eggs\n- Bread\n- Tomatoes\n\nHardware store\n- Light bulbs (E27, warm white)\n- Picture hooks' },
      },
      {
        label: 'Meeting notes',
        input: { title: 'Team meeting', content: 'Attendees: Priya, Tom, Ana\n\nDecisions\n1. Launch the notepad tool next week.\n2. Ana writes the guide.\n\nTo do\n- Tom: test on mobile\n- Priya: check dark mode' },
      },
    ],
  },
  faqs: [
    { q: 'Are my notes saved?', a: 'Yes, automatically, in this browser on this device. They are still there when you come back - unless you clear your browsing data or use a private window.' },
    { q: 'Can other people see my notes?', a: 'No. Notes are stored only in your browser and are never sent to our server.' },
    { q: 'How do I move my notes to another computer?', a: 'Use File → Export all notes (ZIP), copy the ZIP to the other computer, unzip it, and open the .txt files with File → Open.' },
    { q: 'What is the difference from the Online Text Editor?', a: 'The notepad is plain text with many notes, like Windows Notepad. The Online Text Editor is a single formatted document (headings, bold, lists) that exports to Word, HTML or Markdown.' },
  ],
};
