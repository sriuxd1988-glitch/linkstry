import { describe, expect, it } from 'vitest';
import { processors as seo, titlePixelWidth, robotsVerdict } from '@/lib/processors/modules/seo';
import { processors as fun, luhn, youtubeId, upsideDown, bubble, ymd, fancy, cleanGlitch, glitch, rollNotation, starSign, generation, percentToLetter } from '@/lib/processors/modules/fun';
import { evaluate, formatNumber } from '@/lib/calc';
import { run, fail } from './helpers';

describe('SEO generators', () => {
  const r = async (slug: string, input: Record<string, unknown>) => (await run(seo, slug, input)).result;

  it('meta tags', async () => {
    const out = await r('seo-tags-generator', { title: 'Tom & Jerry', description: 'A "quoted" desc', canonical: 'https://x.com/a' });
    for (const line of [
      '<title>Tom &amp; Jerry</title>',
      '<meta name="description" content="A &quot;quoted&quot; desc">',
      '<meta name="robots" content="index, follow">',
      '<link rel="canonical" href="https://x.com/a">',
      '<meta property="og:title" content="Tom &amp; Jerry">',
      '<meta property="og:url" content="https://x.com/a">',
      '<meta property="og:locale" content="en_US">',
      '<meta name="twitter:card" content="summary">',
    ]) {
      expect(out).toContain(line);
    }
    expect(await fail(seo, 'seo-tags-generator', { title: 'x', canonical: 'javascript:alert(1)' })).toMatch(/full URL/);
    expect(await r('twitter-card-generator', { title: 'Hi', site: 'acme' })).toBe(
      '<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:title" content="Hi">\n<meta name="twitter:site" content="@acme">'
    );
  });

  it('policies', async () => {
    const privacy = await r('privacy-policy-generator', { company: 'Acme', website: 'acme.com', email: 'p@acme.com', payments: true });
    expect(privacy).toContain('# Privacy Policy');
    expect(privacy).toContain('Payment information');
    expect(privacy).toContain('not legal advice');
    expect(privacy).toContain('## Children');
    expect(await fail(seo, 'privacy-policy-generator', { company: 'A', website: 'a', email: 'nope' })).toMatch(/valid contact email/);
    const terms = await r('terms-of-service-generator', { company: 'Acme', website: 'acme.com', email: 'p@acme.com', accounts: true });
    expect(terms).toContain('## 2. Accounts');
    expect(terms).toContain('## 3. Intellectual property');
  });

  it('robots.txt and htaccess', async () => {
    expect(await r('robots-txt-generator', { disallowPaths: 'admin\n/private/', sitemap: 'https://x.com/sitemap.xml', blockAiCrawlers: true })).toContain(
      'User-agent: *\nDisallow: /admin\nDisallow: /private/'
    );
    expect(await r('robots-txt-generator', {})).toBe('User-agent: *\nDisallow:\n');
    expect(await r('robots-txt-generator', { defaultAccess: 'disallow' })).toBe('User-agent: *\nDisallow: /\n');
    expect(await r('htaccess-redirect-generator', { mappings: 'old-page /new-page\n/a https://x.com/b', match: 'prefix' })).toBe(
      'Redirect 301 /old-page /new-page\nRedirect 301 /a https://x.com/b\n'
    );
    expect(await r('htaccess-redirect-generator', { type: 'https' })).toContain('RewriteCond %{HTTPS} off');
    expect(await r('htaccess-redirect-generator', { type: 'domain', newDomain: 'https://new.com/' })).toContain('RewriteRule ^(.*)$ https://new.com/$1 [R=301,L]\n');
    expect(await fail(seo, 'htaccess-redirect-generator', { mappings: 'only-one' })).toMatch(/Line 1/);
  });

  it('html stripper', async () => {
    expect(await r('html-tags-stripper', { text: '<h1>Title</h1><script>x()</script><p>Some <b>bold</b> &amp; more</p><!-- c -->' })).toBe('Title\n\nSome bold & more');
    expect(await r('html-tags-stripper', { text: '<p>a</p><p>b</p>', keepLineBreaks: false })).toBe('a b');
  });
});

describe('SEO & Web deep dive', () => {
  const r = (slug: string, input: Record<string, unknown>) => run(seo, slug, input);

  it('seo tags: checks, pixel width, preview and article tags', async () => {
    const long = await r('seo-tags-generator', { title: 'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW', robots: 'noindex, follow' });
    const checks = Object.fromEntries(long.table.rows.map((c: string[]) => [c[0], c[1]]));
    expect(checks['Title width']).toMatch(/Google will cut it off/);
    expect(checks.Robots).toBe('⚠ noindex');
    expect(checks.Description).toBe('✗ Missing');
    expect(titlePixelWidth('iiii')).toBeLessThan(titlePixelWidth('MMMM'));
    const art = await r('seo-tags-generator', { title: 'Post', ogType: 'article', publishedTime: '2026-10-01', image: 'https://x.com/i.png', includeTwitter: false, themeColor: '#123456' });
    expect(art.result).toContain('<meta property="article:published_time" content="2026-10-01">');
    expect(art.result).toContain('<meta name="theme-color" content="#123456">');
    expect(art.result).not.toContain('twitter:');
    expect(art.html).toContain('Google search result');
    expect(await fail(seo, 'seo-tags-generator', { title: 'x', themeColor: 'red' })).toMatch(/hex colour/);
    // Quotes in the image URL cannot break out of the preview's CSS
    const tricky = await r('seo-tags-generator', { title: 'x', image: "https://x.com/a'b.png" });
    expect(tricky.html).not.toContain("a'b");
  });

  it('twitter cards: handles, player and app validation', async () => {
    const t = await r('twitter-card-generator', { title: 'Hi', site: 'https://x.com/acme_co', card: 'summary' });
    expect(t.result).toContain('content="@acme_co"');
    expect(t.html).toContain('card small');
    expect(await fail(seo, 'twitter-card-generator', { title: 'Hi', site: '@this-is-not-valid' })).toMatch(/username/);
    expect(await fail(seo, 'twitter-card-generator', { title: 'Hi', card: 'player' })).toMatch(/player URL/);
    expect(await fail(seo, 'twitter-card-generator', { title: 'Hi', card: 'player', playerUrl: 'http://a.com/p', playerWidth: 640, playerHeight: 360 })).toMatch(/https/);
    const app = await r('twitter-card-generator', { title: 'App', card: 'app', appIdIphone: '123', appIdGooglePlay: 'com.x.app' });
    expect(app.result).toContain('twitter:app:id:googleplay" content="com.x.app"');
    expect(await fail(seo, 'twitter-card-generator', { title: 'App', card: 'app' })).toMatch(/App Store ID/);
  });

  it('policies: GDPR, CCPA, advertising, formats and terms options', async () => {
    const base = { company: 'Acme', website: 'acme.com', email: 'p@acme.com' };
    const p = await r('privacy-policy-generator', { ...base, gdpr: true, ccpa: true, advertising: true, format: 'html' });
    expect(p.result).toContain('<h2>For visitors in the EU and UK (GDPR)</h2>');
    expect(p.result).toContain('<strong>Legitimate interests</strong>');
    expect(p.result).toContain('may count as &quot;sharing&quot;');
    expect(p.fileName).toBe('privacy-policy.html');
    expect(p.stats.Sections).toBeGreaterThan(10);
    const txt = await r('privacy-policy-generator', { ...base, format: 'text' });
    expect(txt.result).not.toMatch(/^#|\*\*/m);
    expect(txt.extension).toBe('txt');
    const terms = await r('terms-of-service-generator', { ...base, payments: true, subscriptions: true, refundDays: 14, minimumAge: 16 });
    expect(terms.result).toContain('renew automatically');
    expect(terms.result).toContain('within 14 days');
    expect(terms.result).toContain('at least 16 years old');
    expect((await r('terms-of-service-generator', { ...base, payments: true })).result).toContain('non-refundable');
  });

  it('robots.txt: presets, URL paths and Google-style rule testing', async () => {
    const wp = await r('robots-txt-generator', { preset: 'wordpress', disallowPaths: 'https://example.com/private?x=1', testPaths: '/wp-admin/admin-ajax.php\n/wp-admin/x\n/blog' });
    expect(wp.result).toContain('Disallow: /private?x=1');
    expect(wp.fileName).toBe('robots.txt');
    expect(wp.table.rows).toEqual([
      ['/wp-admin/admin-ajax.php', '✓ Allowed (Allow: /wp-admin/admin-ajax.php)'],
      ['/wp-admin/x', '✗ Blocked (Disallow: /wp-admin/)'],
      ['/blog', '✓ Allowed (no rule matches)'],
    ]);
    const groups = [{ agents: ['*'], rules: [{ type: 'Disallow' as const, path: '/*.pdf$' }, { type: 'Allow' as const, path: '/p' }, { type: 'Disallow' as const, path: '/p' }] }, { agents: ['GPTBot'], rules: [{ type: 'Disallow' as const, path: '/' }] }];
    expect(robotsVerdict(groups, 'Googlebot', '/a/b.pdf').allowed).toBe(false);
    expect(robotsVerdict(groups, 'Googlebot', '/a/b.pdf?v=1').allowed).toBe(true);
    expect(robotsVerdict(groups, 'Googlebot', '/page').allowed).toBe(true);
    expect(robotsVerdict(groups, 'gptbot', '/page').allowed).toBe(false);
    const ai = await r('robots-txt-generator', { blockAiCrawlers: true, crawlDelay: 5, testPaths: '/' });
    expect(ai.table.headers).toEqual(['Path', 'Googlebot', 'GPTBot']);
    expect(ai.table.rows[0][2]).toMatch(/^✗ Blocked/);
    expect(ai.stats.Notes).toMatch(/Google ignores Crawl-delay/);
  });

  it('redirects: exact matches, query strings, one-hop https, proxies and nginx', async () => {
    const pages = await r('htaccess-redirect-generator', { mappings: '/old.html /new\n/product.php?id=5 /p/5\nhttps://example.com/a/ /b' });
    expect(pages.result).toBe(
      'RewriteEngine On\nRedirectMatch 301 ^/old\\.html/?$ /new\nRewriteCond %{QUERY_STRING} ^id=5$\nRewriteRule ^product\\.php$ /p/5 [R=301,L,QSD]\nRedirectMatch 301 ^/a/?$ /b\n'
    );
    expect(pages.fileName).toBe('.htaccess');
    const www = await r('htaccess-redirect-generator', { type: 'https-www', behindProxy: true });
    expect(www.result).toContain('RewriteCond %{HTTP:X-Forwarded-Proto} !https [OR]');
    expect(www.result).toContain('RewriteRule ^ https://www.%1%{REQUEST_URI} [R=301,L]');
    const nginx = await r('htaccess-redirect-generator', { type: 'https-non-www', format: 'nginx', siteDomain: 'https://www.shop.com/' });
    expect(nginx.result).toContain('server_name www.shop.com;');
    expect(nginx.result).toContain('return 301 https://shop.com$request_uri;');
    expect(nginx.fileName).toBe('redirects.conf');
    const np = await r('htaccess-redirect-generator', { format: 'nginx', mappings: '/old /new\n/q.php?a=1 /n', status: '302' });
    expect(np.result).toContain('location = /old {\n    return 302 /new;\n}');
    expect(np.result).toContain('if ($args = "a=1")');
    expect(np.stats['Before you deploy']).toMatch(/302 is temporary/);
    expect((await r('htaccess-redirect-generator', { type: 'domain', newDomain: 'new.com', format: 'nginx' })).result).toContain('return 301 https://new.com$request_uri;');
  });

  it('html stripper: lists, tables, links, images and stats', async () => {
    const out = await r('html-tags-stripper', {
      text: '<p>See <a href="https://a.com/x?y=1&amp;z=2">docs</a> and <a href="#top">top</a>.</p><ul><li>One</li><li>Two</li></ul><table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table><img src="c.png" alt="Chart">',
      links: 'inline',
      imageAlt: true,
    });
    expect(out.result).toBe('See docs (https://a.com/x?y=1&z=2) and top.\n\n- One\n- Two\n\nA\tB\n1\t2\n\n[Image: Chart]');
    expect(out.stats.Words).toBe('15');
    expect((await r('html-tags-stripper', { text: '<ul><li>a</li><li>b</li></ul>', listBullets: false })).result).toBe('a\nb');
  });
});

describe('fun & utilities', () => {
  const go = (slug: string, input: Record<string, unknown>) => run(fun, slug, input);

  it('text effects', async () => {
    expect(upsideDown('Hello!')).toBe('¡ollǝH');
    expect(bubble('ab 12', 'outline')).toBe('ⓐⓑ ①②');
    expect(bubble('Ab', 'filled')).toBe('🅐🅑');
    const g = (await go('glitch-text-generator', { text: 'hi', intensity: 2 })).result;
    expect(g.normalize('NFD').replace(/[̀-ͯ]/g, '')).toBe('hi');
    expect(g.length).toBeGreaterThan(2);
  });

  it('dice and coins', async () => {
    const d = await go('dice-roller', { count: 50, sides: 20 });
    const rolls = d.result.split(', ').map(Number);
    expect(rolls).toHaveLength(50);
    expect(rolls.every((n: number) => n >= 1 && n <= 20)).toBe(true);
    expect(d.stats.Total).toBe(rolls.reduce((a: number, b: number) => a + b, 0));
    const c = await go('virtual-coin-flip', { count: 100 });
    expect(c.stats.Heads + c.stats.Tails).toBe(100);
  });

  it('dates', async () => {
    expect(ymd(new Date(2000, 0, 31), new Date(2000, 2, 1))).toEqual({ years: 0, months: 1, days: 1 });
    expect(ymd(new Date(2020, 1, 29), new Date(2021, 1, 28))).toEqual({ years: 1, months: 0, days: 0 });
    expect(ymd(new Date(2024, 0, 15), new Date(2024, 1, 15))).toEqual({ years: 0, months: 1, days: 0 });
    expect(ymd(new Date(2024, 0, 15), new Date(2024, 1, 14))).toEqual({ years: 0, months: 0, days: 30 });
    const age = await go('age-calculator', { birthDate: '1990-05-15', asOf: '2024-05-14' });
    expect(age.result).toBe('33 years, 11 months and 29 days');
    expect(age.stats['Next birthday']).toBe('in 1 day');
    expect(age.stats['Born on a']).toBe('Tuesday');
    expect(await fail(fun, 'age-calculator', { birthDate: '2030-01-01', asOf: '2024-01-01' })).toMatch(/before/);
    const between = await go('between-dates-calculator', { startDate: '2024-01-01', endDate: '2024-12-31' });
    expect(between.stats.Days).toBe('365');
    expect(between.stats['Business days (Mon-Fri)']).toBe('261');
    expect((await go('between-dates-calculator', { startDate: '2024-01-01', endDate: '2024-01-01', includeEnd: true })).stats.Days).toBe('1');
  });

  it('calculators', async () => {
    const bmi = await go('bmi-calculator', { weightKg: 70, heightCm: 175 });
    expect(bmi.stats.BMI).toBe('22.9');
    expect(bmi.stats.Category).toBe('Healthy weight');
    expect((await go('bmi-calculator', { units: 'imperial', weightLb: 200, heightFt: 5, heightIn: 10 })).stats.BMI).toBe('28.7');
    const profit = await go('profit-calculator', { cost: 60, price: 100, quantity: 10 });
    expect(profit.stats).toMatchObject({ Profit: '400.00', 'Profit margin': '40.00%', Markup: '66.67%' });
    const interest = await go('interest-calculator', { principal: 1000, rate: 5, years: 10, compounding: '1' });
    expect(interest.stats['Final balance']).toBe('1,628.89');
    expect((await go('interest-calculator', { principal: 1000, rate: 5, years: 2, compounding: 'simple' })).stats['Total interest']).toBe('100.00');
    const gpa = await go('gpa-calculator', { text: 'Math, A-, 4\nHistory, B+, 3\nArt A 2' });
    // (3.7*4 + 3.3*3 + 4.0*2) / 9 = 3.633
    expect(gpa.stats.GPA).toBe('3.63');
    expect(await fail(fun, 'gpa-calculator', { text: 'Math, Z, 3' })).toMatch(/not a grade/);
  });

  it('cards and youtube', async () => {
    expect(luhn('4111111111111111')).toBe(true);
    expect(luhn('4111111111111112')).toBe(false);
    const cards = await go('credit-card-validator', { text: '4111 1111 1111 1111\n5555-5555-5555-4444\n378282246310005\n2223000048400011\n1234' });
    expect(cards.table.rows.map((r: string[]) => [r[1], r[2]])).toEqual([
      ['Visa', 'Valid'],
      ['Mastercard', 'Valid'],
      ['American Express', 'Valid'],
      ['Mastercard', 'Valid'],
      ['—', 'Invalid'],
    ]);
    expect(cards.table.rows[0][0]).toBe('•••• 1111');
    for (const url of ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10', 'youtu.be/dQw4w9WgXcQ', 'https://youtube.com/shorts/dQw4w9WgXcQ', 'dQw4w9WgXcQ']) {
      expect(youtubeId(url), url).toBe('dQw4w9WgXcQ');
    }
    expect(youtubeId('https://vimeo.com/123')).toBeNull();
    expect((await go('youtube-thumbnail-downloader', { text: 'youtu.be/dQw4w9WgXcQ' })).images[0].url).toBe('https://img.youtube.com/vi/dQw4w9WgXcQ/maxresdefault.jpg');
  });
});

describe('Fun & Utilities deep dive', () => {
  const go = (slug: string, input: Record<string, unknown>) => run(fun, slug, input);

  it('fancy text styles and the all-styles table', async () => {
    expect(fancy('Hi 7', 'bold')).toBe('𝐇𝐢 𝟕');
    expect(fancy('Chz', 'double-struck')).toBe('ℂ𝕙𝕫');
    expect(fancy('ab', 'squared')).toBe('🄰🄱');
    expect(fancy('abc', 'small-caps')).toBe('ᴀʙᴄ');
    expect(fancy('a b', 'strike')).toBe('a̶ b̶');
    expect(fancy('h', 'italic')).toBe('ℎ');
    const all = await go('bubble-text-generator', { text: 'Ab', style: 'all' });
    expect(all.table.rows).toHaveLength(16);
  });

  it('glitch directions and cleaning', async () => {
    const up = glitch('a', 4, 'up');
    expect(cleanGlitch(up)).toBe('a');
    const cleaned = await go('glitch-text-generator', { text: glitch('Hello', 5), mode: 'clean' });
    expect(cleaned.result).toBe('Hello');
    expect(cleaned.stats['Marks removed']).toBeGreaterThan(20);
    expect(upsideDown('ab\ncd', true)).toBe('pɔ\nqɐ');
    expect(upsideDown('ab', false)).toBe('ɐq');
  });

  it('dice notation', async () => {
    const r = rollNotation('4d6kh3+2');
    expect(r.rolls).toHaveLength(4);
    expect(r.kept).toHaveLength(3);
    expect(Math.min(...r.kept)).toBeGreaterThanOrEqual(Math.min(...r.rolls));
    expect(r.total).toBe(r.kept.reduce((a, b) => a + b, 0) + 2);
    expect(rollNotation('d%').rolls[0]).toBeLessThanOrEqual(100);
    const d = await go('dice-roller', { notation: '1d20+5, 2d6' });
    expect(d.table.rows).toHaveLength(2);
    expect(d.stats).toEqual({ 'Rolls made': 2 });
    const one = await go('dice-roller', { notation: '3d6+1' });
    expect(one.stats.Total).toBe(one.table.rows[0][4]);
    expect(await fail(fun, 'dice-roller', { notation: 'roll a die' })).toMatch(/not dice notation/);
    const coins = await go('virtual-coin-flip', { count: 50 });
    expect(coins.stats['Longest streak']).toMatch(/^\d+ × (Heads|Tails)$/);
  });

  it('age extras', async () => {
    const age = await go('age-calculator', { birthDate: '1990-05-15', asOf: '2024-05-14' });
    expect(age.stats['Star sign']).toBe('♉ Taurus');
    expect(age.stats.Generation).toBe('Millennial (Gen Y)');
    expect(age.stats['Turns']).toBe('34 on Wednesday, May 15, 2024');
    expect(age.stats['15,000 days old on']).toBe('Monday, June 9, 2031');
    expect(starSign(new Date(2000, 0, 1))).toBe('♑ Capricorn');
    expect(starSign(new Date(2000, 11, 25))).toBe('♑ Capricorn');
    expect(starSign(new Date(2000, 2, 21))).toBe('♈ Aries');
    expect(generation(2005)).toBe('Generation Z');
    // Leap-day birthdays: age and next birthday must agree (28 Feb in non-leap years)
    const leap = await go('age-calculator', { birthDate: '2000-02-29', asOf: '2025-03-01' });
    expect(leap.result).toBe('25 years, 0 months and 1 day');
    expect(leap.stats['Next birthday']).toBe('in 364 days');
    expect((await go('age-calculator', { birthDate: '2000-02-29', asOf: '2025-02-28' })).stats['Next birthday']).toBe('Today! 🎉');
    expect((await go('age-calculator', { birthDate: '2000-02-29', asOf: '2027-06-01' })).stats.Turns).toBe('28 on Tuesday, February 29, 2028');
  });

  it('adding days, business days and months', async () => {
    const add = await go('between-dates-calculator', { mode: 'add', startDate: '2026-10-23', amount: 10, unit: 'business-days' });
    expect(add.stats['ISO date']).toBe('2026-11-06');
    expect((await go('between-dates-calculator', { mode: 'add', startDate: '2026-03-31', amount: 1, unit: 'months', direction: 'subtract' })).stats['ISO date']).toBe('2026-02-28');
    expect((await go('between-dates-calculator', { mode: 'add', startDate: '2026-01-01', amount: 2, unit: 'weeks' })).stats['ISO date']).toBe('2026-01-15');
    expect(await fail(fun, 'between-dates-calculator', { startDate: '2026-01-01' })).toMatch(/end date/);
  });

  it('BMI, profit, interest and GPA extras', async () => {
    const bmi = await go('bmi-calculator', { weightKg: 90, heightCm: 175 });
    expect(bmi.stats['To reach a healthy BMI']).toBe('Lose 13.7 kg to reach a healthy BMI');
    expect(bmi.stats['BMI Prime']).toBe('1.18');
    expect(bmi.table.rows[4]).toEqual(['25 - 29.9', 'Overweight', '← you']);
    const profit = await go('profit-calculator', { cost: 8, price: 20, quantity: 100, fixedCosts: 1500, targetMargin: 40 });
    expect(profit.stats).toMatchObject({ 'Break-even': '125 units', Profit: '-300.00', 'Price for a 40% margin': '13.33' });
    const interest = await go('interest-calculator', { principal: 1000, rate: 5, years: 10, compounding: '12', inflation: 3 });
    expect(interest.stats['Effective annual rate (APY)']).toBe('5.12%');
    expect(interest.stats['Money doubles in']).toBe('13.9 years');
    expect(interest.stats["In today's money (3% inflation)"]).toBe('1,225.53');
    const gpa = await go('gpa-calculator', { text: 'AP Biology, A, 4\nHonors English, B+, 4\nArt, 91, 2', weighted: true });
    expect(gpa.stats).toMatchObject({ GPA: '4.26', 'Unweighted GPA': '3.66' });
    expect(percentToLetter(91)).toBe('A-');
    expect((await go('gpa-calculator', { text: 'Math A+ 3', scale: '4.3' })).stats.GPA).toBe('4.30');
  });

  it('card extras', async () => {
    const amex = await go('credit-card-validator', { text: '378282246310005' });
    expect(amex.stats['Printed as']).toBe('•••• •••••• •0005');
    expect(amex.table.rows[0][4]).toBe('4 digits (front of card)');
    expect((await go('credit-card-validator', { text: '4111 1111 1111 1112' })).table.rows[0][3]).toMatch(/likely a typo/);
  });
});

describe('scientific calculator', () => {
  const e = (s: string, mode: 'deg' | 'rad' = 'deg') => formatNumber(evaluate(s, mode));
  it('evaluates', () => {
    expect(e('1 + 2 * 3')).toBe('7');
    expect(e('(1 + 2) * 3')).toBe('9');
    expect(e('2^3^2')).toBe('512');
    expect(e('-2^2')).toBe('-4');
    expect(e('0.1 + 0.2')).toBe('0.3');
    expect(e('sin(30)')).toBe('0.5');
    expect(e('cos(pi)', 'rad')).toBe('-1');
    expect(e('2pi', 'rad')).toBe(formatNumber(2 * Math.PI));
    expect(e('sqrt(16) + 5!')).toBe('124');
    expect(e('√9')).toBe('3');
    expect(e('log(1000) + ln(e)')).toBe('4');
    expect(e('10 % 3')).toBe('1');
    expect(formatNumber(evaluate('ans * 2', 'deg', 21))).toBe('42');
    expect(() => evaluate('1/0')).toThrow(/divide by zero/);
    expect(() => evaluate('2 +')).toThrow();
    expect(() => evaluate('alert(1)')).toThrow(/Unknown name/);
    expect(() => evaluate('tan(90)')).toThrow(/Undefined/);
  });
});
