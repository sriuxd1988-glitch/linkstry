/**
 * Search titles and descriptions for category pages and the site's list pages, written around what people search
 * for in each area. The layout adds " | Site name" to titles. `{count}` becomes the number of published tools.
 */

export const CATEGORY_SEO: Record<string, { title: string; description: string }> = {
  calculators: {
    title: 'Free Calculators Online – EMI, SIP, GST, BMI',
    description: '{count} free online calculators for India: EMI, SIP, FD, GST, income tax, BMI, age and percentage, with step-by-step working and charts. No sign-up.',
  },
  'image-tools': {
    title: 'Free Image Tools – Compress, Resize, Convert',
    description: '{count} free image tools: compress to 20KB or 50KB, resize, crop, convert JPG, PNG and WebP, and make QR codes. They work in your browser, so nothing is uploaded.',
  },
  'pdf-tools': {
    title: 'Free PDF Tools – Merge, Split, Compress PDF',
    description: 'Merge, split, compress, rotate and convert PDF files for free. It all happens in your browser, so your documents are never uploaded. No sign-up, no watermark.',
  },
  'code-data-converters': {
    title: 'JSON Formatter & Code Converters – Free Online',
    description: '{count} free developer tools: JSON formatter and validator, CSV, XML and TSV converters, HTML, CSS and JS minifiers and beautifiers. Private, in your browser.',
  },
  'encoding-text-unicode': {
    title: 'Free Encoders & Decoders – Base64, URL, Hex',
    description: '{count} free encoding tools: Base64, URL, HTML entities, binary, hex, ASCII and Unicode converters, plus speech to text and an online notepad. No sign-up.',
  },
  'developer-security': {
    title: 'Free Text Tools – Word Counter, Case Converter',
    description: '{count} free text tools: word counter, case converter, text compare, duplicate line remover, lorem ipsum generator and more. Instant, in your browser.',
  },
  'security-hashing': {
    title: 'Free Password Generator, Hash & UUID Tools',
    description: 'Generate strong passwords, MD5, SHA-256 and bcrypt hashes and UUIDs, and test password strength. Free and private: everything happens in your browser.',
  },
  'unit-converters': {
    title: 'Free Unit Converters – Length, Weight & More',
    description: '{count} free unit converters: length, weight, temperature, area, volume, speed, data storage, time and more. Instant, accurate results on any device.',
  },
  'network-dns-ip': {
    title: 'Free Network Tools – DNS Lookup, IP & Speed Test',
    description: 'Free network tools: DNS lookup, MX lookup, what is my IP, ping, open port checker, subnet calculator and internet speed test. Results in seconds, no sign-up.',
  },
  'url-domains': {
    title: 'Free Domain Tools – WHOIS, SSL, URL Checker',
    description: 'Free domain and URL tools: WHOIS lookup, SSL checker, domain age, redirect checker, HTTP status, URL shortener and "is it down" checker. No sign-up.',
  },
  'seo-web-generators': {
    title: 'Free SEO Tools – Meta Tags, Sitemap, Robots.txt',
    description: '{count} free SEO tools: meta tag and Open Graph generators, XML sitemap and robots.txt generators, SEO score, page speed test and policy generators.',
  },
  'fun-utilities': {
    title: 'Free Online Utilities – Timer, World Clock & More',
    description: 'Free everyday tools: stopwatch, countdown timer, world clock, currency converter, dice roller, coin flip, fancy text and a YouTube thumbnail downloader.',
  },
};

export const LIST_SEO = {
  tools: {
    title: 'All Free Online Tools – Calculators & Converters',
    description: 'Browse {count} free online tools in one place: EMI and SIP calculators, image compressor, PDF merger, JSON formatter, unit converters and more. No sign-up.',
  },
  categories: {
    title: 'Tool Categories – Calculators, PDF & Image Tools',
    description: 'Find the right free tool fast: calculators, image tools, PDF tools, developer and text tools, converters, SEO and network tools, sorted into {count} categories.',
  },
  blog: {
    title: 'Tool Guides & How-tos With Worked Examples',
    description: 'Step-by-step guides for every tool: how each calculator and converter works, the formulas, worked examples, tips and FAQs. Free and easy to follow.',
  },
} as const;

export const fill = (text: string, count: number) => text.replaceAll('{count}', String(count));
