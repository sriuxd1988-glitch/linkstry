import 'server-only';
import dns from 'dns/promises';
import net from 'net';
import tls from 'tls';
import http from 'http';
import https from 'https';
import { isIpBlocked } from '@/lib/security';
import { ToolError } from '@/lib/processors/define';

/**
 * Outbound networking for server-side tools, with SSRF protection.
 *
 * Every connection goes to an IP address that was resolved and checked first
 * (the socket is pinned to it), so a hostname can't be switched to an internal
 * address between the check and the request (DNS rebinding).
 */

const DEFAULT_TIMEOUT = 10_000;

export interface ResolvedHost {
  hostname: string;
  ip: string;
  family: 4 | 6;
  all: string[];
}

/** Resolve a hostname (or IP literal) and make sure every address is public */
export async function resolvePublic(host: string): Promise<ResolvedHost> {
  const hostname = host.trim().toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (!hostname) throw new ToolError('Enter a hostname or IP address', 'MISSING_HOST');
  if (hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new ToolError('Local and internal hosts cannot be checked', 'BLOCKED_HOST');
  }

  let addresses: { address: string; family: number }[];
  if (net.isIP(hostname)) {
    addresses = [{ address: hostname, family: net.isIP(hostname) }];
  } else {
    try {
      addresses = await dns.lookup(hostname, { all: true, verbatim: true });
    } catch {
      throw new ToolError(`Could not resolve "${hostname}"`, 'DNS_FAILED');
    }
  }
  if (!addresses.length) throw new ToolError(`"${hostname}" has no addresses`, 'DNS_FAILED');
  if (addresses.some((a) => isIpBlocked(a.address))) {
    throw new ToolError('This host points to a private or reserved network address, which cannot be checked', 'BLOCKED_IP');
  }
  const first = addresses.find((a) => a.family === 4) ?? addresses[0];
  return { hostname, ip: first.address, family: first.family as 4 | 6, all: addresses.map((a) => a.address) };
}

/** Normalise user input into an http(s) URL; adds https:// when no scheme is given */
export function parseHttpUrl(input: string): URL {
  const raw = input.trim();
  if (!raw) throw new ToolError('Enter a URL', 'MISSING_URL');
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    throw new ToolError(`"${raw}" is not a valid URL`, 'INVALID_URL');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new ToolError('Only http:// and https:// URLs can be checked', 'INVALID_URL');
  }
  if (url.username || url.password) throw new ToolError('URLs with embedded credentials are not allowed', 'INVALID_URL');
  return url;
}

export interface HttpResponse {
  url: string;
  status: number;
  statusText: string;
  headers: Record<string, string>;
  /** Raw (still compressed, if the server compressed it) body bytes, up to maxBytes */
  body: Buffer;
  truncated: boolean;
  timeMs: number;
  /** From sending the request to the first response byte (connect + TLS + server time) */
  ttfbMs: number;
  /** Time taken to resolve the hostname */
  dnsMs: number;
  ip: string;
  httpVersion: string;
}

export interface HttpOptions {
  method?: 'GET' | 'HEAD';
  headers?: Record<string, string>;
  maxBytes?: number;
  timeoutMs?: number;
}

/** A single HTTP request (no redirects, no decompression) to a checked, pinned IP */
export async function httpRequest(input: string | URL, opts: HttpOptions = {}): Promise<HttpResponse> {
  const url = typeof input === 'string' ? parseHttpUrl(input) : input;
  const dnsStarted = performance.now();
  const resolved = await resolvePublic(url.hostname);
  const dnsMs = Math.round(performance.now() - dnsStarted);
  const maxBytes = opts.maxBytes ?? 2 * 1024 * 1024;
  const started = performance.now();
  const lib = url.protocol === 'https:' ? https : http;

  return new Promise<HttpResponse>((resolve, reject) => {
    const req = lib.request(
      url,
      {
        method: opts.method ?? 'GET',
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; AllToolsBot/1.0; +https://alltools.local/about)',
          Accept: '*/*',
          ...opts.headers,
        },
        timeout: opts.timeoutMs ?? DEFAULT_TIMEOUT,
        // Pin the socket to the address we already checked
        lookup: (_host, _options, cb: any) => {
          if (_options && (_options as any).all) cb(null, [{ address: resolved.ip, family: resolved.family }]);
          else cb(null, resolved.ip, resolved.family);
        },
        servername: net.isIP(url.hostname) ? undefined : url.hostname,
      },
      (res) => {
        const ttfbMs = Math.round(performance.now() - started);
        const chunks: Buffer[] = [];
        let size = 0;
        let truncated = false;
        res.on('data', (chunk: Buffer) => {
          if (size >= maxBytes) {
            truncated = true;
            res.destroy();
            return;
          }
          chunks.push(chunk.subarray(0, maxBytes - size));
          size += Math.min(chunk.length, maxBytes - size);
        });
        const finish = () =>
          resolve({
            url: url.toString(),
            status: res.statusCode ?? 0,
            statusText: res.statusMessage ?? '',
            headers: Object.fromEntries(Object.entries(res.headers).map(([k, v]) => [k, Array.isArray(v) ? v.join(', ') : v ?? ''])),
            body: Buffer.concat(chunks),
            truncated,
            timeMs: Math.round(performance.now() - started),
            ttfbMs,
            dnsMs,
            ip: resolved.ip,
            httpVersion: res.httpVersion,
          });
        res.on('end', finish);
        res.on('close', finish);
        res.on('error', (e) => (truncated ? finish() : reject(e)));
      }
    );
    req.on('timeout', () => req.destroy(new ToolError('The server took too long to respond', 'TIMEOUT')));
    req.on('error', (e) => reject(e instanceof ToolError ? e : new ToolError(friendlyNetError(e), 'NETWORK_ERROR')));
    req.end();
  });
}

export interface Hop {
  url: string;
  status: number;
  statusText: string;
  location?: string;
  timeMs: number;
  ip: string;
}

/** Follow redirects one hop at a time, re-checking every destination */
export async function followRedirects(input: string, opts: HttpOptions & { maxHops?: number } = {}) {
  const hops: Hop[] = [];
  let url = parseHttpUrl(input);
  let last: HttpResponse | null = null;
  for (let i = 0; i <= (opts.maxHops ?? 10); i++) {
    last = await httpRequest(url, { ...opts, maxBytes: opts.maxBytes ?? 64 * 1024 });
    const location = last.headers.location;
    hops.push({ url: url.toString(), status: last.status, statusText: last.statusText, location, timeMs: last.timeMs, ip: last.ip });
    if (last.status < 300 || last.status >= 400 || !location) return { hops, final: last };
    url = parseHttpUrl(new URL(location, url).toString());
    // Name the loop instead of just running out of hops
    const seen = hops.findIndex((h) => h.url === url.toString());
    if (seen !== -1) {
      const loop = [...hops.slice(seen).map((h) => h.url), url.toString()].join(' → ');
      throw new ToolError(`Redirect loop: ${loop}`, 'REDIRECT_LOOP');
    }
  }
  throw new ToolError(`Stopped after ${opts.maxHops ?? 10} redirects (possible redirect loop)`, 'TOO_MANY_REDIRECTS');
}

/** Open a TCP connection to measure reachability and connect time */
export async function tcpConnect(host: string, port: number, timeoutMs = 5000) {
  const resolved = await resolvePublic(host);
  const started = performance.now();
  return new Promise<{ open: boolean; timeMs: number; ip: string; error?: string }>((resolve) => {
    const socket = net.connect({ host: resolved.ip, port, timeout: timeoutMs });
    const done = (open: boolean, error?: string) => {
      socket.destroy();
      resolve({ open, timeMs: Math.round(performance.now() - started), ip: resolved.ip, error });
    };
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false, 'Timed out (filtered or host down)'));
    socket.once('error', (e: NodeJS.ErrnoException) => done(false, e.code === 'ECONNREFUSED' ? 'Connection refused (closed)' : friendlyNetError(e)));
  });
}

/** Fetch the TLS certificate a server presents (one retry if the server resets the connection) */
export async function tlsCertificate(host: string, port = 443, timeoutMs = 10_000) {
  const resolved = await resolvePublic(host);
  try {
    return await tlsHandshake(resolved, port, timeoutMs);
  } catch (e) {
    if ((e as ToolError).code !== 'TLS_RESET') throw e;
    await new Promise((r) => setTimeout(r, 750));
    return tlsHandshake(resolved, port, timeoutMs);
  }
}

function tlsHandshake(resolved: ResolvedHost, port: number, timeoutMs: number) {
  return new Promise<{ cert: tls.DetailedPeerCertificate; protocol: string | null; cipher: tls.CipherNameAndProtocol; authorized: boolean; authorizationError?: string; ip: string }>(
    (resolve, reject) => {
      const socket = tls.connect({
        host: resolved.ip,
        port,
        servername: net.isIP(resolved.hostname) ? undefined : resolved.hostname,
        timeout: timeoutMs,
        // Inspect invalid certificates too; validity is reported, not enforced
        rejectUnauthorized: false,
      });
      socket.once('secureConnect', () => {
        const result = {
          cert: socket.getPeerCertificate(true),
          protocol: socket.getProtocol(),
          cipher: socket.getCipher(),
          authorized: socket.authorized,
          authorizationError: socket.authorizationError ? String(socket.authorizationError) : undefined,
          ip: resolved.ip,
        };
        socket.end();
        resolve(result);
      });
      socket.once('timeout', () => {
        socket.destroy();
        reject(new ToolError('Timed out connecting to the server', 'TIMEOUT'));
      });
      socket.once('error', (e: NodeJS.ErrnoException) => reject(new ToolError(friendlyNetError(e), e.code === 'ECONNRESET' ? 'TLS_RESET' : 'TLS_ERROR')));
    }
  );
}

export interface SmtpProbeResult {
  banner: string;
  ehlo: string;
  /** EHLO reply after STARTTLS (servers often list AUTH only once encrypted) */
  ehloTls?: string;
  transcript: string[];
  connectMs: number;
  ip: string;
  /** Implicit TLS (port 465) */
  tls: boolean;
  starttls?: { ok: boolean; protocol?: string | null; cert?: tls.DetailedPeerCertificate; authorized?: boolean; authorizationError?: string; error?: string };
}

/** Talk to an SMTP server: read the banner, send EHLO, optionally upgrade with STARTTLS, then QUIT */
export async function smtpProbe(host: string, port: number, timeoutMs = 10_000, opts: { starttls?: boolean } = {}): Promise<SmtpProbeResult> {
  const resolved = await resolvePublic(host);
  const started = performance.now();
  let socket: net.Socket =
    port === 465
      ? tls.connect({ host: resolved.ip, port, servername: resolved.hostname, rejectUnauthorized: false, timeout: timeoutMs })
      : net.connect({ host: resolved.ip, port, timeout: timeoutMs });

  const transcript: string[] = [];
  let buffer = '';
  const waitForReply = () =>
    new Promise<string>((resolve, reject) => {
      const conn = socket;
      const onData = (d: Buffer) => {
        buffer += d.toString('utf8');
        // A reply ends with a line like "250 ..." (code + space)
        const lines = buffer.split(/\r?\n/);
        const end = lines.findIndex((l) => /^\d{3} /.test(l));
        if (end >= 0) {
          const reply = lines.slice(0, end + 1).join('\n');
          buffer = lines.slice(end + 1).join('\n');
          cleanup();
          resolve(reply);
        }
      };
      const onError = (e: Error) => {
        cleanup();
        reject(new ToolError(friendlyNetError(e), 'SMTP_ERROR'));
      };
      const onTimeout = () => {
        cleanup();
        reject(new ToolError('The mail server did not respond in time', 'TIMEOUT'));
      };
      const cleanup = () => {
        conn.off('data', onData);
        conn.off('error', onError);
        conn.off('timeout', onTimeout);
      };
      conn.on('data', onData);
      conn.once('error', onError);
      conn.once('timeout', onTimeout);
    });
  const send = (line: string) => {
    socket.write(`${line}\r\n`);
    transcript.push(`C: ${line}`);
  };

  try {
    const banner = await waitForReply();
    transcript.push(`S: ${banner}`);
    const connectMs = Math.round(performance.now() - started);
    send('EHLO alltools.local');
    const ehlo = await waitForReply();
    transcript.push(`S: ${ehlo}`);
    const result: SmtpProbeResult = { banner, ehlo, transcript, connectMs, ip: resolved.ip, tls: port === 465 };

    if (opts.starttls && port !== 465 && /^250[- ]STARTTLS\s*$/im.test(ehlo)) {
      send('STARTTLS');
      const ready = await waitForReply();
      transcript.push(`S: ${ready}`);
      if (!ready.startsWith('220')) {
        result.starttls = { ok: false, error: ready };
      } else {
        const plain = socket;
        // Upgrade the same connection; certificate problems are reported, not enforced
        const secure = await new Promise<tls.TLSSocket>((resolve, reject) => {
          const t = tls.connect({ socket: plain, servername: resolved.hostname, rejectUnauthorized: false, timeout: timeoutMs });
          t.once('secureConnect', () => resolve(t));
          t.once('error', (e) => reject(new ToolError(friendlyNetError(e), 'TLS_ERROR')));
        }).catch((e: Error) => e);
        if (secure instanceof Error) {
          result.starttls = { ok: false, error: secure.message };
        } else {
          socket = secure;
          transcript.push(`   (TLS handshake: ${secure.getProtocol()})`);
          result.starttls = {
            ok: true,
            protocol: secure.getProtocol(),
            cert: secure.getPeerCertificate(true),
            authorized: secure.authorized,
            authorizationError: secure.authorizationError ? String(secure.authorizationError) : undefined,
          };
          send('EHLO alltools.local');
          result.ehloTls = await waitForReply();
          transcript.push(`S: ${result.ehloTls}`);
        }
      }
    }
    send('QUIT');
    return result;
  } finally {
    socket.destroy();
  }
}

function friendlyNetError(e: Error & { code?: string }): string {
  switch (e.code) {
    case 'ECONNREFUSED':
      return 'Connection refused';
    case 'ECONNRESET':
      return 'The connection was reset by the server';
    case 'ETIMEDOUT':
      return 'The connection timed out';
    case 'EHOSTUNREACH':
    case 'ENETUNREACH':
      return 'The host is unreachable';
    case 'ENOTFOUND':
      return 'The host was not found';
    case 'CERT_HAS_EXPIRED':
      return 'The certificate has expired';
    default:
      return e.message || 'Network error';
  }
}
