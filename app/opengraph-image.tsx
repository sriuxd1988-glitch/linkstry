import { OG_SIZE, renderOgImage } from '@/lib/og';
import { prisma } from '@/lib/prisma';
import { getSiteConfig } from '@/lib/site-config-server';

export const alt = 'Free online tools and utilities';
export const size = OG_SIZE;
export const contentType = 'image/png';

/** The default share image: the one uploaded in Branding, or a generated card with the site name */
export default async function OpengraphImage() {
  const { branding, design } = await getSiteConfig();
  if (branding.ogImage) {
    const media = await prisma.media.findUnique({ where: { id: branding.ogImage }, select: { data: true, mimeType: true } });
    if (media) return new Response(new Uint8Array(media.data), { headers: { 'Content-Type': media.mimeType } });
  }
  return renderOgImage({
    eyebrow: 'Free online tools',
    title: 'Everyday tools that respect your time and your data',
    description: 'Encoders, formatters, converters, image tools, generators and network lookups. Most run entirely in your browser.',
    brand: { name: branding.siteName, color: design.primary },
  });
}
