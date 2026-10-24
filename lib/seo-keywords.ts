/**
 * Search-engine titles, descriptions and keywords for tool pages.
 *
 * Every tool gets a title and description written for how people search: the tool's name (its main keyword) plus the
 * words searchers add - "free", "online", "India" for rupee calculators, "no upload" for tools that run in the browser.
 * The most-searched tools also list the other names people search for them by (ALIASES), shown on the page as
 * "Also known as". Titles and descriptions set on the tool's SEO tab in the admin always take priority.
 * Client-safe, so the admin tool editor can show the same suggestions.
 */

export interface SeoToolInput {
  slug: string;
  name: string;
  shortDesc: string;
  categorySlug: string;
  mode?: string;
  processorConfig?: Record<string, unknown>;
}

/** Other names people search for, for the most-searched tools (no stuffing: only real, different phrasings) */
export const ALIASES: Record<string, string[]> = {
  // Loans and EMIs
  'loan-emi-calculator': ['EMI calculator', 'loan calculator', 'monthly instalment calculator'],
  'home-loan-emi-calculator': ['housing loan EMI calculator', 'home loan calculator', 'mortgage calculator India'],
  'car-loan-emi-calculator': ['auto loan calculator', 'vehicle loan EMI calculator'],
  'personal-loan-emi-calculator': ['personal loan calculator', 'personal loan interest calculator'],
  'education-loan-calculator': ['student loan EMI calculator'],
  'loan-prepayment-calculator': ['home loan prepayment calculator', 'part payment calculator'],
  'loan-eligibility-calculator': ['home loan eligibility calculator'],
  // Investments and savings
  'sip-calculator': ['mutual fund SIP calculator', 'SIP return calculator', 'systematic investment plan calculator'],
  'step-up-sip-calculator': ['top-up SIP calculator', 'increasing SIP calculator'],
  'lumpsum-calculator': ['one-time investment calculator', 'mutual fund lumpsum calculator'],
  'swp-calculator': ['systematic withdrawal plan calculator'],
  'mutual-fund-returns-calculator': ['mutual fund calculator'],
  'cagr-calculator': ['compound annual growth rate calculator'],
  'xirr-calculator': ['XIRR calculator for SIP'],
  'fd-calculator': ['fixed deposit calculator', 'FD interest calculator'],
  'rd-calculator': ['recurring deposit calculator'],
  'ppf-calculator': ['public provident fund calculator'],
  'epf-calculator': ['PF calculator', 'provident fund calculator'],
  'nps-calculator': ['National Pension System calculator'],
  'ssy-calculator': ['Sukanya Samriddhi Yojana calculator'],
  'apy-calculator': ['Atal Pension Yojana calculator'],
  'interest-calculator': ['compound interest calculator', 'simple interest calculator'],
  'inflation-calculator': ['future value of money calculator'],
  'retirement-calculator': ['retirement planning calculator', 'pension calculator'],
  'fire-calculator': ['financial independence calculator'],
  'stock-average-calculator': ['share average price calculator'],
  'brokerage-calculator': ['Zerodha brokerage calculator', 'trading charges calculator'],
  // Tax and salary
  'gst-calculator': ['GST inclusive and exclusive calculator', 'reverse GST calculator'],
  'income-tax-calculator': ['tax calculator India', 'old vs new tax regime calculator'],
  'hra-calculator': ['HRA exemption calculator'],
  'salary-calculator': ['in-hand salary calculator', 'CTC to take-home calculator'],
  'gratuity-calculator': ['gratuity calculation'],
  'tds-calculator': ['TDS on salary calculator'],
  'capital-gains-tax-calculator': ['LTCG STCG calculator'],
  // Everyday maths
  'percentage-calculator': ['percent calculator', 'percentage increase calculator'],
  'discount-calculator': ['sale price calculator', 'percent off calculator'],
  'scientific-calculator': ['online calculator', 'calculator with trig functions'],
  'age-calculator': ['date of birth calculator', 'how old am I'],
  'between-dates-calculator': ['date difference calculator', 'days between dates'],
  'cgpa-calculator': ['CGPA to percentage calculator'],
  'gpa-calculator': ['grade point average calculator'],
  'marks-percentage-calculator': ['marks to percentage calculator'],
  'profit-calculator': ['profit margin calculator'],
  'tip-calculator': ['tip and split calculator'],
  'split-bill-calculator': ['bill splitter'],
  'currency-converter': ['exchange rate converter', 'USD to INR converter'],
  'number-to-words': ['amount in words converter', 'number to words in English'],
  // Health
  'bmi-calculator': ['body mass index calculator', 'BMI calculator for men and women'],
  'bmr-calculator': ['basal metabolic rate calculator'],
  'calorie-calculator': ['daily calorie calculator', 'TDEE calculator'],
  'body-fat-calculator': ['body fat percentage calculator'],
  'ideal-weight-calculator': ['ideal body weight calculator'],
  'due-date-calculator': ['pregnancy due date calculator', 'EDD calculator'],
  'ovulation-calculator': ['fertile days calculator'],
  'period-calculator': ['menstrual cycle calculator'],
  // Home and everyday
  'square-footage-calculator': ['sq ft calculator', 'area in square feet'],
  'concrete-calculator': ['cement sand aggregate calculator'],
  'tile-calculator': ['tiles calculator', 'floor tile calculator'],
  'ac-tonnage-calculator': ['AC size calculator', 'what size AC do I need'],
  'electricity-bill-calculator': ['electricity bill calculation', 'unit consumption calculator'],
  // Images and PDFs
  'image-compressor': ['compress image online', 'reduce image size', 'photo compressor'],
  'image-resizer': ['resize image online', 'photo resizer'],
  'compress-image-to-20kb': ['reduce photo size to 20KB', 'compress JPEG to 20KB'],
  'compress-image-to-50kb': ['reduce photo size to 50KB', 'compress JPEG to 50KB'],
  'compress-image-to-100kb': ['reduce photo size to 100KB', 'compress JPEG to 100KB'],
  'compress-image-to-200kb': ['reduce photo size to 200KB'],
  'compress-image-to-1mb': ['reduce photo size to 1MB'],
  'png-to-jpg': ['PNG to JPEG converter'],
  'jpg-to-png': ['JPEG to PNG converter'],
  'webp-to-jpg': ['WebP to JPEG converter'],
  'image-ocr': ['image to text converter', 'extract text from image'],
  'image-cropper': ['crop image online'],
  'qr-code-generator': ['QR code maker', 'free QR code generator'],
  'reverse-image-search': ['search by image'],
  'video-to-gif': ['MP4 to GIF converter'],
  'favicon-generator': ['favicon maker', 'ICO generator'],
  'meme-generator': ['meme maker'],
  'youtube-thumbnail-downloader': ['download YouTube thumbnail'],
  'merge-pdf': ['combine PDF files', 'PDF merger'],
  'compress-pdf': ['reduce PDF size', 'PDF compressor'],
  'split-pdf': ['PDF splitter'],
  'jpg-to-pdf': ['image to PDF converter'],
  'pdf-to-jpg': ['PDF to image converter'],
  'pdf-to-text': ['extract text from PDF'],
  // Developer and text
  'json-beautifier-validator': ['JSON formatter', 'JSON pretty print'],
  'json-beautifier': ['JSON formatter online'],
  'json-validator': ['JSON lint', 'JSON checker'],
  'base64-encode-decode': ['Base64 encoder', 'Base64 decoder'],
  'url-encoder-decoder': ['URL encode online', 'percent encoding'],
  'timestamp-converter': ['Unix timestamp converter', 'epoch converter'],
  'rgb-to-hex': ['color code converter'],
  'random-password-generator': ['strong password generator', 'secure password generator'],
  'hash-generator': ['SHA256 hash generator', 'checksum generator'],
  'md5-generator': ['MD5 hash generator', 'MD5 checksum'],
  'uuid-generator': ['GUID generator', 'UUID v4 generator'],
  'word-count': ['word counter', 'character counter'],
  'case-converter': ['uppercase to lowercase converter', 'text case changer'],
  'lorem-ipsum-generator': ['placeholder text generator', 'dummy text generator'],
  'text-compare': ['diff checker', 'compare text online'],
  'speech-to-text': ['voice to text', 'online dictation'],
  'online-notepad': ['notepad online'],
  // Network and SEO
  'whats-my-ip': ['what is my IP address', 'my public IP'],
  'internet-speed-test': ['speed test', 'check internet speed'],
  'dns-lookup': ['DNS checker', 'check DNS records'],
  'ssl-checker': ['SSL certificate checker', 'check SSL expiry'],
  'domain-whois': ['WHOIS lookup', 'domain owner lookup'],
  'url-shortener': ['link shortener', 'short link generator'],
  'is-it-down': ['is the website down', 'down for everyone or just me'],
  'xml-sitemap-generator': ['sitemap generator'],
  'seo-tags-generator': ['meta tag generator'],
  'page-speed-test': ['website speed test'],
  'website-seo-score': ['SEO checker', 'SEO audit tool'],
  'privacy-policy-generator': ['free privacy policy template'],
  // Units and time
  'temperature-converter': ['Celsius to Fahrenheit converter'],
  'length-converter': ['cm to inches converter', 'feet to metres converter'],
  'weight-converter': ['kg to lbs converter'],
  'roman-numeral-converter': ['Roman numerals converter'],
  'world-clock': ['time zone converter'],
  'count-down-timer': ['online timer'],
  'stop-watch': ['online stopwatch'],
};

type Group = 'money' | 'calc' | 'units' | 'image' | 'pdf' | 'dev' | 'security' | 'web' | 'fun';

const MONEY_MODULES = ['finance', 'invest', 'tvm', 'market'];

/** Which kind of tool this is, for the wording of its title and description */
export function toolGroup(t: SeoToolInput): Group {
  const cfg = t.processorConfig ?? {};
  if (t.categorySlug === 'calculators') return cfg.currency || MONEY_MODULES.includes(String(cfg.module)) ? 'money' : 'calc';
  if (t.categorySlug === 'unit-converters') return 'units';
  if (t.categorySlug === 'image-tools') return 'image';
  if (t.categorySlug === 'pdf-tools') return 'pdf';
  if (t.categorySlug === 'security-hashing') return 'security';
  if (['network-dns-ip', 'url-domains', 'seo-web-generators'].includes(t.categorySlug)) return t.mode === 'SERVER' ? 'web' : 'dev';
  if (t.categorySlug === 'fun-utilities') return 'fun';
  return 'dev';
}

const runsInBrowser = (t: SeoToolInput) => t.mode !== 'SERVER';

/** Short selling points for the title, best first */
function titleHooks(t: SeoToolInput, g: Group): string[] {
  switch (g) {
    case 'money':
      return ['Free & Instant (India)', 'Free & Instant'];
    case 'calc':
      return ['Free, With Formula & Steps', 'Free & Instant'];
    case 'units':
      return ['Free Instant Conversion', 'Free & Instant'];
    case 'image':
      return runsInBrowser(t) ? ['Free, No Upload Needed', 'Free Online'] : ['Free Online'];
    case 'pdf':
      return ['Free, Private, No Upload', 'Free Online'];
    case 'security':
      return ['Free & Private, In Your Browser', 'Free & Private'];
    case 'web':
      return ['Free Online Check', 'Free Online'];
    default:
      return runsInBrowser(t) ? ['Free Online, No Sign-up', 'Free Online'] : ['Free Online'];
  }
}

/** Title length to aim for, before the " | Site name" the layout adds (Google shows about 60 characters) */
export const TITLE_MAX = 49;

/** The search title for a tool, without the site name */
export function seoTitle(t: SeoToolInput): string {
  const g = toolGroup(t);
  const name = t.name.trim();
  const free = /\bfree\b/i.test(name);
  const candidates = [...titleHooks(t, g).map((h) => `${name} – ${free ? h.replace(/^Free,?\s*(&\s*)?/i, '') : h}`), free ? name : `Free ${name} Online`, name];
  return candidates.find((c) => c.length <= TITLE_MAX && !/–\s*$/.test(c)) ?? name;
}

const BENEFIT: Record<Group, (t: SeoToolInput) => string> = {
  money: () => 'Free for India in ₹, with step-by-step working. No sign-up.',
  calc: () => 'Free and instant, with clear step-by-step results. No sign-up needed.',
  units: () => 'Free, instant and accurate on any device. No sign-up needed.',
  image: (t) => (runsInBrowser(t) ? 'Free, no sign-up, and it works in your browser, so your photos are never uploaded.' : 'Free, fast and no sign-up.'),
  pdf: () => 'Free and private: it works in your browser, so your files are never uploaded.',
  security: () => 'Free and private: everything happens in your browser, nothing is sent to us.',
  web: () => 'Free online, no sign-up, results in seconds.',
  dev: (t) => (runsInBrowser(t) ? 'Free, no sign-up, and it runs in your browser so your data stays private.' : 'Free online, no sign-up, results in seconds.'),
  fun: () => 'Free online, no sign-up, works on phone and desktop.',
};

/** Shortens to `max` characters at a word boundary, ending cleanly */
export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:–-]$/, '')}…`;
}

/** Closing sentences for descriptions that are still short, in the order they're tried */
const EXTRA: Record<Group, string[]> = {
  money: ['Plan with real numbers before you decide.', 'Works on any phone or computer.'],
  calc: ['Works on any phone, tablet or computer.', 'Bookmark it for next time.'],
  units: ['Covers every common unit.', 'Works on any phone or computer.'],
  image: ['Works on any phone or computer.', 'Download the result in one click.'],
  pdf: ['Works on any phone or computer.', 'Download the result in one click.'],
  security: ['Works on any phone or computer.'],
  web: ['Works on any phone or computer.', 'Clear, easy-to-read results.'],
  dev: ['Works on any phone or computer.', 'Copy the result in one click.'],
  fun: ['Bookmark it for next time.'],
};

/** The search description for a tool: what it does, why use it here, and another name it goes by. Aims for 120-160. */
export function seoDescription(t: SeoToolInput): string {
  const g = toolGroup(t);
  // Ends the tool's own sentence once (it may already end with . ! or ?)
  const base = /[.!?]$/.test(t.shortDesc.trim()) ? t.shortDesc.trim() : `${t.shortDesc.trim()}.`;
  let text = `${base} ${BENEFIT[g](t)}`;
  const alias = ALIASES[t.slug]?.[0];
  if (alias && text.length + alias.length + 14 <= 160) text += ` Also called ${alias}.`;
  for (const extra of EXTRA[g]) if (text.length < 120 && text.length + extra.length + 1 <= 160) text += ` ${extra}`;
  return clip(text, 160);
}

/** The main keyword and the other names to target, for the keywords tag and the admin SEO checker */
export function keywordsFor(t: SeoToolInput): { primary: string; secondary: string[] } {
  const primary = t.name.trim().toLowerCase();
  const g = toolGroup(t);
  const extra = g === 'money' ? [`${primary} india`] : [`${primary} online`, `free ${primary}`];
  return { primary, secondary: [...(ALIASES[t.slug] ?? []).map((a) => a.toLowerCase()), ...extra] };
}

/** schema.org application category for the tool's structured data */
export function applicationCategory(t: SeoToolInput): string {
  const g = toolGroup(t);
  if (g === 'money') return 'FinanceApplication';
  if (g === 'image' || g === 'pdf') return 'MultimediaApplication';
  if (g === 'dev' || g === 'web' || g === 'security') return 'DeveloperApplication';
  if (t.slug.includes('pregnancy') || ['bmi-calculator', 'bmr-calculator', 'calorie-calculator', 'due-date-calculator', 'ovulation-calculator'].includes(t.slug)) return 'HealthApplication';
  if (g === 'fun') return 'EntertainmentApplication';
  return 'UtilitiesApplication';
}
