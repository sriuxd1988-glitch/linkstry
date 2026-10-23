import { NextRequest, NextResponse } from 'next/server';
import { limitSpeedTest, MAX_UPLOAD_BYTES, NO_STORE } from '@/lib/speedtest-server';

export const dynamic = 'force-dynamic';

/** Reads and discards the uploaded data (nothing is stored), reporting how much arrived */
export async function POST(request: NextRequest) {
  const limited = limitSpeedTest(request, 'large');
  if (limited) return limited;
  if (!request.body) return NextResponse.json({ bytes: 0 }, { headers: NO_STORE });
  const reader = request.body.getReader();
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > MAX_UPLOAD_BYTES) {
      await reader.cancel();
      return NextResponse.json({ error: 'Upload too large' }, { status: 413, headers: NO_STORE });
    }
  }
  return NextResponse.json({ bytes }, { headers: NO_STORE });
}
