import type { ToolDefinition } from '@/types/tool';

/**
 * Only calculators can be embedded: they run in the browser and need no server work per use.
 * Tools limited to accounts or paid plans are never embeddable, since other sites can't sign visitors in.
 */
export const isEmbeddable = (tool: Pick<ToolDefinition, 'status' | 'processorConfig' | 'access'>) =>
  tool.status === 'PUBLISHED' && (tool.access ?? 'PUBLIC') === 'PUBLIC' && tool.processorConfig?.layout === 'calculator' && !tool.processorConfig?.widget;

/** Copy-and-paste code for another website: the iframe, a small resize script and a credit link */
export function embedCode(o: { origin: string; slug: string; name: string; theme: 'auto' | 'light' | 'dark'; height: number; siteName?: string }) {
  const src = `${o.origin}/embed/${o.slug}${o.theme === 'auto' ? '' : `?theme=${o.theme}`}`;
  const id = `alltools-${o.slug}`;
  return [
    `<iframe id="${id}" src="${src}" title="${o.name}" width="100%" height="${o.height}" style="border:0;max-width:760px" loading="lazy"></iframe>`,
    `<p style="font-size:12px"><a href="${o.origin}/tools/${o.slug}">${o.name}</a> by ${o.siteName ?? 'AllTools'}</p>`,
    `<script>window.addEventListener('message',function(e){if(e.origin==='${o.origin}'&&e.data&&e.data.type==='alltools:height'&&e.data.slug==='${o.slug}'){document.getElementById('${id}').style.height=e.data.height+'px'}});</script>`,
  ].join('\n');
}
