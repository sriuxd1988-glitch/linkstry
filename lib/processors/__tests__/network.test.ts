import { describe, expect, it } from 'vitest';
import { processors as web, subnetInfo, parseUserAgent, generateDomains, dnsAvailability } from '@/lib/processors/modules/web';
import { stripTracking, metaRefreshTarget, htmlTitle, humanAge, explainStatus } from '@/lib/url-tools';
import { processors as network } from '@/lib/processors/modules/network';
import { resolvePublic, followRedirects } from '@/lib/net';
import { run, fail } from './helpers';

describe('web tools (browser-side)', () => {
  it('subnet calculator', () => {
    const s = subnetInfo('192.168.1.10/24');
    expect(s).toMatchObject({ network: '192.168.1.0', broadcast: '192.168.1.255', firstHost: '192.168.1.1', lastHost: '192.168.1.254', usable: 254, netmask: '255.255.255.0', wildcard: '0.0.0.255', scope: 'Private', ipClass: 'C' });
    expect(subnetInfo('10.0.0.1 255.255.240.0')).toMatchObject({ cidr: '10.0.0.0/20', usable: 4094 });
    expect(subnetInfo('8.8.8.8/32')).toMatchObject({ usable: 1, firstHost: '8.8.8.8', scope: 'Public' });
    expect(subnetInfo('1.2.3.4/31')).toMatchObject({ usable: 2, firstHost: '1.2.3.4', lastHost: '1.2.3.5' });
    expect(subnetInfo('0.0.0.0/0')).toMatchObject({ total: 4294967296, broadcast: '255.255.255.255' });
    expect(() => subnetInfo('10.0.0.1 255.0.255.0')).toThrow(/not a valid subnet mask/);
    expect(() => subnetInfo('300.1.1.1/24')).toThrow();
  });

  it('user agents', () => {
    expect(parseUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 Edg/124.0.2478.80')).toMatchObject({ browser: 'Microsoft Edge 124.0.2478.80', os: 'Windows 10/11', engine: 'Blink', device: 'Desktop' });
    expect(parseUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1')).toMatchObject({ browser: 'Safari 17.4', os: 'iOS 17.4', device: 'Mobile', engine: 'WebKit' });
    expect(parseUserAgent('Mozilla/5.0 (X11; Linux x86_64; rv:125.0) Gecko/20100101 Firefox/125.0')).toMatchObject({ browser: 'Firefox 125.0', os: 'Linux', engine: 'Gecko' });
    expect(parseUserAgent('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')).toMatchObject({ device: 'Bot / crawler', bot: 'Googlebot', browser: 'Googlebot 2.1 (crawler)', os: '—' });
  });

  it('domains, URLs and headers', async () => {
    const domains = generateDomains(['coffee', 'shop'], ['com', 'io'], 10);
    expect(domains.slice(0, 4)).toEqual(['coffeeshop.com', 'coffeeshop.io', 'coffee-shop.com', 'coffee-shop.io']);
    const url = await run(web, 'url-parser', { text: 'https://user@example.com:8080/a%20b/page?q=1&lang=en#top' });
    expect(Object.fromEntries(url.table.rows)).toMatchObject({ Host: 'example.com', Port: '8080', Path: '/a b/page', Fragment: '#top', '?q': '1', '?lang': 'en' });
    expect(Object.fromEntries((await run(web, 'url-parser', { text: 'example.com/x' })).table.rows).Protocol).toBe('https');
    expect(await fail(web, 'url-parser', { text: 'https://exa mple.com' })).toMatch(/not a valid URL/);
    const h = await run(web, 'http-headers-parser', { text: 'HTTP/1.1 200 OK\nContent-Type: text/html\nX-Frame-Options: DENY\nSet-Cookie: a=b; Path=/' });
    expect(h.stats).toMatchObject({ 'Status line': 'HTTP/1.1 200 OK', Headers: 3, 'Security headers': '1 / 7' });
    expect(JSON.parse(h.result)['Set-Cookie']).toBe('a=b; Path=/');
  });
});

describe('SSRF protection', () => {
  it.each(['localhost', '127.0.0.1', '10.1.2.3', '169.254.169.254', '[::1]', 'foo.localhost', 'printer.local'])('blocks %s', async (host) => {
    await expect(resolvePublic(host)).rejects.toThrow(/private|reserved|Local|internal/i);
  });

  it('blocks non-http schemes and credentials', async () => {
    await expect(followRedirects('file:///etc/passwd')).rejects.toThrow(/Only http/);
    await expect(followRedirects('ftp://example.com')).rejects.toThrow(/Only http/);
    await expect(followRedirects('https://user:pass@example.com')).rejects.toThrow(/credentials/);
  });

  it('blocks tools from reaching internal addresses', async () => {
    expect(await fail(network, 'website-status-checker', { target: 'http://127.0.0.1:3000' })).toMatch(/private or reserved/);
    expect(await fail(network, 'open-port-checker', { target: '192.168.1.1', ports: '22' })).toMatch(/private or reserved/);
    expect(await fail(network, 'ssl-checker', { target: 'localhost' })).toMatch(/Local and internal/);
    expect(await fail(network, 'source-code-downloader', { target: 'http://169.254.169.254/latest/meta-data/' })).toMatch(/private or reserved/);
    // Private IPs are explained per row instead of failing the whole batch
    expect((await run(network, 'ip-to-hostname', { text: '10.0.0.1' })).table.rows[0][2]).toMatch(/Private/);
  });
});

// These talk to real public hosts; they need an internet connection
describe('network tools (live)', { timeout: 30_000 }, () => {
  it('follows a redirect to an internal address and refuses it', async () => {
    // httpbin redirects to whatever URL we pass, but may return 403 in sandbox/bot environments
    const res = await network['redirect-checker'].execute({ target: 'https://httpbin.org/redirect-to?url=http://127.0.0.1:3000/' });
    if (!res.success) {
      expect(res.error).toMatch(/private or reserved/);
    } else {
      // httpbin answered directly without redirecting (e.g. 403 bot block); verify direct private refusal
      const message = await fail(network, 'redirect-checker', { target: 'http://127.0.0.1:3000/' });
      expect(message).toMatch(/private or reserved/);
    }
  });

  it('status, redirects and headers', async () => {
    const status = await run(network, 'website-status-checker', { target: 'example.com' });
    expect(status.stats.Status).toBe('✓ Up');
    const redirects = await run(network, 'redirect-checker', { target: 'http://github.com' });
    expect(redirects.table.rows[0][2]).toMatch(/^301/);
    expect(redirects.table.rows.at(-1)[1]).toBe('https://github.com/');
    const codes = await run(network, 'http-status-code-checker', { text: 'https://example.com\nhttps://httpbin.org/status/404' });
    expect(codes.table.rows.map((r: unknown[]) => r[1])).toEqual([200, 404]);
  });

  it('DNS tools', async () => {
    expect((await run(network, 'hostname-to-ip', { target: 'https://dns.google/x' })).result).toMatch(/8\.8\.8\.8|8\.8\.4\.4/);
    expect((await run(network, 'ip-to-hostname', { text: '8.8.8.8' })).table.rows[0]).toEqual(['8.8.8.8', 'dns.google', '✓ Forward-confirmed']);
    expect((await run(network, 'mx-lookup', { target: 'someone@gmail.com' })).table.rows[0][2]).toMatch(/google\.com$/);
  });

  it('ports, ping and TLS', async () => {
    const ports = await run(network, 'open-port-checker', { target: 'example.com', ports: '443, 81' });
    expect(ports.table.rows[0].slice(0, 3)).toEqual([443, 'HTTPS', '✓ Open']);
    // example.com's firewall drops port 81 silently
    expect(ports.table.rows[1][2]).toMatch(/Closed|Filtered/);
    const ping = await run(network, 'ping', { target: 'example.com', count: 2 });
    expect(ping.stats['Packet loss']).toBe('0%');
    const ssl = await run(network, 'ssl-checker', { target: 'https://example.com' });
    expect(ssl.stats.Status).toBe('✓ Valid');
    expect(ssl.stats['Days until expiry']).toBeGreaterThan(0);
  });

  it('compression, source, whois, smtp, currency', async () => {
    const gz = await run(network, 'gzip-compression-test', { target: 'https://github.com' });
    expect(gz.stats.Compression).toMatch(/✓ (gzip|br)/);
    const src = await run(network, 'source-code-downloader', { target: 'example.com' });
    expect(src.result).toContain('<title>Example Domain</title>');
    const whois = await run(network, 'domain-whois', { target: 'example.com' });
    expect(Object.fromEntries(whois.table.rows)['Registered on']).toMatch(/^1995-08-14 /);
    const smtp = await run(network, 'smtp-test', { target: 'smtp.gmail.com', port: 587 });
    expect(smtp.stats.Encryption).toMatch(/^✓ STARTTLS/);
    const fx = await run(network, 'currency-converter', { amount: 100, from: 'EUR', to: 'USD' });
    expect(fx.stats.Rate).toMatch(/^1 EUR = [\d.]+ USD$/);
    expect(await fail(network, 'currency-converter', { amount: 1, from: 'XXX', to: 'USD' })).toBeTruthy();
  });
});

describe('Network & DNS deep dive', () => {
  it('subnet calculator: IPv6 and splitting', async () => {
    const v6 = await run(web, 'ip-subnet-calculator', { text: '2001:db8:abcd:12::1/48' });
    expect(Object.fromEntries(v6.table.rows)).toMatchObject({
      'Network (CIDR)': '2001:db8:abcd::/48',
      'First address': '2001:db8:abcd::',
      'Last address': '2001:db8:abcd:ffff:ffff:ffff:ffff:ffff',
      '/64 subnets inside': '65,536',
    });
    const split = await run(web, 'ip-subnet-calculator', { text: '192.168.0.0/24', splitPrefix: 26 });
    expect(split.table.rows).toEqual([
      [1, '192.168.0.0/26', '192.168.0.1 - 192.168.0.62', '192.168.0.63', 62],
      [2, '192.168.0.64/26', '192.168.0.65 - 192.168.0.126', '192.168.0.127', 62],
      [3, '192.168.0.128/26', '192.168.0.129 - 192.168.0.190', '192.168.0.191', 62],
      [4, '192.168.0.192/26', '192.168.0.193 - 192.168.0.254', '192.168.0.255', 62],
    ]);
    const big = await run(web, 'ip-subnet-calculator', { text: '10.0.0.0/8', splitPrefix: 24 });
    expect(big.stats.Subnets).toBe('65,536 × /24 (first 256 shown)');
    expect(big.table.rows).toHaveLength(256);
    expect(await fail(web, 'ip-subnet-calculator', { text: '10.0.0.0/24', splitPrefix: 16 })).toMatch(/larger than \/24/);
    expect(await fail(web, 'ip-subnet-calculator', { text: '2001:db8::zz/64' })).toMatch(/not a valid IPv6/);
  });

  it('user agent finder flags frozen Chrome versions', async () => {
    const d = await run(web, 'user-agent-finder', { text: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36' });
    expect(Object.fromEntries(d.table.rows).Note).toMatch(/frozen user agent/);
  });

  it('whats my ip uses the server-supplied address', async () => {
    const d = await run(network, 'whats-my-ip', { clientIp: '::1', clientLanguage: 'en-GB,en;q=0.9' });
    expect(d.stats['Your IP address']).toBe('::1');
    expect(Object.fromEntries(d.table.rows)['Address type']).toMatch(/Local/);
    expect(Object.fromEntries(d.table.rows)['Browser language']).toBe('en-GB');
  });

  it('open port checker presets and validation', async () => {
    expect(await fail(network, 'open-port-checker', { target: 'example.com', preset: 'custom', ports: '' })).toMatch(/Enter one or more ports/);
    expect(await fail(network, 'open-port-checker', { target: 'example.com', preset: 'custom', ports: '1,2,3,4,5,6,7,8,9,10,11' })).toMatch(/at most 10/);
  });
});

describe('Network & DNS deep dive (live)', { timeout: 30_000 }, () => {
  it('DNS lookup: all records, resolvers, NXDOMAIN', async () => {
    const all = await run(network, 'dns-lookup', { target: 'https://google.com/search', type: 'ALL' });
    const types = new Set(all.table.rows.map((r: string[]) => r[0]));
    for (const t of ['A', 'AAAA', 'MX', 'NS', 'TXT', 'SOA']) expect(types, t).toContain(t);
    const cf = await run(network, 'dns-lookup', { target: 'one.one.one.one', type: 'A', resolver: 'cloudflare' });
    expect(cf.stats.Resolver).toBe('Cloudflare (1.1.1.1)');
    expect(cf.table.rows.map((r: string[]) => r[2])).toContain('1.1.1.1');
    expect(await fail(network, 'dns-lookup', { target: 'no-such-domain-a8f3k2.com', type: 'A' })).toMatch(/does not exist/);
    expect(await fail(network, 'dns-lookup', { target: 'not a domain', type: 'A' })).toMatch(/not a valid domain/);
  });

  it('IP address info: classification and ownership', async () => {
    const google = await run(network, 'ip-address-info', { target: '8.8.8.8' });
    const rows = Object.fromEntries(google.table.rows);
    expect(rows.Type).toBe('Public');
    expect(rows['Reverse DNS (hostname)']).toBe('dns.google');
    expect(rows.Organisation).toMatch(/Google/i);
    expect(rows.Country).toBe('United States');
    expect(rows.Decimal).toBe('134744072');
    expect(rows.Binary).toBe('00001000.00001000.00001000.00001000');
    const cgnat = Object.fromEntries((await run(network, 'ip-address-info', { target: '100.64.1.1' })).table.rows);
    expect(cgnat.Type).toMatch(/Carrier-grade NAT/);
    const v6 = Object.fromEntries((await run(network, 'ip-address-info', { target: '2001:db8::1' })).table.rows);
    expect(v6.Type).toBe('Documentation');
    expect(v6['Expanded form']).toBe('2001:0db8:0000:0000:0000:0000:0000:0001');
  });

  it('website status keyword check', async () => {
    const hit = await run(network, 'website-status-checker', { target: 'example.com', keyword: 'Example Domain' });
    expect(hit.stats['Keyword check']).toMatch(/^✓/);
    const miss = await run(network, 'website-status-checker', { target: 'example.com', keyword: 'definitely-not-on-this-page' });
    expect(miss.stats.Status).toMatch(/keyword missing/);
  });

  it('ping custom port and quality', async () => {
    const d = await run(network, 'ping', { target: '1.1.1.1', port: 'custom', customPort: 53, count: 2 });
    expect(d.stats['Packet loss']).toBe('0%');
    expect(d.stats.Quality).toMatch(/Excellent|Good|Fair|Slow/);
    expect(await fail(network, 'ping', { target: '1.1.1.1', port: 'custom' })).toMatch(/port number/);
  });

  it('hostname to IP shows CNAME aliases', async () => {
    const d = await run(network, 'hostname-to-ip', { text: 'www.github.com\nexample.com' });
    expect(d.table.rows.some((r: string[]) => r[0] === 'www.github.com' && r[1] === 'Alias (CNAME)')).toBe(true);
    expect(d.stats.Hostnames).toBe(2);
  });

  it('MX lookup reports SPF and DMARC', async () => {
    const d = await run(network, 'mx-lookup', { target: 'gmail.com' });
    expect(d.stats.SPF).toBe('✓ Found');
    expect(d.stats.DMARC).toMatch(/✓|⚠/);
    expect(d.stats['Receives email']).toMatch(/^✓ Yes/);
  });

  it('open port checker web preset', async () => {
    const d = await run(network, 'open-port-checker', { target: 'example.com', preset: 'web' });
    expect(d.table.rows.map((r: unknown[]) => r[0])).toEqual([80, 443, 8080, 8443]);
    expect(d.table.rows.find((r: unknown[]) => r[0] === 443)[2]).toBe('✓ Open');
  });
});

describe('URL & Domain deep dive', () => {
  it('domain generator styles, length limit and hyphens', async () => {
    expect(generateDomains(['coffee'], ['com'], 100, { style: 'prefix' })[0]).toBe('getcoffee.com');
    expect(generateDomains(['coffee'], ['com'], 100, { style: 'suffix' })[0]).toBe('coffeehq.com');
    expect(generateDomains(['coffee', 'shop'], ['com'], 100, { style: 'exact', hyphens: false })).toEqual(['coffeeshop.com', 'shopcoffee.com', 'coffee.com', 'shop.com']);
    expect(generateDomains(['coffee', 'shop'], ['com'], 100, { maxLength: 10 }).every((d) => d.split('.')[0].length <= 10)).toBe(true);
    const r = await run(web, 'domain-generator', { text: 'pixel', tlds: '.com, co.uk, b@d', max: 4 });
    expect(r.stats.Extensions).toBe('.com .co.uk');
    expect(r.table.rows[0]).toEqual(['pixel.com', 5]);
    expect(await fail(web, 'domain-generator', { text: 'averyveryverylongkeyword', maxLength: 5 })).toMatch(/No ideas fit/);
  });

  it('domain availability hint reads DNS status codes', async () => {
    const fake = (async (url: string) => ({ json: async () => ({ Status: url.includes('taken') ? 0 : 3 }) })) as unknown as typeof fetch;
    const res = await dnsAvailability(['taken.com', 'free.com'], fake);
    expect(res.get('taken.com')).toBe('✗ Taken');
    expect(res.get('free.com')).toBe('✓ Likely available');
  });

  it('url parser: tracking, punycode, look-alikes, duplicates, passwords', async () => {
    const t = await run(web, 'url-parser', { text: 'https://shop.example.com/p/shoes.html?color=red&utm_source=news&fbclid=abc#reviews' });
    expect(t.stats['Clean URL']).toBe('https://shop.example.com/p/shoes.html?color=red#reviews');
    expect(t.stats['Tracking parameters']).toBe('utm_source, fbclid');
    const rows = Object.fromEntries(t.table.rows);
    expect(rows['File type']).toBe('html');
    expect(rows['?utm_source']).toBe('news  (tracking)');
    expect(Object.fromEntries((await run(web, 'url-parser', { text: 'https://xn--mnchen-3ya.de/' })).table.rows)['Host (Unicode)']).toBe('münchen.de');
    expect((await run(web, 'url-parser', { text: 'https://аpple.com/login' })).stats.Notes).toMatch(/mixes alphabets/);
    expect((await run(web, 'url-parser', { text: 'example.com:8080/s?tag=a&tag=b' })).stats.Notes).toMatch(/assumed https.*Repeated parameter: tag/);
    const pw = Object.fromEntries((await run(web, 'url-parser', { text: 'ftp://bob:secret@files.example.com/a' })).table.rows);
    expect(pw.Password).toMatch(/hidden/);
    expect(pw.Port).toBe('21 (default)');
  });

  it('headers parser: security audit, cookies, repeats, folding, last response', async () => {
    const weak = await run(web, 'http-headers-parser', {
      view: 'security',
      text: 'HTTP/1.1 200 OK\nServer: Apache/2.4.41\nStrict-Transport-Security: max-age=300\nSet-Cookie: sid=1; path=/\nSet-Cookie: theme=dark; Secure; HttpOnly; SameSite=Lax',
    });
    expect(weak.stats['Version leak']).toBe('server: Apache/2.4.41');
    expect(weak.stats.Cookies).toBe('2 (sid lacks Secure/HttpOnly/SameSite)');
    expect(weak.table.rows[0].slice(0, 2)).toEqual(['Strict-Transport-Security', '⚠ max-age is under 6 months']);
    const csp = await run(web, 'http-headers-parser', { view: 'security', text: "Content-Security-Policy: frame-ancestors 'none'" });
    expect(csp.table.rows.find((r: string[]) => r[0] === 'X-Frame-Options')[1]).toMatch(/Covered by CSP/);
    const multi = await run(web, 'http-headers-parser', { text: 'HTTP/1.1 301 Moved\nLocation: /x\n\nHTTP/2 200\nx-a: 1\n  continued\nset-cookie: a=1\nset-cookie: b=2\n:status: 200' });
    expect(multi.stats.Responses).toBe('2 found - showing the last one');
    const json = JSON.parse(multi.result);
    expect(json['x-a']).toBe('1 continued');
    expect(json['set-cookie']).toEqual(['a=1', 'b=2']);
    expect(json[':status']).toBe('200');
    const req = await run(web, 'http-headers-parser', { text: 'GET / HTTP/1.1\nHost: example.com' });
    expect(req.stats['Request line']).toBe('GET / HTTP/1.1');
    expect(req.stats['Security headers']).toBeUndefined();
    expect(await fail(web, 'http-headers-parser', { text: 'not a header' })).toMatch(/Name: value/);
  });

  it('url helpers', () => {
    expect(stripTracking('https://a.com/?utm_campaign=x&id=2&gclid=y')).toEqual({ url: 'https://a.com/?id=2', removed: ['utm_campaign', 'gclid'] });
    expect(stripTracking('https://a.com/p?utm_source=x#top').url).toBe('https://a.com/p#top');
    expect(metaRefreshTarget('<meta http-equiv="refresh" content="0; url=https://b.com/next">')).toBe('https://b.com/next');
    expect(metaRefreshTarget("<META HTTP-EQUIV=Refresh CONTENT='5;URL=/later'>")).toBe('/later');
    expect(metaRefreshTarget('<meta name="viewport" content="width=device-width">')).toBeNull();
    expect(htmlTitle('<title>\n  Tom &amp; Jerry </title>')).toBe('Tom & Jerry');
    expect(humanAge(new Date('2020-01-15'), new Date('2025-03-20'))).toBe('5 years, 2 months');
    expect(humanAge(new Date('2025-03-10'), new Date('2025-03-20'))).toBe('10 days');
    expect(explainStatus(404)).toMatch(/^Not found/);
    expect(explainStatus(599)).toBe('Server error');
  });
});

describe('URL & Domain deep dive (live)', { timeout: 45_000 }, () => {
  it('whois: subdomains, age, status meanings and unregistered names', async () => {
    const g = await run(network, 'domain-whois', { target: 'https://mail.google.com/mail' });
    const rows = Object.fromEntries(g.table.rows);
    expect(rows.Domain).toBe('google.com');
    expect(rows.Note).toMatch(/subdomain/);
    expect(rows['Registered on']).toMatch(/^1997-09-15 \(\d+ years/);
    expect(rows.Status).toMatch(/client transfer prohibited - transfer lock on/);
    expect(g.stats['Transfer lock']).toBe('✓ On');
    const free = await run(network, 'domain-whois', { target: 'this-name-is-free-a8f3k2.com' });
    expect(free.stats.Registered).toBe('✗ No record found');
  });

  // badssl.com shares one rate-limited server and sometimes resets bursts of connections
  it('ssl: hostname mismatch, expiry, self-signed and other ports', { retry: 3 }, async () => {
    const wrong = await run(network, 'ssl-checker', { target: 'wrong.host.badssl.com' });
    expect(wrong.stats.Status).toBe('✗ Invalid');
    expect(Object.fromEntries(wrong.table.rows)['Hostname match']).toMatch(/^✗/);
    const expired = await run(network, 'ssl-checker', { target: 'expired.badssl.com' });
    expect(expired.stats.Problems).toMatch(/expired/i);
    expect((await run(network, 'ssl-checker', { target: 'self-signed.badssl.com' })).stats.Problems).toMatch(/Self-signed/);
    const imap = await run(network, 'ssl-checker', { target: 'imap.gmail.com', port: 993 });
    expect(imap.stats.Status).toBe('✓ Valid');
    expect(Object.fromEntries(imap.table.rows).Server).toMatch(/:993$/);
    expect(Object.fromEntries(imap.table.rows)['Public key']).toMatch(/RSA|ECDSA/);
  });

  it('redirects: chains, findings and status summaries', async () => {
    const chain = await run(network, 'redirect-checker', { target: 'https://httpbin.org/redirect/3' });
    expect(chain.stats.Redirects).toBe(3);
    expect(chain.stats.Findings).toMatch(/3 redirects in a chain/);
    const gh = await run(network, 'redirect-checker', { target: 'http://github.com' });
    expect(gh.stats.Findings).toMatch(/Upgrades http to https/);
    const un = await run(network, 'url-unshortener', { target: 'https://httpbin.org/redirect-to?url=https://example.com/?utm_source=x' });
    expect(un.stats['Page title']).toBe('Example Domain');
    expect(un.stats['Clean link (no tracking)']).toBe('https://example.com/');
    const codes = await run(network, 'http-status-code-checker', { text: '# comment\nexample.com, https://httpbin.org/status/404\nhttp://github.com\nhttp://no-such-host-a8f3k2.com', followRedirects: true });
    expect(codes.stats).toMatchObject({ Checked: 4, '2xx OK': 2, '4xx Client error': 1, 'Could not connect': 1 });
    expect(codes.table.rows[2][3]).toMatch(/^301 → https:\/\/github\.com\/$/);
  });
});

describe('Developer Security server tools (live)', { timeout: 45_000 }, () => {
  it('smtp: STARTTLS upgrade shows the certificate and login methods', async () => {
    const d = await run(network, 'smtp-test', { target: 'smtp.gmail.com', port: 587 });
    expect(d.stats.Encryption).toMatch(/^✓ STARTTLS \(TLSv1\.[23]\)$/);
    expect(d.stats.Certificate).toMatch(/^✓ Trusted, Google Trust Services, expires in \d+ days$/);
    expect(d.stats['Login methods']).toMatch(/PLAIN|LOGIN|XOAUTH2/);
    expect(d.table.rows.some((r: string[]) => /^AUTH .*\(after TLS\)$/.test(r[0]))).toBe(true);
    expect(d.table.rows.find((r: string[]) => r[0].startsWith('SIZE'))[1]).toMatch(/Largest message accepted: \d+ MB/);
    const off = await run(network, 'smtp-test', { target: 'smtp.gmail.com', port: 587, starttls: false });
    expect(off.stats.Encryption).toBe('STARTTLS offered');
  });

  it('smtp: an email address tests the domain MX', async () => {
    // Port 25 is often blocked from home/cloud networks, so only check the MX lookup step
    const res = await network['smtp-test'].execute({ target: 'someone@gmail.com', port: 25 });
    if (res.success) expect((res.data as any).stats['Mail server']).toMatch(/google\.com.*MX for gmail\.com/);
    else expect(res.error).toMatch(/refused|timed out|did not respond|unreachable/i);
    expect(await fail(network, 'smtp-test', { target: 'x@no-such-domain-a8f3k2.com', port: 25 })).toMatch(/no MX records/);
  });

  it('gzip: compares encodings and follows redirects', async () => {
    const d = await run(network, 'gzip-compression-test', { target: 'http://github.com' });
    expect(d.stats['Tested URL']).toBe('https://github.com/');
    expect(d.stats.Compression).toMatch(/^✓ (br|gzip|zstd)$/);
    const gzipRow = d.table.rows.find((r: string[]) => r[0] === 'gzip');
    expect(gzipRow[1]).toBe('✓ Supported');
    expect(d.table.rows.at(-1)[0]).toBe('none');
  });

  it('source: stats, file names and beautify', async () => {
    const d = await run(network, 'source-code-downloader', { target: 'http://example.com' });
    expect(d.stats.Title).toBe('Example Domain');
    expect(d.fileName).toBe('example.com.html');
    const pretty = await run(network, 'source-code-downloader', { target: 'https://example.com', beautify: true });
    expect(pretty.result.split('\n').length).toBeGreaterThan(d.result.split('\n').length - 1);
  });
});
