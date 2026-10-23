import { OG_SIZE, renderOgImage } from '@/lib/og';

export const alt = 'AllTools - free online tools and utilities';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function OpengraphImage() {
  return renderOgImage({
    eyebrow: 'Free online tools',
    title: 'Everyday tools that respect your time and your data',
    description: 'Encoders, formatters, converters, image tools, generators and network lookups. Most run entirely in your browser.',
  });
}
