import 'server-only';
import { randomBytes } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { rateLimit } from './rate-limit';

/**
 * Shared pieces of the Internet Speed Test endpoints. Each test makes many short requests,
 * so the limit is generous per minute but stops one visitor from using the server as free bandwidth.
 */

export const MAX_DOWNLOAD_BYTES = 25 * 1024 * 1024;
export const MAX_UPLOAD_BYTES = 32 * 1024 * 1024;

export const NO_STORE = { 'Cache-Control': 'no-store, no-transform', Pragma: 'no-cache' };

/** Random data does not compress, so proxies and the CDN cannot make the test look faster */
let payload: Buffer | null = null;
export const randomPayload = () => (payload ??= randomBytes(MAX_DOWNLOAD_BYTES));

export function limitSpeedTest(request: NextRequest, weight: 'small' | 'large'): NextResponse | null {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || request.headers.get('x-real-ip') || '::1';
  // About 10 full tests a minute; pings are cheap and get their own budget
  const limit = weight === 'small' ? rateLimit(`speed-ping:${ip}`, 300, 60_000) : rateLimit(`speed:${ip}`, 400, 60_000);
  if (limit.ok) return null;
  return NextResponse.json({ error: `Too many speed tests. Please wait ${limit.retryAfterSec} seconds.` }, { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec), ...NO_STORE } });
}
