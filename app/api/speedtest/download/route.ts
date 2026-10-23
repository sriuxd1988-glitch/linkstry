import { NextRequest, NextResponse } from 'next/server';
import { limitSpeedTest, MAX_DOWNLOAD_BYTES, NO_STORE, randomPayload } from '@/lib/speedtest-server';

export const dynamic = 'force-dynamic';

/** Sends ?bytes= of random data (up to 25 MB) for the download measurement */
export function GET(request: NextRequest) {
  const limited = limitSpeedTest(request, 'large');
  if (limited) return limited;
  const requested = Number(request.nextUrl.searchParams.get('bytes'));
  const size = Number.isFinite(requested) ? Math.min(Math.max(Math.floor(requested), 1), MAX_DOWNLOAD_BYTES) : 1024 * 1024;
  const data = randomPayload();
  // A view into the shared buffer - no copy per request
  const body = new Uint8Array(data.buffer as ArrayBuffer, data.byteOffset, size);
  return new NextResponse(body, { headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(size), ...NO_STORE } });
}
