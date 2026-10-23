import { loadToolBySlug } from '@/lib/tool-registry';
import { renderOgImage } from '@/lib/og';

// Share image for a tool page, used unless the tool has its own image set in the admin
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tool = await loadToolBySlug(slug);
  if (!tool || tool.status !== 'PUBLISHED') return new Response('Not found', { status: 404 });

  const image = renderOgImage({ eyebrow: tool.category, title: tool.name, description: tool.shortDesc });
  image.headers.set('Cache-Control', 'public, max-age=86400, s-maxage=86400');
  return image;
}
