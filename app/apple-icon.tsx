import { ImageResponse } from 'next/og';
import { prisma } from '@/lib/prisma';
import { getSiteConfig } from '@/lib/site-config-server';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

// Home-screen icon for iOS: the uploaded favicon when it is a PNG, otherwise the logo on the brand colour
export default async function AppleIcon() {
  const { branding, design } = await getSiteConfig();
  if (branding.favicon) {
    const media = await prisma.media.findUnique({ where: { id: branding.favicon }, select: { data: true, mimeType: true } });
    if (media?.mimeType === 'image/png') return new Response(new Uint8Array(media.data), { headers: { 'Content-Type': 'image/png' } });
  }
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: design.primary }}>
        <svg width={120} height={120} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
          <path d="M21.8 10A10 10 0 1 1 17 3.34" />
          <path d="m9 11 3 3L22 4" />
        </svg>
      </div>
    ),
    size
  );
}
