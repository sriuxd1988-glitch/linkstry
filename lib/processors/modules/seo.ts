import { z } from 'zod';
import he from 'he';
import { defineProcessor, ProcessorMap, ToolError, text, bool, table } from '../define';

/**
 * SEO & website generators. Pure string building - safe in the browser and on the server.
 */

const str = (max = 500) => z.string().trim().max(max).optional().default('');
const esc = (s: string) => he.escape(s);
const lines = (s: string) => s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
const optionalInt = (min: number, max: number) =>
  z.preprocess((v) => (v === '' || v == null ? undefined : v), z.coerce.number().int().min(min).max(max).optional());

function optionalUrl(value: string, label: string): string {
  if (!value) return '';
  try {
    const url = new URL(value);
    if (!/^https?:$/.test(url.protocol)) throw new Error();
    return url.toString();
  } catch {
    throw new ToolError(`${label} must be a full URL starting with http:// or https://`, 'INVALID_URL');
  }
}

// ---------- Search snippet helpers ----------

/**
 * Rough width of text in Google's 20px Arial title font. Google cuts titles at about 600px,
 * so pixels predict truncation better than characters (WWW is much wider than iii).
 */
export function titlePixelWidth(s: string): number {
  let px = 0;
  for (const c of s) {
    if (/[ijlI.,;:!'|]/.test(c)) px += 5.6;
    else if (/[ frt()\[\]\-]/.test(c)) px += 6.7;
    else if (/[mwMW]/.test(c)) px += 16.7;
    else if (/[A-Z]/.test(c)) px += 13.3;
    else if (/[0-9a-z]/.test(c)) px += 11.1;
    else px += 12;
  }
  return Math.round(px);
}

type Check = [string, string, string];

function lengthCheck(label: string, value: string, ideal: [number, number], advice: string): Check {
  if (!value) return [label, '✗ Missing', advice];
  const n = value.length;
  if (n < ideal[0]) return [label, `⚠ ${n} chars - short`, `Aim for ${ideal[0]}-${ideal[1]} characters. ${advice}`];
  if (n > ideal[1]) return [label, `⚠ ${n} chars - may be cut off`, `Aim for ${ideal[0]}-${ideal[1]} characters.`];
  return [label, `✓ ${n} chars`, `Good length (${ideal[0]}-${ideal[1]}).`];
}

const PREVIEW_STYLE = `body{margin:0;padding:16px;font-family:Arial,Helvetica,sans-serif;background:#fff;color:#202124}
.label{font:600 11px system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#70757a;margin:0 0 8px}
.serp{max-width:600px;margin-bottom:24px}
.site{display:flex;align-items:center;gap:10px;margin-bottom:4px}
.fav{width:26px;height:26px;border-radius:50%;background:#e8eaed;display:grid;place-items:center;font-size:12px;color:#5f6368}
.name{font-size:14px;line-height:18px}.crumb{font-size:12px;color:#4d5156;line-height:16px}
.title{font-size:20px;line-height:26px;color:#1a0dab;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:600px}
.desc{font-size:14px;line-height:22px;color:#4d5156;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.card{max-width:500px;border:1px solid #cfd9de;border-radius:16px;overflow:hidden;font-family:system-ui,sans-serif}
.card.small{display:flex;max-width:500px}
.img{background:#e1e8ed center/cover no-repeat;aspect-ratio:1.91/1;display:grid;place-items:center;color:#8899a6;font-size:13px}
.card.small .img{width:130px;aspect-ratio:1/1;flex:none}
.body{padding:10px 12px;font-size:14px;line-height:19px}
.dom{color:#536471}.ct{color:#0f1419;font-weight:600;margin:2px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cd{color:#536471;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}`;

const imageBox = (url: string) =>
  url ? `<div class="img" style="background-image:url('${esc(url).replace(/'/g, '%27')}')"></div>` : '<div class="img">No image</div>';

function serpPreview(o: { title: string; description: string; url: string; siteName: string }) {
  let host = 'example.com', crumbs = '';
  try {
    const u = new URL(o.url);
    host = u.hostname.replace(/^www\./, '');
    crumbs = u.pathname.split('/').filter(Boolean).map((p) => ` › ${p}`).join('');
  } catch {
    // no canonical URL - show a placeholder domain
  }
  return `<p class="label">Google search result (approximate)</p>
<div class="serp"><div class="site"><div class="fav">${esc((o.siteName || host)[0]?.toUpperCase() ?? '?')}</div><div><div class="name">${esc(o.siteName || host)}</div><div class="crumb">https://${esc(host)}${esc(crumbs)}</div></div></div>
<div class="title">${esc(o.title)}</div>
<div class="desc">${o.description ? esc(o.description) : '<i>No description - Google will pick text from the page.</i>'}</div></div>`;
}

// ---------- Policy generators ----------

interface PolicyInput {
  company: string;
  website: string;
  email: string;
  country: string;
}

const date = () => new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

const DISCLAIMER =
  '> This document was generated from a template and is not legal advice. Have it reviewed by a qualified lawyer before relying on it.\n';

type PrivacyOptions = PolicyInput & {
  analytics: boolean;
  cookies: boolean;
  accounts: boolean;
  payments: boolean;
  newsletter: boolean;
  advertising: boolean;
  gdpr: boolean;
  ccpa: boolean;
  childrenSection: boolean;
};

function privacyPolicy(o: PrivacyOptions) {
  const collected = [
    o.accounts && '- **Account information** such as your name, email address and password when you register.',
    o.payments && '- **Payment information** processed by our payment provider. We do not store full card numbers.',
    o.newsletter && '- **Your email address** if you subscribe to our newsletter.',
    o.analytics && '- **Usage data** such as pages visited, browser type and approximate location, collected through analytics tools.',
    o.advertising && '- **Advertising data** such as cookie identifiers and the ads you see or click, collected by our advertising partners.',
    '- **Messages you send us**, for example through our contact details.',
  ].filter(Boolean);
  const section = (title: string, body: string, on = true) => (on ? `## ${title}\n\n${body}\n\n` : '');

  return `# Privacy Policy

${DISCLAIMER}
_Last updated: ${date()}_

This Privacy Policy explains how ${o.company} ("we", "us") collects, uses and protects your information when you use ${o.website}.

${section('Information we collect', collected.join('\n'))}${section(
    'How we use your information',
    `- To provide, operate and improve ${o.website}.
- To respond to your questions and requests.${o.accounts ? '\n- To manage your account.' : ''}${o.payments ? '\n- To process payments and prevent fraud.' : ''}${o.newsletter ? '\n- To send newsletters you have subscribed to. You can unsubscribe at any time.' : ''}${o.advertising ? '\n- To show advertising, which may be personalised to your interests.' : ''}
- To comply with legal obligations.`
  )}${section(
    'Cookies',
    `We use cookies and similar technologies to keep the site working${o.analytics ? ', to understand how it is used' : ''}${o.advertising ? ', to show and measure advertising' : ''} and to remember your preferences. You can control cookies through your browser settings${o.gdpr ? ' and our cookie banner' : ''}.`,
    o.cookies
  )}${section(
    'Advertising',
    'We work with advertising partners who may use cookies and similar technologies to show ads based on your visits to this and other websites. You can opt out of personalised advertising at https://www.aboutads.info/choices (US) or https://www.youronlinechoices.eu (EU), or through your device\'s advertising settings.',
    o.advertising
  )}${section(
    'Sharing your information',
    `We do not sell your personal information. We share it only with service providers who help us run ${o.website}${o.payments ? ' (such as our payment processor)' : ''}${o.analytics ? ', analytics providers' : ''}${o.advertising ? ', advertising partners' : ''}, when required by law, or to protect our rights.`
  )}${section('Data retention', 'We keep personal information only for as long as needed for the purposes described in this policy, or as required by law.')}${section(
    'Security',
    'We use reasonable technical and organisational measures to protect your information. No method of transmission or storage is completely secure, so we cannot guarantee absolute security.'
  )}${section(
    'Your rights',
    `Depending on where you live, you may have the right to access, correct, delete or export your personal information, and to object to or restrict certain processing. To exercise these rights, contact us at ${o.email}.`
  )}${section(
    'For visitors in the EU and UK (GDPR)',
    `${o.company} is the controller of your personal data. We process it on these legal bases:

- **Contract** - to provide services you ask for${o.accounts ? ', such as your account' : ''}.
- **Legitimate interests** - to run, secure and improve ${o.website}${o.analytics ? ' (including analytics, where permitted)' : ''}.
- **Consent** - ${o.cookies || o.newsletter || o.advertising ? `for non-essential cookies${o.newsletter ? ', newsletters' : ''}${o.advertising ? ' and personalised ads' : ''}` : 'where we ask for it'}. You can withdraw consent at any time.
- **Legal obligation** - where the law requires us to keep or share data.

You also have the right to lodge a complaint with your local data protection authority. If we transfer your data outside the EU/UK, we use appropriate safeguards such as Standard Contractual Clauses.`,
    o.gdpr
  )}${section(
    'For California residents (CCPA/CPRA)',
    `You have the right to know what personal information we collect, to delete it, to correct it, and to opt out of its "sale" or "sharing". ${o.advertising ? 'Personalised advertising may count as "sharing" under California law; you can opt out by contacting us or using a Global Privacy Control signal.' : 'We do not sell or share personal information as defined by California law.'} We will not discriminate against you for exercising these rights. To make a request, email ${o.email}.`,
    o.ccpa
  )}${section('Children', `${o.website} is not intended for children under 13 (or the minimum age in your country), and we do not knowingly collect their information.`, o.childrenSection)}${section(
    'Changes to this policy',
    'We may update this policy from time to time. We will post the new version on this page with an updated date.'
  )}## Contact us

${o.company}${o.country ? `, ${o.country}` : ''}
Email: ${o.email}
`;
}

type TermsOptions = PolicyInput & { accounts: boolean; payments: boolean; subscriptions: boolean; refundDays?: number; userContent: boolean; minimumAge?: number };

function termsOfService(o: TermsOptions) {
  let n = 0;
  const h = (title: string) => `## ${++n}. ${title}`;
  const block = (title: string, body: string, on = true) => (on ? `${h(title)}\n\n${body}\n\n` : '');
  return `# Terms of Service

${DISCLAIMER}
_Last updated: ${date()}_

These Terms of Service ("Terms") govern your use of ${o.website} operated by ${o.company} ("we", "us"). By using ${o.website}, you agree to these Terms. If you do not agree, do not use ${o.website}.

${block(
    'Using our service',
    `You may use ${o.website} only in compliance with these Terms and all applicable laws. You must not misuse the service, interfere with its operation, or try to access it in ways other than through the interface we provide.${o.minimumAge ? ` You must be at least ${o.minimumAge} years old to use ${o.website}.` : ''}`
  )}${block('Accounts', `You are responsible for keeping your account credentials secure and for all activity under your account. Tell us immediately at ${o.email} if you suspect unauthorised use.`, o.accounts)}${block(
    'Payments',
    `Paid features are billed in advance. Prices may change with notice.${o.subscriptions ? ' Subscriptions renew automatically at the end of each billing period until you cancel; you can cancel at any time and keep access until the end of the paid period.' : ''} ${o.refundDays ? `If you are not satisfied, you may request a full refund within ${o.refundDays} days of your first payment.` : 'Except where required by law, payments are non-refundable.'}`,
    o.payments
  )}${block(
    'Your content',
    'You keep ownership of content you submit. You grant us a licence to host and display it as needed to run the service. You are responsible for your content and must have the right to share it. We may remove content that breaks these Terms or the law.',
    o.userContent
  )}${block('Intellectual property', `${o.website} and its original content, features and design are owned by ${o.company} and protected by intellectual property laws.`)}${block(
    'Links to other websites',
    `${o.website} may link to websites we do not control. We are not responsible for their content or practices.`
  )}${block('Disclaimer', 'The service is provided "as is" and "as available", without warranties of any kind, express or implied.')}${block(
    'Limitation of liability',
    `To the maximum extent permitted by law, ${o.company} is not liable for any indirect, incidental, special or consequential damages arising from your use of ${o.website}.`
  )}${block('Termination', 'We may suspend or terminate your access at any time if you breach these Terms.')}${block(
    'Governing law',
    `These Terms are governed by the laws of ${o.country || 'the country in which we are established'}.`
  )}${block('Changes', 'We may revise these Terms. Continued use after changes means you accept the new Terms.')}${h('Contact')}

Questions about these Terms: ${o.email}
`;
}

/** Minimal Markdown to HTML for the documents generated above (headings, lists, quotes, bold, italics) */
export function policyToHtml(md: string): string {
  const inline = (s: string) =>
    esc(s)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|\s)_(.+?)_(?=\s|$)/g, '$1<em>$2</em>')
      .replace(/(https?:\/\/[^\s<]+[^\s<.,;)])/g, '<a href="$1">$1</a>');
  return md
    .trim()
    .split(/\n{2,}/)
    .map((block) => {
      const heading = block.match(/^(#{1,3}) (.+)$/);
      if (heading) return `<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`;
      const rows = block.split('\n');
      if (rows.every((r) => r.startsWith('- '))) return `<ul>\n${rows.map((r) => `  <li>${inline(r.slice(2))}</li>`).join('\n')}\n</ul>`;
      if (block.startsWith('> ')) return `<blockquote>${inline(rows.map((r) => r.replace(/^> ?/, '')).join(' '))}</blockquote>`;
      return `<p>${rows.map(inline).join('<br>\n')}</p>`;
    })
    .join('\n');
}

export const policyToText = (md: string) =>
  md
    .replace(/^#{1,3} /gm, '')
    .replace(/^> /gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/(^|\s)_(.+?)_(?=\s|$)/g, '$1$2');

const DOC_STYLE = 'body{font:15px/1.6 system-ui,sans-serif;color:#1f2937;max-width:720px;margin:0 auto;padding:20px}h1{font-size:26px}h2{font-size:18px;margin-top:24px}blockquote{margin:0;padding:8px 12px;background:#fef3c7;border-left:4px solid #f59e0b;font-size:13px}a{color:#4f46e5}';

function policyOutput(md: string, format: 'markdown' | 'html' | 'text', name: string) {
  const html = policyToHtml(md);
  const words = policyToText(md).split(/\s+/).filter(Boolean).length;
  const result = format === 'html' ? html : format === 'text' ? policyToText(md) : md;
  return {
    result,
    extension: format === 'html' ? 'html' : format === 'text' ? 'txt' : 'md',
    fileName: `${name}.${format === 'html' ? 'html' : format === 'text' ? 'txt' : 'md'}`,
    html: `<!doctype html><meta charset="utf-8"><style>${DOC_STYLE}</style>${html}`,
    stats: {
      Sections: (md.match(/^## /gm) ?? []).length,
      Words: words.toLocaleString('en-US'),
      'Reading time': `${Math.max(1, Math.round(words / 230))} min`,
    },
  };
}

interface DisclaimerOptions extends PolicyInput {
  kind: 'general' | 'medical' | 'financial' | 'legal' | 'fitness';
  affiliate: boolean;
  sponsored: boolean;
  views: boolean;
  testimonials: boolean;
  ai: boolean;
}

function disclaimer(o: DisclaimerOptions) {
  let n = 0;
  const block = (title: string, body: string, on = true) => (on ? `## ${++n}. ${title}\n\n${body}\n\n` : '');
  const advice: Record<DisclaimerOptions['kind'], [string, string] | null> = {
    general: null,
    medical: ['Not medical advice', `The content on ${o.website} is for general information only and is not a substitute for professional medical advice, diagnosis or treatment. Always ask your doctor or another qualified health professional about any medical condition. Never ignore professional advice or delay seeking it because of something you read on ${o.website}. If you think you may have a medical emergency, call your doctor or emergency services immediately.`],
    financial: ['Not financial advice', `The content on ${o.website} is for general information and education only. It is not financial, investment, tax or legal advice, and it does not take your personal circumstances into account. Investments can go down as well as up, and past performance does not guarantee future results. Consider speaking to a licensed financial adviser before making financial decisions.`],
    legal: ['Not legal advice', `The content on ${o.website} is general information about the law, not legal advice for your situation. Reading it does not create a lawyer-client relationship. Laws differ between places and change over time; speak to a qualified lawyer about your specific circumstances.`],
    fitness: ['Exercise and nutrition', `Information about exercise, diet and nutrition on ${o.website} is general and may not suit you. Consult your doctor before starting a new exercise programme or diet, especially if you are pregnant, have a medical condition or take medication. You take part in any exercise at your own risk.`],
  };
  return `# Disclaimer

${DISCLAIMER}
_Last updated: ${date()}_

${block(
    'General information',
    `The information on ${o.website} is published by ${o.company} in good faith and for general information purposes only. We make no warranties about the completeness, reliability or accuracy of this information. Any action you take based on information on ${o.website} is strictly at your own risk, and ${o.company} will not be liable for any losses or damages in connection with its use.`
  )}${advice[o.kind] ? block(advice[o.kind]![0], advice[o.kind]![1]) : ''}${block(
    'Affiliate links',
    `Some links on ${o.website} are affiliate links. If you click one and make a purchase, we may earn a commission at no extra cost to you. We only recommend products we believe are useful, but our opinion may be influenced by these relationships.`,
    o.affiliate
  )}${block('Sponsored content', 'Some posts are sponsored or written in partnership with brands. Sponsored content is always clearly labelled. We keep editorial control and only work with brands we think our readers will find relevant.', o.sponsored)}${block(
    'Testimonials and results',
    'Testimonials and examples reflect the real experiences of the people involved, but they are not typical and do not guarantee that you will get the same results.',
    o.testimonials
  )}${block('Views expressed', `The views and opinions expressed on ${o.website} are those of the authors and do not necessarily reflect the official position of any employer or other organisation.`, o.views)}${block(
    'Use of AI',
    'Some content is drafted or edited with the help of artificial intelligence tools and reviewed by a person before publishing. Despite our checks, it may contain mistakes.',
    o.ai
  )}${block('External links', `${o.website} may link to external websites that are not provided or maintained by us. We do not guarantee the accuracy, relevance or completeness of any information on these websites.`)}${block(
    'Errors and omissions',
    'While we try to keep information up to date and correct, it may contain errors or become out of date. We may change the content at any time without notice.'
  )}${block('Contact', `If you have questions about this disclaimer, contact us at ${o.email}.`)}`.trim() + '\n';
}

const policyBase = {
  company: z.string().trim().min(1, 'Enter your company or website name').max(200),
  website: z.string().trim().min(1, 'Enter your website name or URL').max(200),
  email: z.string().trim().email('Enter a valid contact email'),
  country: str(100),
  format: z.enum(['markdown', 'html', 'text']).optional().default('markdown'),
};

// ---------- robots.txt ----------

/** Crawlers that collect content for AI models (not regular search) */
export const AI_CRAWLERS = ['GPTBot', 'ChatGPT-User', 'CCBot', 'Google-Extended', 'Applebot-Extended', 'anthropic-ai', 'ClaudeBot', 'PerplexityBot', 'Bytespider', 'meta-externalagent', 'Amazonbot'];

const ROBOTS_PRESETS: Record<string, { disallow: string[]; allow: string[] }> = {
  none: { disallow: [], allow: [] },
  wordpress: { disallow: ['/wp-admin/', '/?s=', '/search/'], allow: ['/wp-admin/admin-ajax.php'] },
  ecommerce: { disallow: ['/cart', '/checkout', '/account', '/*?sort=', '/*?filter=', '/*&sort='], allow: [] },
};

export interface RobotsGroup {
  agents: string[];
  rules: { type: 'Allow' | 'Disallow'; path: string }[];
  crawlDelay?: number;
}

function robotsPattern(path: string): RegExp {
  const anchored = path.endsWith('$');
  const body = (anchored ? path.slice(0, -1) : path).replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp(`^${body}${anchored ? '$' : ''}`);
}

/**
 * Whether a crawler may fetch a path, following Google's rules: the most specific user-agent group
 * applies, the longest matching rule wins, and Allow wins a tie.
 */
export function robotsVerdict(groups: RobotsGroup[], agent: string, path: string): { allowed: boolean; rule: string } {
  const group = groups.find((g) => g.agents.some((a) => a.toLowerCase() === agent.toLowerCase())) ?? groups.find((g) => g.agents.includes('*'));
  if (!group) return { allowed: true, rule: 'no matching group' };
  let best: { type: string; path: string } | null = null;
  for (const r of group.rules) {
    if (!r.path || !robotsPattern(r.path).test(path)) continue;
    if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.type === 'Allow')) best = r;
  }
  if (!best) return { allowed: true, rule: 'no rule matches' };
  return { allowed: best.type === 'Allow', rule: `${best.type}: ${best.path}` };
}

function toRobotsPath(p: string): string {
  let path = p.trim();
  // Accept pasted full URLs: robots.txt rules only use the path
  if (/^https?:\/\//i.test(path)) {
    try {
      const u = new URL(path);
      path = u.pathname + u.search;
    } catch {
      // keep as typed
    }
  }
  return path.startsWith('/') || path.startsWith('*') ? path : `/${path}`;
}

// ---------- .htaccess / nginx ----------

const regexEscape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function splitTarget(raw: string): { path: string; query: string } {
  let s = raw.trim();
  if (/^https?:\/\//i.test(s)) {
    const u = new URL(s);
    s = u.pathname + u.search;
  }
  const [path, query = ''] = s.split('?');
  return { path: path.startsWith('/') ? path : `/${path}`, query };
}

type RedirectInput = {
  type: string;
  status: '301' | '302';
  format: 'apache' | 'nginx';
  match: 'exact' | 'prefix';
  mappings: string;
  newDomain: string;
  siteDomain: string;
  behindProxy: boolean;
};

function buildRedirects(o: RedirectInput): { code: string; notes: string[] } {
  const permanent = o.status === '301';
  const flag = `R=${o.status},L`;
  const domain = (o.siteDomain || 'example.com').replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
  const notes: string[] = [];
  const httpsOff = o.behindProxy ? 'RewriteCond %{HTTP:X-Forwarded-Proto} !https' : 'RewriteCond %{HTTPS} off';
  const nginxReturn = `return ${o.status}`;
  if (o.format === 'nginx' && !o.siteDomain && !['pages', 'trailing-remove', 'trailing-add'].includes(o.type)) notes.push('Replace example.com with your domain (or fill in "Your domain").');

  if (o.format === 'apache') {
    notes.push('Put these rules in the .htaccess file in your site\'s root folder. Apache needs mod_rewrite enabled (it usually is).');
    switch (o.type) {
      case 'https':
        return { code: `RewriteEngine On\n${httpsOff}\nRewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [${flag}]\n`, notes };
      case 'https-www':
        return {
          code: `# One hop: http://example.com, http://www... and https://example.com all go to https://www...\nRewriteEngine On\n${httpsOff} [OR]\nRewriteCond %{HTTP_HOST} !^www\\. [NC]\nRewriteCond %{HTTP_HOST} ^(?:www\\.)?(.+)$ [NC]\nRewriteRule ^ https://www.%1%{REQUEST_URI} [${flag}]\n`,
          notes,
        };
      case 'https-non-www':
        return {
          code: `# One hop: http://, http://www. and https://www. all go to https://example.com\nRewriteEngine On\n${httpsOff} [OR]\nRewriteCond %{HTTP_HOST} ^www\\. [NC]\nRewriteCond %{HTTP_HOST} ^(?:www\\.)?(.+)$ [NC]\nRewriteRule ^ https://%1%{REQUEST_URI} [${flag}]\n`,
          notes,
        };
      case 'to-www':
        return { code: `RewriteEngine On\nRewriteCond %{HTTP_HOST} !^www\\. [NC]\nRewriteRule ^ https://www.%{HTTP_HOST}%{REQUEST_URI} [${flag}]\n`, notes };
      case 'to-non-www':
        return { code: `RewriteEngine On\nRewriteCond %{HTTP_HOST} ^www\\.(.+)$ [NC]\nRewriteRule ^ https://%1%{REQUEST_URI} [${flag}]\n`, notes };
      case 'domain': {
        const target = requireDomain(o.newDomain);
        return { code: `# Every page goes to the same path on the new domain\nRewriteEngine On\nRewriteRule ^(.*)$ ${target}/$1 [${flag}]\n`, notes };
      }
      case 'trailing-remove':
        return { code: `# /page/ -> /page (real folders are left alone)\nRewriteEngine On\nRewriteCond %{REQUEST_FILENAME} !-d\nRewriteCond %{REQUEST_URI} (.+)/$\nRewriteRule ^ %1 [${flag}]\n`, notes };
      case 'trailing-add':
        return { code: `# /page -> /page/ (real files such as style.css are left alone)\nRewriteEngine On\nRewriteCond %{REQUEST_FILENAME} !-f\nRewriteCond %{REQUEST_URI} !/$\nRewriteRule ^(.*)$ /$1/ [${flag}]\n`, notes };
    }
    const maps = parseMappings(o.mappings);
    const needsRewrite = maps.some((m) => m.from.query);
    const out: string[] = needsRewrite ? ['RewriteEngine On'] : [];
    for (const { from, to } of maps) {
      if (from.query) {
        // Redirect/RedirectMatch cannot see query strings; mod_rewrite can
        out.push(`RewriteCond %{QUERY_STRING} ^${regexEscape(from.query)}$`, `RewriteRule ^${regexEscape(from.path.slice(1))}$ ${to} [${flag},QSD]`);
      } else if (o.match === 'prefix') {
        out.push(`Redirect ${o.status} ${from.path} ${to}`);
      } else {
        out.push(`RedirectMatch ${o.status} ^${regexEscape(from.path.replace(/\/$/, ''))}/?$ ${to}`);
      }
    }
    if (o.match === 'prefix') notes.push('Prefix matching also redirects pages below each path: /blog/post goes to /new-blog/post.');
    return { code: out.join('\n') + '\n', notes };
  }

  // nginx
  notes.push('Add this to your nginx site config (inside or next to the server block shown), then run "nginx -t" and reload nginx.');
  switch (o.type) {
    case 'https':
      return { code: `server {\n    listen 80;\n    listen [::]:80;\n    server_name ${domain} www.${domain};\n    ${nginxReturn} https://$host$request_uri;\n}\n`, notes };
    case 'https-www':
    case 'https-non-www': {
      const target = o.type === 'https-www' ? `www.${domain}` : domain;
      const other = o.type === 'https-www' ? domain : `www.${domain}`;
      return {
        code: `server {\n    listen 80;\n    listen [::]:80;\n    server_name ${domain} www.${domain};\n    ${nginxReturn} https://${target}$request_uri;\n}\n\nserver {\n    listen 443 ssl;\n    listen [::]:443 ssl;\n    server_name ${other};\n    # ssl_certificate and ssl_certificate_key as in your main server block\n    ${nginxReturn} https://${target}$request_uri;\n}\n`,
        notes,
      };
    }
    case 'to-www':
    case 'to-non-www': {
      const target = o.type === 'to-www' ? `www.${domain}` : domain;
      const other = o.type === 'to-www' ? domain : `www.${domain}`;
      return { code: `server {\n    listen 443 ssl;\n    server_name ${other};\n    # ssl_certificate and ssl_certificate_key as in your main server block\n    ${nginxReturn} https://${target}$request_uri;\n}\n`, notes };
    }
    case 'domain': {
      const target = requireDomain(o.newDomain);
      return { code: `server {\n    listen 80;\n    listen 443 ssl;\n    server_name ${domain} www.${domain};\n    # ssl_certificate and ssl_certificate_key for the old domain\n    ${nginxReturn} ${target}$request_uri;\n}\n`, notes };
    }
    case 'trailing-remove':
      return { code: `# Inside your server block: /page/ -> /page\nrewrite ^/(.*)/$ /$1 ${permanent ? 'permanent' : 'redirect'};\n`, notes };
    case 'trailing-add':
      return { code: `# Inside your server block: /page -> /page/ (paths with a file extension are left alone)\nrewrite ^([^.]*[^/])$ $1/ ${permanent ? 'permanent' : 'redirect'};\n`, notes };
  }
  const maps = parseMappings(o.mappings);
  const out = ['# Inside your server block'];
  for (const { from, to } of maps) {
    if (from.query) out.push(`location = ${from.path} {\n    if ($args = "${from.query}") {\n        ${nginxReturn} ${to};\n    }\n}`);
    else if (o.match === 'prefix') out.push(`rewrite ^${regexEscape(from.path)}(.*)$ ${to.replace(/\/$/, '')}$1 ${permanent ? 'permanent' : 'redirect'};`);
    else out.push(`location = ${from.path} {\n    ${nginxReturn} ${to};\n}`);
  }
  return { code: out.join('\n') + '\n', notes };
}

function requireDomain(raw: string): string {
  const target = optionalUrl(raw.trim() && !/^https?:\/\//i.test(raw.trim()) ? `https://${raw.trim()}` : raw.trim(), 'New domain');
  if (!target) throw new ToolError('Enter the new domain, e.g. https://new-site.com', 'MISSING_DOMAIN');
  return target.replace(/\/$/, '');
}

function parseMappings(text: string) {
  const maps = lines(text)
    .filter((l) => !l.startsWith('#'))
    .map((line, i) => {
      const [from, to, ...rest] = line.split(/\s+/);
      if (!from || !to || rest.length) throw new ToolError(`Line ${i + 1}: use "old-path new-url" separated by a space`, 'INVALID_MAPPING');
      try {
        return { from: splitTarget(from), to };
      } catch {
        throw new ToolError(`Line ${i + 1}: "${from}" is not a valid path or URL`, 'INVALID_MAPPING');
      }
    });
  if (!maps.length) throw new ToolError('Add at least one redirect, e.g. /old-page /new-page', 'MISSING_MAPPING');
  return maps;
}

// ---------- Processors ----------

// ---------- UTM links ----------

export function buildUtmUrl(base: string, params: Record<string, string>, opts: { lowercase: boolean; spaces: 'underscore' | 'dash' | 'encode' }): string {
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(base.trim()) ? base.trim() : `https://${base.trim()}`);
  } catch {
    throw new ToolError('Enter a valid website address, e.g. https://example.com/page', 'INVALID_URL');
  }
  for (const [key, raw] of Object.entries(params)) {
    let v = raw.trim();
    if (!v) {
      url.searchParams.delete(key);
      continue;
    }
    if (opts.lowercase) v = v.toLowerCase();
    if (opts.spaces !== 'encode') v = v.replace(/\s+/g, opts.spaces === 'dash' ? '-' : '_');
    url.searchParams.set(key, v);
  }
  // URLSearchParams writes spaces as "+"; %20 is understood everywhere
  return url.toString().replace(/\+/g, '%20');
}

// ---------- FAQ schema ----------

/** Reads "Q: ... A: ..." pairs (or question line / answer lines separated by blank lines) */
export function parseFaqs(input: string): { q: string; a: string }[] {
  const text = input.replace(/\r\n?/g, '\n').trim();
  const out: { q: string; a: string }[] = [];
  if (/^\s*(q|question)\s*[:.)]/im.test(text)) {
    const parts = text.split(/^\s*(?:q|question)\s*[:.)]\s*/gim).filter((p) => p.trim());
    for (const part of parts) {
      const [q, ...rest] = part.split(/^\s*(?:a|answer)\s*[:.)]\s*/im);
      const a = rest.join(' ').trim();
      if (q.trim() && a) out.push({ q: q.trim().replace(/\s+/g, ' '), a });
    }
  } else {
    for (const block of text.split(/\n\s*\n/)) {
      const [q, ...a] = block.split('\n');
      if (q?.trim() && a.join('').trim()) out.push({ q: q.trim(), a: a.join('\n').trim() });
    }
  }
  if (!out.length) throw new ToolError('No questions found. Write each one as "Q: question" followed by "A: answer".', 'NO_FAQS');
  return out;
}

// ---------- YouTube embeds ----------

export function parseYouTube(input: string): { id?: string; list?: string; start?: number } {
  const s = input.trim();
  if (/^[\w-]{11}$/.test(s)) return { id: s };
  let u: URL;
  try {
    u = new URL(/^https?:\/\//.test(s) ? s : `https://${s}`);
  } catch {
    return {};
  }
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  let id: string | undefined;
  if (host === 'youtu.be') id = u.pathname.slice(1, 12);
  else if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
    id = u.searchParams.get('v') ?? u.pathname.match(/^\/(?:embed|shorts|live|v)\/([\w-]{11})/)?.[1];
  }
  const t = u.searchParams.get('t') ?? u.searchParams.get('start');
  const start = t ? parseYouTubeTime(t) : undefined;
  return { id: id && /^[\w-]{11}$/.test(id) ? id : undefined, list: u.searchParams.get('list') ?? undefined, start };
}

/** "90", "1m30s", "1:30" or "1h2m3s" to seconds */
export function parseYouTubeTime(t: string): number {
  const s = t.trim();
  if (/^\d+$/.test(s)) return Number(s);
  if (/^\d+(:\d{1,2}){1,2}$/.test(s)) return s.split(':').reduce((a, p) => a * 60 + Number(p), 0);
  const m = s.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  if (m && (m[1] || m[2] || m[3])) return Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
  throw new ToolError(`"${t}" is not a time - use seconds (90), 1:30 or 1m30s`, 'INVALID_TIME');
}

export const processors: ProcessorMap = {
  'seo-tags-generator': defineProcessor(
    z.object({
      title: z.string().trim().min(1, 'Enter a page title').max(300),
      description: str(1000),
      keywords: str(1000),
      canonical: str(2000),
      author: str(200),
      image: str(2000),
      imageAlt: str(420),
      siteName: str(200),
      locale: z.string().trim().regex(/^([a-z]{2,3}([_-][A-Za-z]{2})?)?$/, 'Locale looks like en_US or en').optional().default('en_US'),
      robots: z.enum(['index, follow', 'noindex, follow', 'index, nofollow', 'noindex, nofollow']).optional().default('index, follow'),
      ogType: z.enum(['website', 'article', 'product', 'profile']).optional().default('website'),
      publishedTime: str(40),
      includeTwitter: bool(true),
      themeColor: z.string().trim().regex(/^(#[0-9a-fA-F]{3,8})?$/, 'Theme colour must be a hex colour like #4f46e5').optional().default(''),
    }),
    (o) => {
      const canonical = optionalUrl(o.canonical, 'Canonical URL');
      const image = optionalUrl(o.image, 'Image URL');
      const locale = o.locale.replace('-', '_');
      const tag = (t: string | false) => t;
      const tags = [
        '<!-- Basic -->',
        '<meta charset="utf-8">',
        '<meta name="viewport" content="width=device-width, initial-scale=1">',
        `<title>${esc(o.title)}</title>`,
        tag(!!o.description && `<meta name="description" content="${esc(o.description)}">`),
        tag(!!o.keywords && `<meta name="keywords" content="${esc(o.keywords)}">`),
        tag(!!o.author && `<meta name="author" content="${esc(o.author)}">`),
        `<meta name="robots" content="${o.robots}">`,
        tag(!!canonical && `<link rel="canonical" href="${esc(canonical)}">`),
        tag(!!o.themeColor && `<meta name="theme-color" content="${o.themeColor}">`),
        '',
        '<!-- Open Graph (Facebook, LinkedIn, WhatsApp, Slack...) -->',
        `<meta property="og:type" content="${o.ogType}">`,
        `<meta property="og:title" content="${esc(o.title)}">`,
        tag(!!o.description && `<meta property="og:description" content="${esc(o.description)}">`),
        tag(!!canonical && `<meta property="og:url" content="${esc(canonical)}">`),
        tag(!!image && `<meta property="og:image" content="${esc(image)}">`),
        tag(!!image && !!o.imageAlt && `<meta property="og:image:alt" content="${esc(o.imageAlt)}">`),
        tag(!!o.siteName && `<meta property="og:site_name" content="${esc(o.siteName)}">`),
        tag(!!locale && `<meta property="og:locale" content="${locale}">`),
        tag(o.ogType === 'article' && !!o.publishedTime && `<meta property="article:published_time" content="${esc(o.publishedTime)}">`),
        ...(o.includeTwitter
          ? [
              '',
              '<!-- Twitter / X (falls back to Open Graph for title, description and image) -->',
              `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">`,
            ]
          : []),
      ].filter((t): t is string => typeof t === 'string');

      const width = titlePixelWidth(o.title);
      const checks: Check[] = [
        lengthCheck('Title', o.title, [30, 60], 'Include your main keyword and brand.'),
        ['Title width', width > 600 ? `⚠ ≈${width}px - Google will cut it off` : `✓ ≈${width}px`, 'Google shows about 600px of a title on desktop.'],
        lengthCheck('Description', o.description, [70, 160], 'Summarise the page and give people a reason to click.'),
        ['Canonical URL', canonical ? '✓ Set' : '⚠ Missing', 'Tells search engines the preferred address, avoiding duplicate content.'],
        ['Share image', image ? '✓ Set' : '⚠ Missing', 'Use 1200 × 630 px (1.91:1) so links look good when shared.'],
        ['Robots', o.robots.startsWith('noindex') ? '⚠ noindex' : '✓ Indexable', o.robots.startsWith('noindex') ? 'This page will NOT appear in search results.' : 'Search engines may show this page.'],
        ...(o.keywords ? [['Keywords', 'ℹ Optional', 'Google and Bing ignore the keywords meta tag; it does no harm.'] as Check] : []),
      ];
      const preview = `<!doctype html><meta charset="utf-8"><style>${PREVIEW_STYLE}</style>${serpPreview({ title: o.title, description: o.description, url: canonical, siteName: o.siteName })}
<p class="label">Shared link (Facebook / LinkedIn style)</p>
<div class="card">${imageBox(image)}<div class="body"><div class="dom">${esc(canonical ? new URL(canonical).hostname.toUpperCase() : 'EXAMPLE.COM')}</div><div class="ct">${esc(o.title)}</div><div class="cd">${esc(o.description)}</div></div></div>`;
      const passed = checks.filter((c) => c[1].startsWith('✓')).length;
      return {
        result: tags.join('\n'),
        stats: { Score: `${passed} / ${checks.filter((c) => !c[1].startsWith('ℹ')).length} checks passed`, Tags: tags.filter((t) => t.startsWith('<') && !t.startsWith('<!--')).length },
        table: table(['Check', 'Result', 'Advice'], checks),
        html: preview,
      };
    }
  ),

  'open-graph-generator': defineProcessor(
    z.object({
      title: z.string().trim().min(1, 'Enter the title people will see').max(300),
      description: str(1000),
      url: str(2000),
      image: str(2000),
      imageAlt: str(420),
      imageWidth: optionalInt(1, 10000),
      imageHeight: optionalInt(1, 10000),
      siteName: str(200),
      type: z.enum(['website', 'article', 'product', 'profile', 'book', 'video.other']).optional().default('website'),
      locale: z.string().trim().regex(/^([a-z]{2,3}([_-][A-Za-z]{2})?)?$/, 'Locale looks like en_US or en').optional().default('en_US'),
      author: str(200),
      publishedTime: str(40),
      section: str(100),
      price: str(20),
      currency: z.string().trim().regex(/^([A-Za-z]{3})?$/, 'Currency is a 3-letter code like USD').optional().default(''),
      twitter: z.enum(['summary_large_image', 'summary', 'none']).optional().default('summary_large_image'),
      twitterSite: str(50),
    }),
    (o) => {
      const url = optionalUrl(o.url, 'Page URL');
      const image = optionalUrl(o.image, 'Image URL');
      const locale = o.locale.replace('-', '_');
      const handle = o.twitterSite ? `@${o.twitterSite.replace(/^@/, '')}` : '';
      const meta = (property: string, content: string | number | undefined | false) =>
        content !== undefined && content !== false && content !== '' ? `<meta property="${property}" content="${esc(String(content))}">` : null;
      const tags = [
        meta('og:title', o.title),
        meta('og:description', o.description),
        meta('og:type', o.type),
        meta('og:url', url),
        meta('og:image', image),
        image ? meta('og:image:alt', o.imageAlt) : null,
        image ? meta('og:image:width', o.imageWidth) : null,
        image ? meta('og:image:height', o.imageHeight) : null,
        meta('og:site_name', o.siteName),
        meta('og:locale', locale),
        ...(o.type === 'article' ? [meta('article:author', o.author), meta('article:published_time', o.publishedTime), meta('article:section', o.section)] : []),
        ...(o.type === 'product' ? [meta('product:price:amount', o.price), meta('product:price:currency', o.currency.toUpperCase())] : []),
        ...(o.twitter !== 'none'
          ? [`<meta name="twitter:card" content="${o.twitter}">`, handle ? `<meta name="twitter:site" content="${esc(handle)}">` : null]
          : []),
      ].filter((t): t is string => Boolean(t));

      const checks: Check[] = [
        lengthCheck('og:title', o.title, [15, 60], 'Write it for people scrolling a feed, not for search engines.'),
        lengthCheck('og:description', o.description, [50, 200], 'One or two sentences that make people want to click.'),
        ['og:url', url ? '✓ Set' : '⚠ Missing', 'The page\'s canonical address - likes and shares are counted against it.'],
        ['og:image', image ? (image.startsWith('https:') ? '✓ Set' : '⚠ Not HTTPS') : '✗ Missing', 'An absolute https:// URL, 1200 × 630 px (1.91:1), under 5 MB. Without it, shared links look plain.'],
        ...(image ? [['og:image:alt', o.imageAlt ? '✓ Set' : '⚠ Missing', 'Describes the image for people using screen readers.'] as Check] : []),
        ...(image && o.imageWidth && o.imageHeight
          ? [['Image size', o.imageWidth >= 1200 && Math.abs(o.imageWidth / o.imageHeight - 1.91) < 0.15 ? '✓ Good' : '⚠ Check', `${o.imageWidth} × ${o.imageHeight}. Facebook and LinkedIn crop to 1.91:1; 1200 × 630 is the safe size.`] as Check]
          : []),
        ['og:site_name', o.siteName ? '✓ Set' : 'ℹ Optional', 'Shown above the title on some platforms.'],
      ];
      const host = url ? new URL(url).hostname.replace(/^www\./, '') : 'example.com';
      const preview = `<!doctype html><meta charset="utf-8"><style>${PREVIEW_STYLE}.wrap{display:grid;gap:22px}</style><div class="wrap">
<div><p class="label">Facebook / LinkedIn / WhatsApp</p><div class="card">${imageBox(image)}<div class="body"><div class="dom">${esc(host.toUpperCase())}</div><div class="ct">${esc(o.title)}</div><div class="cd">${esc(o.description)}</div></div></div></div>
${o.twitter === 'none' ? '' : `<div><p class="label">X (Twitter) - ${o.twitter === 'summary' ? 'small card' : 'large image card'}</p><div class="card${o.twitter === 'summary' ? ' small' : ''}">${imageBox(image)}<div class="body"><div class="dom">${esc(host)}</div><div class="ct">${esc(o.title)}</div>${o.twitter === 'summary' ? `<div class="cd">${esc(o.description)}</div>` : ''}</div></div></div>`}
</div>`;
      const passed = checks.filter((c) => c[1].startsWith('✓')).length;
      return {
        result: tags.join('\n'),
        stats: { Tags: tags.length, Checks: `${passed} / ${checks.filter((c) => !c[1].startsWith('ℹ')).length} passed` },
        table: table(['Tag', 'Result', 'Advice'], checks),
        html: preview,
      };
    }
  ),

  'twitter-card-generator': defineProcessor(
    z.object({
      card: z.enum(['summary_large_image', 'summary', 'app', 'player']).optional().default('summary_large_image'),
      title: z.string().trim().min(1, 'Enter a title').max(200),
      description: str(500),
      image: str(2000),
      imageAlt: str(420),
      site: str(50),
      creator: str(50),
      playerUrl: str(2000),
      playerWidth: optionalInt(1, 4000),
      playerHeight: optionalInt(1, 4000),
      appIdIphone: str(100),
      appIdGooglePlay: str(200),
    }),
    (o) => {
      const image = optionalUrl(o.image, 'Image URL');
      const handle = (h: string, label: string) => {
        if (!h) return '';
        const clean = h.trim().replace(/^https?:\/\/(www\.)?(twitter|x)\.com\//i, '').replace(/^@/, '');
        if (!/^[A-Za-z0-9_]{1,15}$/.test(clean)) throw new ToolError(`${label} should be a username like @yoursite (letters, numbers, _; max 15)`, 'INVALID_HANDLE');
        return `@${clean}`;
      };
      const site = handle(o.site, 'Site @username'), creator = handle(o.creator, 'Creator @username');
      if (o.card === 'player') {
        if (!o.playerUrl || !o.playerWidth || !o.playerHeight) throw new ToolError('A player card needs a player URL, width and height', 'MISSING_PLAYER');
        if (!o.playerUrl.startsWith('https://')) throw new ToolError('The player URL must use https://', 'INVALID_URL');
      }
      if (o.card === 'app' && !o.appIdIphone && !o.appIdGooglePlay) throw new ToolError('An app card needs an App Store ID or a Google Play package name', 'MISSING_APP');

      const tags = [
        `<meta name="twitter:card" content="${o.card}">`,
        `<meta name="twitter:title" content="${esc(o.title)}">`,
        o.description && `<meta name="twitter:description" content="${esc(o.description)}">`,
        image && `<meta name="twitter:image" content="${esc(image)}">`,
        image && o.imageAlt && `<meta name="twitter:image:alt" content="${esc(o.imageAlt)}">`,
        site && `<meta name="twitter:site" content="${site}">`,
        creator && `<meta name="twitter:creator" content="${creator}">`,
        ...(o.card === 'player'
          ? [`<meta name="twitter:player" content="${esc(o.playerUrl)}">`, `<meta name="twitter:player:width" content="${o.playerWidth}">`, `<meta name="twitter:player:height" content="${o.playerHeight}">`]
          : []),
        ...(o.card === 'app'
          ? [
              o.appIdIphone && `<meta name="twitter:app:id:iphone" content="${esc(o.appIdIphone)}">`,
              o.appIdIphone && `<meta name="twitter:app:id:ipad" content="${esc(o.appIdIphone)}">`,
              o.appIdGooglePlay && `<meta name="twitter:app:id:googleplay" content="${esc(o.appIdGooglePlay)}">`,
            ]
          : []),
      ].filter(Boolean);

      const imageAdvice: Record<string, string> = {
        summary_large_image: 'Use at least 300 × 157 px; 1200 × 628 px (1.91:1) looks best. Under 5 MB, JPG/PNG/WEBP/GIF.',
        summary: 'Use a square image, at least 144 × 144 px (e.g. 400 × 400). Under 5 MB.',
        player: 'Shown before the player loads; match the player\'s aspect ratio.',
        app: 'The app card uses your store listing image.',
      };
      const checks: Check[] = [
        lengthCheck('Title', o.title, [30, 70], 'Make it specific and readable.'),
        lengthCheck('Description', o.description, [50, 200], 'Explain what people will find.'),
        ['Image', image ? '✓ Set' : o.card === 'app' ? 'ℹ Not needed' : '⚠ Missing', imageAdvice[o.card]],
        ['Image alt text', !image ? '—' : o.imageAlt ? '✓ Set' : '⚠ Missing', 'Describes the image for people using screen readers.'],
        ['Site account', site ? '✓ Set' : 'ℹ Optional', 'Credits your brand\'s X account on the card.'],
      ];
      const large = o.card === 'summary_large_image' || o.card === 'player';
      const preview = `<!doctype html><meta charset="utf-8"><style>${PREVIEW_STYLE}</style><p class="label">How the card may look on X (approximate)</p>
<div class="card${large ? '' : ' small'}">${imageBox(image)}<div class="body"><div class="dom">${esc(site ? `From ${site}` : 'example.com')}</div><div class="ct">${esc(o.title)}</div><div class="cd">${esc(o.description)}</div></div></div>`;
      return { result: tags.join('\n'), table: table(['Check', 'Result', 'Advice'], checks), html: preview };
    }
  ),

  'privacy-policy-generator': defineProcessor(
    z.object({
      ...policyBase,
      analytics: bool(true),
      cookies: bool(true),
      accounts: bool(false),
      payments: bool(false),
      newsletter: bool(false),
      advertising: bool(false),
      gdpr: bool(false),
      ccpa: bool(false),
      childrenSection: bool(true),
    }),
    (o) => policyOutput(privacyPolicy(o), o.format, 'privacy-policy')
  ),

  'terms-of-service-generator': defineProcessor(
    z.object({
      ...policyBase,
      accounts: bool(false),
      payments: bool(false),
      subscriptions: bool(false),
      refundDays: optionalInt(1, 365),
      userContent: bool(false),
      minimumAge: optionalInt(1, 99),
    }),
    (o) => policyOutput(termsOfService(o), o.format, 'terms-of-service')
  ),

  'disclaimer-generator': defineProcessor(
    z.object({
      ...policyBase,
      kind: z.enum(['general', 'medical', 'financial', 'legal', 'fitness']).optional().default('general'),
      affiliate: bool(false),
      sponsored: bool(false),
      views: bool(false),
      testimonials: bool(false),
      ai: bool(false),
    }),
    (o) => policyOutput(disclaimer(o), o.format, 'disclaimer')
  ),

  'utm-builder': defineProcessor(
    z.object({
      url: z.string().trim().min(1, 'Enter the page address'),
      source: z.string().trim().min(1, 'Enter a campaign source, such as newsletter or facebook').max(200),
      medium: str(200),
      campaign: str(200),
      term: str(200),
      content: str(200),
      id: str(200),
      lowercase: bool(true),
      spaces: z.enum(['underscore', 'dash', 'encode']).optional().default('underscore'),
    }),
    (o) => {
      const params = { utm_source: o.source, utm_medium: o.medium, utm_campaign: o.campaign, utm_term: o.term, utm_content: o.content, utm_id: o.id };
      const link = buildUtmUrl(o.url, params, { lowercase: o.lowercase, spaces: o.spaces });
      const used = new URL(link).searchParams;
      const rows = Object.keys(params).filter((k) => used.has(k)).map((k) => [k, used.get(k)!]);
      const tips: string[] = [];
      if (!o.medium) tips.push('Add a medium (email, social, cpc...) - Google Analytics groups traffic into channels by medium.');
      if (!o.campaign) tips.push('Add a campaign name so you can compare this link with others in the same campaign.');
      return {
        result: link,
        stats: { 'Link length': `${link.length} characters`, Parameters: rows.length },
        table: table(['Parameter', 'Value'], rows),
        ...(tips.length ? { note: tips.join(' ') } : {}),
      };
    }
  ),

  'faq-schema-generator': defineProcessor(
    z.object({ text: text('Enter your questions and answers'), output: z.enum(['jsonld', 'html', 'both']).optional().default('jsonld') }),
    ({ text: input, output }) => {
      const faqs = parseFaqs(input);
      const schema = {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
      };
      // "</" inside JSON could close the script tag early
      const jsonLd = `<script type="application/ld+json">\n${JSON.stringify(schema, null, 2).replace(/<\//g, '<\\/')}\n</script>`;
      const html = `<section class="faq">\n${faqs.map((f) => `  <details>\n    <summary>${esc(f.q)}</summary>\n    <p>${esc(f.a).replace(/\n/g, '<br>')}</p>\n  </details>`).join('\n')}\n</section>`;
      const result = output === 'jsonld' ? jsonLd : output === 'html' ? html : `${html}\n\n${jsonLd}`;
      return {
        result,
        html,
        extension: 'html',
        stats: { Questions: faqs.length, 'Longest answer': `${Math.max(...faqs.map((f) => f.a.length))} characters` },
        table: table(['Question', 'Answer'], faqs.map((f) => [f.q, f.a.length > 120 ? `${f.a.slice(0, 117)}...` : f.a])),
      };
    }
  ),

  'youtube-embed-code-generator': defineProcessor(
    z.object({
      url: z.string().trim().min(1, 'Paste a YouTube link'),
      privacy: bool(true),
      responsive: bool(true),
      width: z.coerce.number().int().min(100).max(3840).optional().default(560),
      height: z.coerce.number().int().min(100).max(2160).optional().default(315),
      start: str(20),
      end: str(20),
      autoplay: bool(false),
      mute: bool(false),
      loop: bool(false),
      controls: bool(true),
      captions: bool(false),
      lazy: bool(true),
    }),
    (o) => {
      const v = parseYouTube(o.url);
      if (!v.id && !v.list) throw new ToolError('That does not look like a YouTube video or playlist link', 'INVALID_URL');
      const p = new URLSearchParams();
      const start = o.start ? parseYouTubeTime(o.start) : v.start;
      if (start) p.set('start', String(start));
      if (o.end) p.set('end', String(parseYouTubeTime(o.end)));
      // Browsers only allow autoplay when the video starts muted
      if (o.autoplay) p.set('autoplay', '1');
      if (o.mute || o.autoplay) p.set('mute', '1');
      if (o.loop) {
        p.set('loop', '1');
        if (!v.list && v.id) p.set('playlist', v.id);
      }
      if (!o.controls) p.set('controls', '0');
      if (o.captions) p.set('cc_load_policy', '1');
      if (v.list) p.set('list', v.list);
      p.set('rel', '0');
      const host = o.privacy ? 'https://www.youtube-nocookie.com' : 'https://www.youtube.com';
      const src = `${host}/embed/${v.id ?? 'videoseries'}?${p.toString()}`;
      const attrs = `src="${src}" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen${o.lazy ? ' loading="lazy"' : ''}`;
      const code = o.responsive
        ? `<div style="position:relative;width:100%;aspect-ratio:16/9;">\n  <iframe style="position:absolute;inset:0;width:100%;height:100%;" ${attrs}></iframe>\n</div>`
        : `<iframe width="${o.width}" height="${o.height}" ${attrs}></iframe>`;
      return {
        result: code,
        extension: 'html',
        stats: {
          ...(v.id ? { 'Video ID': v.id } : {}),
          ...(v.list ? { Playlist: v.list } : {}),
          ...(start ? { 'Starts at': `${Math.floor(start / 60)}:${String(start % 60).padStart(2, '0')}` } : {}),
          Size: o.responsive ? 'Responsive (16:9, fills its container)' : `${o.width}×${o.height}`,
        },
        ...(o.autoplay ? { note: 'Autoplay only works when the video is muted, so mute has been turned on. Some browsers still block autoplay until the visitor interacts with the page.' } : {}),
      };
    }
  ),

  'robots-txt-generator': defineProcessor(
    z.object({
      preset: z.enum(['none', 'wordpress', 'ecommerce']).optional().default('none'),
      defaultAccess: z.enum(['allow', 'disallow']).optional().default('allow'),
      disallowPaths: str(5000),
      allowPaths: str(5000),
      sitemap: str(2000),
      crawlDelay: optionalInt(1, 60),
      blockAiCrawlers: bool(false),
      testPaths: str(5000),
    }),
    (o) => {
      const preset = ROBOTS_PRESETS[o.preset];
      const unique = (list: string[]) => [...new Set(list)];
      const main: RobotsGroup = { agents: ['*'], rules: [], crawlDelay: o.crawlDelay };
      if (o.defaultAccess === 'disallow') main.rules.push({ type: 'Disallow', path: '/' });
      else unique([...preset.disallow, ...lines(o.disallowPaths).map(toRobotsPath)]).forEach((path) => main.rules.push({ type: 'Disallow', path }));
      unique([...(o.defaultAccess === 'allow' ? preset.allow : []), ...lines(o.allowPaths).map(toRobotsPath)]).forEach((path) => main.rules.push({ type: 'Allow', path }));
      const groups: RobotsGroup[] = [main];
      if (o.blockAiCrawlers) groups.push({ agents: AI_CRAWLERS, rules: [{ type: 'Disallow', path: '/' }] });

      const out: string[] = [];
      for (const g of groups) {
        if (out.length) out.push('');
        out.push(...g.agents.map((a) => `User-agent: ${a}`));
        // An empty Disallow means "nothing is blocked"
        out.push(...(g.rules.length ? g.rules.map((r) => `${r.type}: ${r.path}`) : ['Disallow:']));
        if (g.crawlDelay) out.push(`Crawl-delay: ${g.crawlDelay}`);
      }
      const sitemap = optionalUrl(o.sitemap, 'Sitemap URL');
      if (sitemap) out.push('', `Sitemap: ${sitemap}`);

      const notes: string[] = [];
      if (o.defaultAccess === 'disallow') notes.push('⚠ The whole site is blocked - only use this for staging or private sites.');
      if (o.crawlDelay) notes.push('Google ignores Crawl-delay (Bing and Yandex respect it).');
      if (!sitemap) notes.push('Tip: add your sitemap URL so search engines find all your pages.');

      const tests = lines(o.testPaths).map(toRobotsPath);
      const agents = ['Googlebot', ...(o.blockAiCrawlers ? ['GPTBot'] : [])];
      return {
        result: out.join('\n') + '\n',
        fileName: 'robots.txt',
        stats: {
          Rules: groups.reduce((n, g) => n + g.rules.length, 0),
          'User-agent groups': groups.length,
          ...(notes.length ? { Notes: notes.join(' ') } : {}),
        },
        ...(tests.length
          ? {
              table: table(
                ['Path', ...agents],
                tests.map((p) => [
                  p,
                  ...agents.map((a) => {
                    const v = robotsVerdict(groups, a, p);
                    return `${v.allowed ? '✓ Allowed' : '✗ Blocked'} (${v.rule})`;
                  }),
                ])
              ),
            }
          : {}),
      };
    }
  ),

  'htaccess-redirect-generator': defineProcessor(
    z.object({
      type: z.enum(['pages', 'https', 'https-www', 'https-non-www', 'to-www', 'to-non-www', 'domain', 'trailing-remove', 'trailing-add']).optional().default('pages'),
      status: z.enum(['301', '302']).optional().default('301'),
      format: z.enum(['apache', 'nginx']).optional().default('apache'),
      match: z.enum(['exact', 'prefix']).optional().default('exact'),
      mappings: str(20000),
      newDomain: str(500),
      siteDomain: str(253),
      behindProxy: bool(false),
    }),
    (o) => {
      const { code, notes } = buildRedirects(o);
      if (o.status === '302') notes.push('302 is temporary: browsers will not cache it and search engines keep the old URL indexed.');
      return {
        result: code,
        fileName: o.format === 'apache' ? '.htaccess' : 'redirects.conf',
        stats: {
          Server: o.format === 'apache' ? 'Apache (.htaccess)' : 'nginx',
          Redirect: o.status === '301' ? '301 Permanent' : '302 Temporary',
          'Before you deploy': notes.join(' '),
        },
      };
    }
  ),

  'html-tags-stripper': defineProcessor(
    z.object({
      text: text('Paste some HTML'),
      keepLineBreaks: bool(true),
      decodeEntities: bool(true),
      links: z.enum(['text', 'inline']).optional().default('text'),
      listBullets: bool(true),
      imageAlt: bool(false),
    }),
    (o) => {
      let s = o.text
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<(script|style|noscript|template|svg|head)\b[\s\S]*?<\/\1\s*>/gi, '');
      if (o.links === 'inline') {
        s = s.replace(/<a\b[^>]*?href\s*=\s*["']([^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi, (_m, href: string, inner: string) => {
          const label = inner.replace(/<[^>]+>/g, '').trim();
          const url = he.decode(href);
          return !url || url.startsWith('#') || /^javascript:/i.test(url) || label === url ? inner : `${inner} (${url})`;
        });
      }
      if (o.imageAlt) s = s.replace(/<img\b[^>]*?alt\s*=\s*["']([^"']+)["'][^>]*>/gi, ' [Image: $1] ');
      if (o.keepLineBreaks) {
        // Bullets start each item on its own line, so closing </li> needs no extra break
        if (o.listBullets) s = s.replace(/<li\b[^>]*>/gi, '\n- ').replace(/<\/li\s*>/gi, '');
        s = s
          .replace(/<br\s*\/?>/gi, '\n')
          .replace(/<\/(td|th)\s*>/gi, '\t')
          .replace(/<\/(p|div|li|h[1-6]|tr|section|article|header|footer|blockquote|pre|ul|ol|table)\s*>/gi, '\n')
          .replace(/<(p|h[1-6]|ul|ol|table|blockquote)\b[^>]*>/gi, '\n');
      }
      s = s.replace(/<[^>]+>/g, o.keepLineBreaks ? '' : ' ');
      if (o.decodeEntities) s = he.decode(s);
      s = o.keepLineBreaks
        ? s
            .split('\n')
            .map((l) => l.replace(/[  ]+/g, ' ').replace(/\t+$/, '').replace(/ ?\t ?/g, '\t').trim())
            .join('\n')
            .replace(/\n{3,}/g, '\n\n')
            .trim()
        : s.replace(/\s+/g, ' ').trim();
      const words = s.split(/\s+/).filter(Boolean).length;
      return {
        result: s,
        stats: {
          'HTML size': `${o.text.length.toLocaleString('en-US')} chars`,
          'Text size': `${s.length.toLocaleString('en-US')} chars`,
          Words: words.toLocaleString('en-US'),
          Removed: `${o.text.length ? Math.round((1 - s.length / o.text.length) * 100) : 0}% markup`,
        },
      };
    }
  ),
};
