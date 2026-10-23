import { createHash } from 'crypto';

/**
 * Simple in-memory fixed-window rate limiter (per server process).
 * Good enough for a single Node instance; use Redis or similar when running several.
 */

const windows = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = windows.get(key);
  if (!entry || entry.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    // Opportunistic cleanup so the map doesn't grow forever
    if (windows.size > 10_000) {
      for (const [k, v] of windows) if (v.resetAt <= now) windows.delete(k);
    }
    return { ok: true, retryAfterSec: 0 };
  }
  entry.count++;
  return { ok: entry.count <= limit, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
}

/** One-way hash of an IP for storage, so raw addresses aren't kept */
export function hashIp(ip: string): string {
  return createHash('sha256').update(`alltools:${ip}`).digest('hex').slice(0, 32);
}
