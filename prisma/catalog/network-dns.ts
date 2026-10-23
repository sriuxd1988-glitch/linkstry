import { CatalogCategory, field, select, when } from './types';

/**
 * Network & DNS category: 11 tools, each with a full guide (how it works,
 * requirements, tips, limitations, privacy), examples and FAQs.
 */

const server = { module: 'network' };

export const networkCatalog: CatalogCategory = {
  category: 'network-dns-ip',
  tools: [
    // 1. DNS Lookup
    {
      name: 'DNS Lookup',
      slug: 'dns-lookup',
      shortDesc: 'Check DNS records (A, AAAA, MX, TXT, NS, CAA...) for any domain',
      longDesc:
        'Look up the DNS records of any domain - one record type or all common types at once - using our resolver or a public one like Google or Cloudflare. See each record\'s value and how long it is cached (TTL).',
      type: 'NETWORK',
      mode: 'SERVER',
      featured: true,
      processorConfig: {
        ...server,
        hideText: true,
        inputLabel: 'Domain name',
        placeholder: 'example.com',
        runLabel: 'Look up',
        options: [
          select('type', 'Record type', [
            ['A', 'A - IPv4 address'],
            ['ALL', 'All common records'],
            ['AAAA', 'AAAA - IPv6 address'],
            ['CNAME', 'CNAME - alias'],
            ['MX', 'MX - mail servers'],
            ['NS', 'NS - name servers'],
            ['TXT', 'TXT - text (SPF, verification)'],
            ['SOA', 'SOA - zone authority'],
            ['CAA', 'CAA - allowed certificate issuers'],
            ['SRV', 'SRV - service location'],
          ]),
          select('resolver', 'Ask', [
            ['system', 'Our server\'s resolver'],
            ['google', 'Google Public DNS (8.8.8.8)'],
            ['cloudflare', 'Cloudflare (1.1.1.1)'],
            ['quad9', 'Quad9 (9.9.9.9)'],
          ]),
        ],
      },
      guide: {
        howItWorks: [
          'You enter a domain (a full URL also works - we keep just the hostname).',
          'Our server sends a DNS query for the record type you picked to the resolver you chose. "All common records" queries A, AAAA, CNAME, MX, NS, TXT, SOA and CAA in parallel.',
          'The resolver answers with the records it holds, plus a TTL saying how long they may be cached.',
          'We list every record with a plain-English TTL, the resolver used and how long the query took.',
        ],
        requirements: [
          'A registered domain name, e.g. example.com or mail.example.com.',
          'For SRV records, the full service name, e.g. _sip._tcp.example.com.',
          'Nothing to install - the lookup runs from our server.',
        ],
        tips: [
          'Changed DNS recently? Compare Google, Cloudflare and Quad9: if they show different values, the change is still spreading (propagation).',
          'Use "All common records" for a quick health check of a domain.',
          'A low TTL (minutes) means changes take effect quickly; a high TTL (hours/days) means caches keep old values longer.',
          'TXT records often hold SPF (email sending rules) and site-verification codes from Google, Microsoft and others.',
        ],
        limitations: [
          'Results show what public DNS returns right now; your own computer or network may still have older values cached.',
          'Records only visible inside a private network (split DNS) cannot be seen from the internet.',
        ],
        privacy: 'The domain you enter is sent to our server and to the DNS resolver you choose. Nothing is stored.',
        examples: [
          { label: 'google.com (all records)', input: { target: 'google.com', type: 'ALL' } },
          { label: 'gmail.com MX', input: { target: 'gmail.com', type: 'MX' } },
          { label: 'github.com TXT', input: { target: 'github.com', type: 'TXT' } },
          { label: 'cloudflare.com via 1.1.1.1', input: { target: 'cloudflare.com', type: 'AAAA', resolver: 'cloudflare' } },
        ],
      },
      faqs: [
        { q: 'What is a DNS record?', a: 'DNS records are entries in a domain\'s "phone book". They tell the internet which server hosts the website (A/AAAA), which servers receive email (MX), who is authoritative for the domain (NS), and hold text data like SPF rules (TXT).' },
        { q: 'Why do different resolvers show different results?', a: 'Resolvers cache records for their TTL. Right after a change, some resolvers still have the old value cached. Once the old TTL has expired everywhere, all resolvers show the same answer - this delay is called DNS propagation.' },
        { q: 'What does TTL mean?', a: 'Time To Live: how long a resolver may cache the record before asking again. A TTL of 1 h means changes can take up to an hour to be seen everywhere.' },
        { q: 'The tool says the domain does not exist (NXDOMAIN). Why?', a: 'The domain is not registered, has expired, or is spelled wrong. Check the spelling, or use Domain WHOIS to see whether it is registered.' },
      ],
    },

    // 2. IP Address Info
    {
      name: 'IP Address Info',
      slug: 'ip-address-info',
      shortDesc: 'Find who owns an IP address, its type, country and hostname',
      longDesc:
        'Get the details of any IP address or hostname: whether it is public or private, the network and organisation it belongs to, its country, reverse DNS hostname, and its decimal, hex and binary forms.',
      type: 'NETWORK',
      mode: 'SERVER',
      processorConfig: { ...server, hideText: true, inputLabel: 'IP address or hostname', placeholder: '8.8.8.8 or example.com', runLabel: 'Look up' },
      guide: {
        howItWorks: [
          'If you enter a hostname, our server first resolves it to its IP address(es) and analyses the first one.',
          'The address is classified - public, private (RFC 1918), carrier-grade NAT, loopback, link-local, multicast, documentation and so on - with a short explanation.',
          'For public addresses we ask the regional internet registry (via the public RDAP service) which network and organisation the address block is assigned to, and look up its reverse DNS hostname.',
          'Finally we show the address in other formats: decimal, hexadecimal and binary for IPv4, or the fully expanded form for IPv6.',
        ],
        requirements: [
          'An IPv4 address (e.g. 8.8.8.8), an IPv6 address (e.g. 2606:4700:4700::1111) or a hostname.',
          'Ownership details are only available for public addresses.',
        ],
        tips: [
          'Seeing an unknown IP in your logs? The organisation and country tell you whose network it came from.',
          'Private addresses (10.x, 172.16-31.x, 192.168.x) are reused in millions of networks, so they have no owner or location on the internet.',
          'Use IP To Hostname to check many IPs at once.',
        ],
        limitations: [
          'Registry data shows who an address block is assigned to (often an ISP or cloud provider), not the individual person or device using it.',
          'Country is where the block is registered, which can differ from where the device physically is (e.g. VPNs, mobile networks, global clouds).',
          'There is no city-level geolocation - that requires commercial databases.',
        ],
        privacy: 'The address or hostname you enter is sent to our server, which queries DNS and the public RDAP registry. Nothing is stored.',
        examples: [
          { label: '8.8.8.8 (Google DNS)', input: { target: '8.8.8.8' } },
          { label: '1.1.1.1 (Cloudflare)', input: { target: '1.1.1.1' } },
          { label: 'IPv6 address', input: { target: '2606:4700:4700::1111' } },
          { label: 'Private 192.168.1.1', input: { target: '192.168.1.1' } },
        ],
      },
      faqs: [
        { q: 'Can I find someone\'s exact location from their IP?', a: 'No. Public records only show which organisation (usually an internet provider) holds the address block and the country it is registered in. Only the provider can link an IP to a customer.' },
        { q: 'What is the difference between a public and a private IP?', a: 'Public IPs are unique on the internet and reachable from anywhere. Private IPs (like 192.168.x.x) are used inside home and office networks and are shared behind a router\'s single public IP.' },
        { q: 'What is RDAP?', a: 'The Registration Data Access Protocol is the modern, structured replacement for WHOIS, run by the regional internet registries (ARIN, RIPE NCC, APNIC, LACNIC, AFRINIC).' },
      ],
    },

    // 3. Website Status Checker
    {
      name: 'Website Status Checker',
      slug: 'website-status-checker',
      shortDesc: 'Check if a website is up or down right now',
      longDesc:
        'Check whether a website is online from our server: HTTP status, response time, redirects, HTTPS, server software - and optionally confirm a word appears on the page.',
      type: 'NETWORK',
      mode: 'SERVER',
      featured: true,
      processorConfig: {
        ...server,
        hideText: true,
        inputLabel: 'Website URL',
        placeholder: 'example.com',
        runLabel: 'Check status',
        options: [field('keyword', 'Must contain text (optional)', 'text', { wide: true, placeholder: 'e.g. a word that appears on the page' })],
      },
      guide: {
        howItWorks: [
          'You enter a website address; https:// is added if you leave it out.',
          'Our server resolves the domain, connects and requests the page, following up to 5 redirects (for example http → https).',
          'We record the HTTP status code and the time each step took. Codes below 400 mean the site is up.',
          'If you entered a keyword, we also check that it appears in the page - catching sites that respond but show an error page.',
        ],
        requirements: [
          'A public website address, e.g. example.com or https://example.com/page.',
          'The site must be reachable from the internet (not only on your local network).',
        ],
        tips: [
          'If the site works here but not for you, the problem is likely on your side: DNS cache, browser extensions, firewall or your internet provider.',
          'Use the keyword check to detect "soft" outages, where the server answers but shows a maintenance or error page.',
          'Response times: under 0.5 s is fast, over 1.5 s feels slow to visitors.',
        ],
        limitations: [
          'The check runs from one location (our server). A site can be down in one region and up in another.',
          'Sites behind bot protection (CAPTCHAs, Cloudflare challenges) may answer with 403 or 503 even though they work in a browser.',
          'Only the first 64 KB of the page (2 MB with a keyword) is downloaded.',
        ],
        privacy: 'The URL is sent to our server, which visits the site once. Nothing is stored.',
        examples: [
          { label: 'example.com', input: { target: 'example.com' } },
          { label: 'http://github.com (redirects)', input: { target: 'http://github.com' } },
          { label: 'With keyword check', input: { target: 'https://example.com', keyword: 'Example Domain' } },
        ],
      },
      faqs: [
        { q: 'Is the site down for everyone or just me?', a: 'If this tool shows the site as up, it is reachable from the internet - the problem is likely your connection, DNS, browser cache or a local firewall. If it shows down, the site has a problem for everyone (at least from our location).' },
        { q: 'What do the HTTP status codes mean?', a: '2xx = success, 3xx = redirect, 4xx = client error (e.g. 404 not found, 403 forbidden), 5xx = server error (e.g. 500 internal error, 503 unavailable).' },
        { q: 'Why does a site show 403 here but work in my browser?', a: 'Some sites block automated requests or require a browser challenge. A 403 in this case does not mean the site is down for real visitors.' },
      ],
    },

    // 4. Ping
    {
      name: 'Ping',
      slug: 'ping',
      shortDesc: 'Check if a host is reachable and how fast it responds',
      longDesc:
        'Measure how quickly a server responds by timing connections to it, with packet loss, min/avg/max times, jitter and a connection quality rating.',
      type: 'NETWORK',
      mode: 'SERVER',
      processorConfig: {
        ...server,
        hideText: true,
        inputLabel: 'Hostname or IP',
        placeholder: 'example.com',
        runLabel: 'Ping',
        options: [
          select('port', 'Port', [['443', '443 (HTTPS)'], ['80', '80 (HTTP)'], ['22', '22 (SSH)'], ['53', '53 (DNS)'], ['custom', 'Other port...']]),
          when(field('customPort', 'Port number', 'number', { min: 1, max: 65535, placeholder: 'e.g. 8080' }), 'port', 'custom'),
          field('count', 'Attempts', 'number', { min: 1, max: 10, default: 4 }),
        ],
      },
      guide: {
        howItWorks: [
          'Our server resolves the hostname to an IP address.',
          'It opens a TCP connection to the chosen port and measures how long the handshake takes - the round-trip time.',
          'This is repeated for the number of attempts you choose, with a short pause in between, just like the classic ping command.',
          'We report packet loss, minimum/average/maximum time, jitter (how much the time varies) and an overall quality rating.',
        ],
        requirements: [
          'A public hostname or IP address.',
          'An open port on that host - 443 works for nearly every website. If the port is closed or firewalled, every attempt fails even if the host is up.',
        ],
        tips: [
          'Under 50 ms is excellent, under 150 ms is good for most uses, over 300 ms is noticeable in games and calls.',
          'High jitter matters for video calls and gaming even when the average looks fine.',
          'If all attempts fail on 443, try port 80 or check the host with Open Port Checker.',
        ],
        limitations: [
          'Classic ping uses ICMP packets, which require special server privileges and are often blocked by firewalls. We use TCP connections instead, which work through most firewalls but measure time to the service, not just the network.',
          'Times are measured from our server, not from your computer.',
        ],
        privacy: 'The host you enter is sent to our server, which connects to it a few times. Nothing is stored.',
        examples: [
          { label: 'google.com', input: { target: 'google.com' } },
          { label: '1.1.1.1 on port 53', input: { target: '1.1.1.1', port: '53' } },
          { label: 'github.com ×10', input: { target: 'github.com', count: 10 } },
        ],
      },
      faqs: [
        { q: 'Why is this different from ping in my terminal?', a: 'Your terminal\'s ping sends ICMP echo packets. Many servers ignore those, and sending them needs root privileges. This tool times a TCP connection to a port, which is what real applications use and works through most firewalls.' },
        { q: 'What is packet loss?', a: 'The share of attempts that got no answer. Any loss on a healthy connection points to congestion, an overloaded server or a firewall dropping traffic.' },
        { q: 'What is jitter?', a: 'The average change in response time between attempts. Low jitter means a stable connection; high jitter causes choppy voice and video.' },
      ],
    },

    // 5. IP To Hostname
    {
      name: 'IP To Hostname',
      slug: 'ip-to-hostname',
      shortDesc: 'Find the hostnames of IP addresses (reverse DNS)',
      longDesc:
        'Look up the hostname (PTR record) behind one or many IP addresses, and check whether each hostname points back to the same IP (forward-confirmed reverse DNS).',
      type: 'TEXT',
      mode: 'SERVER',
      processorConfig: {
        ...server,
        hideText: true,
        compactInput: true,
        runLabel: 'Look up',
        inputLabel: 'IP addresses (one per line, up to 20)',
        placeholder: '8.8.8.8\n1.1.1.1',
      },
      guide: {
        howItWorks: [
          'Each IP address is turned into a special reverse-DNS name (for 8.8.8.8 that is 8.8.8.8.in-addr.arpa).',
          'Our server asks DNS for the PTR record at that name - the hostname the network owner has published for the address.',
          'We then resolve that hostname forwards. If it points back to the same IP, the result is "forward-confirmed".',
        ],
        requirements: [
          'One or more public IPv4 or IPv6 addresses - up to 20, separated by new lines, spaces or commas.',
          'The network owner must have published a PTR record; many home connections and cloud servers do not have one.',
        ],
        tips: [
          'Mail servers check forward-confirmed reverse DNS: a sending IP without a matching hostname is much more likely to be marked as spam.',
          'Hostnames often reveal the provider and region, e.g. "ec2-…compute.amazonaws.com".',
        ],
        limitations: [
          'Private and reserved addresses have no public hostname.',
          'Anyone controlling an IP block can set any PTR name - only the forward-confirmed check shows it is genuine.',
        ],
        privacy: 'The addresses you enter are sent to our server for DNS lookups. Nothing is stored.',
        examples: [
          { label: 'Google + Cloudflare DNS', input: { text: '8.8.8.8\n1.1.1.1' } },
          { label: 'IPv6 address', input: { text: '2001:4860:4860::8888' } },
        ],
      },
      faqs: [
        { q: 'Why does my IP have no hostname?', a: 'PTR records are set by whoever owns the IP block - usually your internet or hosting provider. Many do not set one, or use a generic name. You can ask your hosting provider to set a custom PTR for a server IP.' },
        { q: 'What does "forward-confirmed" mean?', a: 'The PTR hostname resolves back to the same IP address. This two-way match proves the hostname really belongs to that IP and is widely used by email servers to fight spam.' },
      ],
    },

    // 6. Hostname To IP
    {
      name: 'Hostname To IP',
      slug: 'hostname-to-ip',
      shortDesc: 'Find the IP addresses of one or many hostnames',
      longDesc: 'Resolve hostnames to their IPv4 and IPv6 addresses, with aliases (CNAME) and cache times - for up to 20 hostnames at once.',
      type: 'TEXT',
      mode: 'SERVER',
      processorConfig: {
        ...server,
        hideText: true,
        compactInput: true,
        runLabel: 'Look up',
        inputLabel: 'Hostnames (one per line, up to 20)',
        placeholder: 'example.com\nwww.github.com',
      },
      guide: {
        howItWorks: [
          'Each hostname (or URL - we keep just the hostname) is checked for a CNAME alias first.',
          'Our server then asks DNS for its IPv4 (A) and IPv6 (AAAA) addresses.',
          'We list every address with its TTL, so you can see how long it is cached.',
        ],
        requirements: ['One or more hostnames, separated by new lines, spaces or commas (up to 20).', 'The hostnames must exist in public DNS.'],
        tips: [
          'A CNAME shows the hostname is an alias - common for sites on CDNs and hosting platforms (e.g. *.vercel.app, *.cloudfront.net).',
          'Multiple IPs usually mean load balancing or a CDN; each visitor may be sent to a different one.',
          'No IPv6 addresses? The site is only reachable over IPv4.',
        ],
        limitations: ['CDNs may return different IPs depending on where the query comes from, so your computer can get different addresses than our server.'],
        privacy: 'The hostnames you enter are sent to our server for DNS lookups. Nothing is stored.',
        examples: [
          { label: 'example.com', input: { text: 'example.com' } },
          { label: 'www.github.com (CNAME)', input: { text: 'www.github.com' } },
          { label: 'Several at once', input: { text: 'google.com\ncloudflare.com\nwikipedia.org' } },
        ],
      },
      faqs: [
        { q: 'Why does a website have several IP addresses?', a: 'Large sites spread traffic across many servers or use a content delivery network (CDN). DNS hands out several addresses so visitors can be balanced between them.' },
        { q: 'What is the difference between this and DNS Lookup?', a: 'Hostname To IP focuses on addresses and handles many hostnames at once. DNS Lookup shows any record type (MX, TXT, NS…) for a single domain and lets you choose the resolver.' },
      ],
    },

    // 7. MX Lookup
    {
      name: 'MX Lookup',
      slug: 'mx-lookup',
      shortDesc: 'Find a domain\'s mail servers and check SPF and DMARC',
      longDesc:
        'See which mail servers receive email for a domain, in priority order, and check its SPF and DMARC records - the basics of email deliverability and anti-spoofing.',
      type: 'NETWORK',
      mode: 'SERVER',
      processorConfig: { ...server, hideText: true, inputLabel: 'Domain or email address', placeholder: 'gmail.com or someone@gmail.com', runLabel: 'Look up' },
      guide: {
        howItWorks: [
          'You enter a domain, or an email address - we take the part after the @.',
          'Our server queries the domain\'s MX records: the mail servers that accept its email, each with a priority (lower is tried first).',
          'We resolve each mail server to its IP address.',
          'We also read the domain\'s SPF record (which servers may send its email) and DMARC record (what receivers should do with fakes).',
        ],
        requirements: ['A domain name or an email address.'],
        tips: [
          'No MX records means the domain cannot receive email (mail may fall back to its A record, but most senders give up).',
          'A domain without SPF and DMARC is easy to spoof. Aim for an SPF record and a DMARC policy of "quarantine" or "reject".',
          'Google Workspace domains show *.google.com mail servers; Microsoft 365 shows *.protection.outlook.com.',
        ],
        limitations: [
          'This shows published DNS settings only - it does not test whether a mailbox exists or send any email.',
          'Use Online SMTP Test to check that a mail server is actually responding.',
        ],
        privacy: 'The domain is sent to our server for DNS lookups. If you enter an email address, only the domain part is used. Nothing is stored.',
        examples: [
          { label: 'gmail.com', input: { target: 'gmail.com' } },
          { label: 'outlook.com', input: { target: 'outlook.com' } },
          { label: 'From an email address', input: { target: 'someone@github.com' } },
        ],
      },
      faqs: [
        { q: 'What is an MX record?', a: 'A Mail eXchanger record tells other servers where to deliver email for a domain. Several MX records with different priorities provide backups.' },
        { q: 'What are SPF and DMARC?', a: 'SPF lists the servers allowed to send email for a domain. DMARC tells receiving servers what to do with messages that fail SPF/DKIM checks: nothing (none), send to spam (quarantine) or block them (reject).' },
        { q: 'What is a "null MX"?', a: 'A single MX record pointing to "." means the domain explicitly accepts no email (RFC 7505). Senders get an immediate bounce instead of retrying.' },
      ],
    },

    // 8. User Agent Finder
    {
      name: 'User Agent Finder',
      slug: 'user-agent-finder',
      shortDesc: 'See and decode a browser user agent string',
      longDesc:
        'See your own user agent - plus the real OS version and device model from Client Hints - or paste any user agent string to identify the browser, engine, operating system, device type and bots.',
      type: 'TEXT',
      processorConfig: {
        module: 'web',
        hideText: true,
        compactInput: true,
        allowEmptyInput: true,
        runLabel: 'Analyse',
        inputLabel: 'User agent (leave empty to use yours)',
        placeholder: 'Mozilla/5.0 (...)',
      },
      guide: {
        howItWorks: [
          'If you leave the box empty, your browser\'s own user agent string is used. Otherwise paste any user agent, e.g. from a server log.',
          'The string is matched against known patterns to identify the browser and version, rendering engine, operating system and device type.',
          'Known crawlers (Googlebot, Bingbot, GPTBot…) are flagged as bots.',
          'For your own browser, Chromium-based browsers also share Client Hints - the real platform version, CPU and device model.',
        ],
        requirements: ['Nothing for your own browser. To analyse another, paste its full user agent string.'],
        tips: [
          'Server logs record a user agent for every request - paste one here to see what visited your site.',
          'Chrome, Edge and Opera report a frozen OS version in the user agent; trust the Client Hints rows for the real one.',
        ],
        limitations: [
          'User agents are easy to fake, so a string claiming to be Googlebot is not proof it is Google. Verify bots with IP To Hostname (forward-confirmed).',
          'Client Hints are only available for your own browser, and only in Chromium-based browsers.',
        ],
        examples: [
          { label: 'iPhone Safari', input: { text: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1' } },
          { label: 'Googlebot', input: { text: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' } },
          { label: 'Firefox on Linux', input: { text: 'Mozilla/5.0 (X11; Linux x86_64; rv:125.0) Gecko/20100101 Firefox/125.0' } },
        ],
      },
      faqs: [
        { q: 'What is a user agent?', a: 'A short text your browser sends with every request, describing the browser, its version and the operating system. Websites use it for statistics and to adapt content.' },
        { q: 'Why does my Mac show "10.15.7" when I have a newer macOS?', a: 'To reduce fingerprinting, Chrome-based browsers freeze the OS version in the user agent. The Client Hints rows show your actual version.' },
      ],
    },

    // 9. Whats My IP
    {
      name: 'Whats My IP',
      slug: 'whats-my-ip',
      shortDesc: 'Find your public IP address and internet provider',
      longDesc: 'See the public IP address your traffic comes from, its version, your internet provider and country, and your reverse DNS hostname.',
      type: 'NETWORK',
      mode: 'SERVER',
      featured: true,
      processorConfig: { ...server, noTextInput: true, injectClientInfo: true, hideText: true, runLabel: 'Show my IP' },
      guide: {
        howItWorks: [
          'When you click the button, your browser sends a request to our server.',
          'The server reads the IP address the request came from - your public IP as the internet sees it.',
          'We look up which provider and country the address belongs to (via the public RDAP registry) and its reverse DNS hostname.',
        ],
        requirements: ['Nothing - just click the button.'],
        tips: [
          'Using a VPN or proxy? You will see the VPN server\'s IP and provider - a quick way to confirm the VPN is working.',
          'Most home connections get a new public IP from time to time; check again after restarting your router.',
          'Your devices at home all share this one public IP; inside your network they use private addresses like 192.168.x.x.',
        ],
        limitations: [
          'Only the IP your request arrived from is shown. If you have both IPv4 and IPv6, your browser decides which one to use.',
          'Provider and country come from registry data and may not match your exact location.',
        ],
        privacy: 'Your IP address is read from your request to show it back to you. It is not stored.',
      },
      faqs: [
        { q: 'What is a public IP address?', a: 'The address your router uses on the internet. Every website you visit sees it. Devices inside your home share it and use private addresses among themselves.' },
        { q: 'Why does it show "Local (this computer)"?', a: 'You are running the site on your own computer, so your request never leaves the machine and arrives from the loopback address (::1 or 127.0.0.1). On the live site it shows your real public IP.' },
        { q: 'How do I hide my IP?', a: 'Use a VPN or the Tor Browser. Websites then see the VPN or Tor exit server\'s IP instead of yours.' },
      ],
    },

    // 10. Open Port Checker
    {
      name: 'Open Port Checker',
      slug: 'open-port-checker',
      shortDesc: 'Check if ports are open on a server',
      longDesc:
        'Test whether up to 10 TCP ports are open, closed or filtered on a public server - pick a preset like "Web" or "Email", or enter your own ports. Handy for firewall and port-forwarding checks.',
      type: 'NETWORK',
      mode: 'SERVER',
      processorConfig: {
        ...server,
        hideText: true,
        inputLabel: 'Hostname or IP',
        placeholder: 'example.com or your public IP',
        runLabel: 'Check ports',
        options: [
          select('preset', 'Ports to check', [
            ['custom', 'Custom ports'],
            ['web', 'Web (80, 443, 8080, 8443)'],
            ['mail', 'Email (25, 465, 587, 110, 995, 143, 993)'],
            ['remote', 'Remote access (22, 3389, 5900, 23)'],
            ['database', 'Databases (3306, 5432, 1433, 27017, 6379)'],
            ['files', 'File sharing (21, 22, 445, 2049)'],
          ]),
          when(field('ports', 'Ports (comma separated, up to 10)', 'text', { default: '80, 443', placeholder: '80, 443, 8080' }), 'preset', 'custom'),
        ],
      },
      guide: {
        howItWorks: [
          'Our server resolves the hostname and tries to open a TCP connection to each port at the same time.',
          'If the connection succeeds, the port is OPEN - a program is listening and reachable.',
          'If the server actively refuses, the port is CLOSED - reachable host, but nothing listening.',
          'If there is no answer within 4 seconds, the port is FILTERED - usually a firewall silently dropping the traffic.',
        ],
        requirements: [
          'A public hostname or IP address. To test your home connection, use your public IP from Whats My IP.',
          'Up to 10 ports per check, or one of the presets.',
        ],
        tips: [
          'Setting up port forwarding? Start the program on your computer first - a forwarded port shows as closed if nothing is listening.',
          'Databases (3306, 5432, 27017, 6379) and remote desktop (3389) should normally NOT be open to the internet.',
          'Only check servers you own or have permission to test.',
        ],
        limitations: [
          'Only TCP ports are tested; UDP services (like most games and VPNs) cannot be checked this way.',
          'Private and local addresses cannot be checked, since they are not reachable from the internet.',
        ],
        privacy: 'The host and ports are sent to our server, which makes one connection attempt per port. Nothing is stored.',
        examples: [
          { label: 'Web ports on example.com', input: { target: 'example.com', preset: 'web' } },
          { label: 'Mail ports on gmail-smtp-in.l.google.com', input: { target: 'gmail-smtp-in.l.google.com', preset: 'mail' } },
          { label: 'Custom: 22, 443', input: { target: 'github.com', preset: 'custom', ports: '22, 443' } },
        ],
      },
      faqs: [
        { q: 'What is the difference between closed and filtered?', a: 'Closed means the server answered "nothing is listening here". Filtered means no answer at all - a firewall dropped the request - so you cannot tell whether a service is behind it.' },
        { q: 'My port forwarding is set up but the port shows closed. Why?', a: 'The program must be running and listening on that port, your computer\'s firewall must allow it, and your internet provider must not block it or put you behind carrier-grade NAT (check your router\'s WAN IP against Whats My IP).' },
        { q: 'Is port scanning legal?', a: 'Checking your own servers is fine. Scanning systems you do not own may break terms of service or laws in some countries - only test hosts you have permission to test.' },
      ],
    },

    // 11. IP Subnet Calculator
    {
      name: 'IP Subnet Calculator',
      slug: 'ip-subnet-calculator',
      shortDesc: 'Calculate IPv4 and IPv6 subnet ranges, masks and hosts',
      longDesc:
        'Enter an IPv4 or IPv6 address with a prefix (CIDR) or subnet mask to get the network and broadcast addresses, usable host range, masks and address count - and split a network into smaller subnets.',
      type: 'TEXT',
      processorConfig: {
        module: 'web',
        hideText: true,
        compactInput: true,
        runLabel: 'Calculate',
        inputLabel: 'IP address / prefix',
        placeholder: '192.168.1.10/24 or 2001:db8::/48',
        options: [field('splitPrefix', 'Split into subnets of size / (optional)', 'number', { min: 1, max: 128, placeholder: 'e.g. 26' })],
      },
      guide: {
        howItWorks: [
          'The address and prefix length (the "/24" part) are read. For IPv4 you can also give a subnet mask, like 10.0.0.1 255.255.240.0.',
          'The prefix says how many leading bits identify the network. The remaining bits number the hosts inside it.',
          'From that we compute the network address, broadcast address, first and last usable hosts, masks and the number of addresses.',
          'If you enter a larger prefix to split into, the network is divided into equal subnets and each one is listed (up to 256).',
        ],
        requirements: [
          'An IPv4 address with /prefix (0-32) or a subnet mask, or an IPv6 address with /prefix (0-128).',
          'To split, a new prefix larger than the current one - e.g. split a /24 into /26 subnets.',
        ],
        tips: [
          'A /24 (255.255.255.0) holds 254 usable hosts; each extra bit halves it: /25 = 126, /26 = 62, /27 = 30.',
          '/31 and /32 have no network or broadcast address - they are used for point-to-point links and single hosts.',
          'IPv6 LANs normally use /64; providers often hand out a /48 or /56 to split into /64s.',
        ],
        limitations: ['When splitting into more than 256 subnets, only the first 256 are listed (the total count is still shown).'],
        examples: [
          { label: '192.168.1.10/24', input: { text: '192.168.1.10/24' } },
          { label: 'With a subnet mask', input: { text: '10.0.0.1 255.255.240.0' } },
          { label: 'Split /24 into /26', input: { text: '192.168.0.0/24', splitPrefix: 26 } },
          { label: 'IPv6 /48', input: { text: '2001:db8:abcd::/48' } },
        ],
      },
      faqs: [
        { q: 'What does /24 mean?', a: 'It is CIDR notation: the first 24 bits of the address identify the network, leaving 8 bits (256 addresses) for hosts. It is the same as the subnet mask 255.255.255.0.' },
        { q: 'Why are there 2 fewer usable hosts than addresses?', a: 'In IPv4, the first address identifies the network and the last is the broadcast address, so neither can be given to a device (except in /31 and /32 networks).' },
        { q: 'What is a wildcard mask?', a: 'The inverse of the subnet mask (0.0.0.255 for a /24). Cisco access lists and OSPF use it to match address ranges.' },
      ],
    },
  ],
};
