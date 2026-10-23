import { NextRequest, NextResponse } from 'next/server';
import { limitSpeedTest, NO_STORE } from '@/lib/speedtest-server';

export const dynamic = 'force-dynamic';

/** A tiny response for measuring round-trip time */
export function GET(request: NextRequest) {
  return limitSpeedTest(request, 'small') ?? new NextResponse(null, { status: 204, headers: NO_STORE });
}
