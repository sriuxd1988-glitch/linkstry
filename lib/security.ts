import { DEFAULT_SECURITY_CONFIG, SecurityConfig } from '@/types/tool';

import { BlockList, isIP } from 'net';

export { DEFAULT_SECURITY_CONFIG };

/**
 * SSRF Protection & Network Security Utilities
 *
 * This module provides utilities to protect against Server-Side Request Forgery (SSRF)
 * and other network-based attacks when tools make outbound requests.
 */

// Private/reserved IP ranges (CIDR notation)
const BLOCKED_IP_RANGES = [
  '127.0.0.0/8',       // Loopback
  '10.0.0.0/8',        // Private Class A
  '172.16.0.0/12',     // Private Class B
  '192.168.0.0/16',    // Private Class C
  '169.254.0.0/16',    // Link-local
  '::1/128',           // IPv6 loopback
  'fc00::/7',          // IPv6 private (ULA)
  'fe80::/10',         // IPv6 link-local
  '::/128',            // IPv6 unspecified
  '100.64.0.0/10',     // Carrier-grade NAT
  '0.0.0.0/8',         // Current network (RFC 1122)
  '224.0.0.0/4',       // Multicast
  '240.0.0.0/4',       // Reserved
];

// Allowed schemes for outbound requests
const ALLOWED_SCHEMES = ['http:', 'https:'];

/**
 * Check if an IP address is in a blocked range.
 * The built-in ranges are always applied; custom ranges add to them.
 */
export function isIpBlocked(ip: string, customBlockedRanges?: string[]): boolean {
  const family = isIP(ip);
  if (family === 0) return true; // Block anything that isn't a valid IP

  const list = new BlockList();
  for (const range of [...BLOCKED_IP_RANGES, ...(customBlockedRanges || [])]) {
    const [address, prefix] = range.split('/');
    const type = isIP(address) === 6 ? 'ipv6' : 'ipv4';
    list.addSubnet(address, parseInt(prefix, 10), type);
  }

  if (family === 4) return list.check(ip, 'ipv4');

  // IPv4-mapped IPv6 (::ffff:a.b.c.d or ::ffff:7f00:1) must be checked as IPv4 too
  const mapped = ipv4FromMappedIpv6(ip);
  if (mapped && list.check(mapped, 'ipv4')) return true;

  return list.check(ip, 'ipv6');
}

function ipv4FromMappedIpv6(ip: string): string | null {
  const match = ip.toLowerCase().match(/^(?:0{0,4}:){0,5}:?ffff:(.+)$/);
  if (!match) return null;
  const tail = match[1];
  if (isIP(tail) === 4) return tail;
  const hex = tail.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (!hex) return null;
  const hi = parseInt(hex[1], 16);
  const lo = parseInt(hex[2], 16);
  return `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
}

/**
 * Validate and sanitize a URL for outbound requests
 */
export function validateOutboundUrl(
  url: string,
  config: SecurityConfig = DEFAULT_SECURITY_CONFIG
): { valid: boolean; url?: URL; error?: string } {
  try {
    const parsed = new URL(url);

    // Check scheme
    if (!ALLOWED_SCHEMES.includes(parsed.protocol)) {
      return { valid: false, error: `Protocol ${parsed.protocol} not allowed` };
    }

    // Check hostname
    if (!parsed.hostname) {
      return { valid: false, error: 'Missing hostname' };
    }

    // Block localhost and common local hostnames
    const blockedHosts = ['localhost', 'localhost.localdomain', '127.0.0.1', '::1', '0.0.0.0'];
    if (blockedHosts.includes(parsed.hostname.toLowerCase())) {
      return { valid: false, error: 'Localhost access blocked' };
    }

    // Check if IP is blocked (will be resolved at runtime)
    // We return the parsed URL and let the caller resolve and check

    return { valid: true, url: parsed };
  } catch {
    return { valid: false, error: 'Invalid URL format' };
  }
}

/**
 * Resolve hostname and check if IP is allowed
 * This should be called right before making the request
 */
export async function resolveAndValidateHostname(
  hostname: string,
  config: SecurityConfig = DEFAULT_SECURITY_CONFIG
): Promise<{ allowed: boolean; ips: string[]; error?: string }> {
  try {
    // Use dns.lookup to get IPs
    const { lookup } = await import('dns/promises');
    const result = await lookup(hostname, { all: true });

    const ips = result.map(r => r.address);
    const blocked = ips.some(ip => isIpBlocked(ip, config.blockedIps));

    if (blocked) {
      return { allowed: false, ips, error: 'Resolved IP is in blocked range' };
    }

    return { allowed: true, ips };
  } catch (error) {
    return {
      allowed: false,
      ips: [],
      error: `DNS resolution failed: ${error instanceof Error ? error.message : 'Unknown error'}`
    };
  }
}

/**
 * Create a fetch wrapper with SSRF protection
 */
export async function safeFetch(
  url: string,
  options: RequestInit = {},
  config: SecurityConfig = DEFAULT_SECURITY_CONFIG
): Promise<Response> {
  const validation = validateOutboundUrl(url, config);
  if (!validation.valid || !validation.url) {
    throw new Error(validation.error || 'Invalid URL');
  }

  // Resolve and validate hostname
  const hostname = validation.url.hostname;
  const resolved = await resolveAndValidateHostname(hostname, config);
  if (!resolved.allowed) {
    throw new Error(resolved.error || 'Hostname resolves to blocked IP');
  }

  // Set timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), config.maxExecutionTime);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      redirect: 'manual', // Don't follow redirects automatically
      headers: {
        'User-Agent': 'AllTools/1.0 (+https://alltools.local)',
        ...options.headers,
      },
    });

    // Check response size
    const contentLength = response.headers.get('content-length');
    if (contentLength && parseInt(contentLength, 10) > config.maxOutputSize) {
      throw new Error(`Response too large: ${contentLength} bytes`);
    }

    return response;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Input validation helper
 */
export function validateInputSize(input: string | Buffer, maxSize: number): boolean {
  const size = typeof input === 'string' ? Buffer.byteLength(input, 'utf8') : input.length;
  return size <= maxSize;
}

/**
 * Sanitize input for logging (remove sensitive data)
 */
export function sanitizeForLog(input: Record<string, any>): Record<string, any> {
  const sensitiveKeys = ['password', 'token', 'secret', 'key', 'authorization', 'cookie', 'apiKey', 'apikey'];
  const result: Record<string, any> = {};

  for (const [key, value] of Object.entries(input)) {
    const lowerKey = key.toLowerCase();
    if (sensitiveKeys.some(k => lowerKey.includes(k))) {
      result[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null) {
      result[key] = sanitizeForLog(value);
    } else {
      result[key] = value;
    }
  }

  return result;
}

/**
 * Rate limiting key generator
 */
export function getRateLimitKey(identifier: string, toolId: string): string {
  return `ratelimit:${toolId}:${identifier}`;
}