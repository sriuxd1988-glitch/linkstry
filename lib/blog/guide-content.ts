import 'server-only';
import { loadToolBySlug } from '@/lib/tool-registry';
import type { ToolGuide } from '@/types/tool';
import type { BlogPostView } from './articles';

/**
 * Tool-specific material for a blog guide, read from the tool in the database: the same how-it-works steps, tips,
 * examples and FAQs the tool page shows, including any edits made in the admin tool editor.
 */
export interface GuideContent {
  toolName: string;
  longDesc?: string;
  runsOn: 'browser' | 'server' | 'widget';
  guide?: ToolGuide;
  faqs: { q: string; a: string }[];
}

/** The parts of a tool a guide uses */
export interface GuideTool {
  name: string;
  longDesc?: string;
  mode?: string;
  processorConfig?: Record<string, unknown>;
  guide?: ToolGuide;
  faqs?: { question: string; answer: string; status?: string }[];
}

/** Guide material from a tool (null when the tool is missing: the guide then shows its shared sections only) */
export function contentFromTool(tool: GuideTool | null, fallbackName: string): GuideContent {
  const config = tool?.processorConfig ?? {};
  return {
    toolName: tool?.name ?? fallbackName,
    longDesc: tool?.longDesc,
    runsOn: config.widget ? 'widget' : tool?.mode === 'SERVER' ? 'server' : 'browser',
    guide: tool?.guide,
    faqs: (tool?.faqs ?? []).filter((f) => (f.status ?? 'ACTIVE') === 'ACTIVE').map((f) => ({ q: f.question, a: f.answer })),
  };
}

export async function guideContent(post: BlogPostView): Promise<GuideContent> {
  const tool = post.toolSlug ? await loadToolBySlug(post.toolSlug).catch(() => null) : null;
  return contentFromTool(tool, post.title);
}

/** Words in a guide, for an honest reading time (about 230 words a minute) */
export function readingMinutes(post: BlogPostView, content: GuideContent): number {
  const g = content.guide;
  const text = [
    post.description,
    post.intro,
    content.longDesc,
    ...(g?.howItWorks ?? []),
    ...(g?.requirements ?? []),
    ...(g?.tips ?? []),
    ...(g?.limitations ?? []),
    g?.privacy,
    ...content.faqs.flatMap((f) => [f.q, f.a]),
  ]
    .filter(Boolean)
    .join(' ');
  // The shared sections of every guide add roughly 430 words
  const words = text.split(/\s+/).filter(Boolean).length + 430;
  return Math.max(2, Math.round(words / 230));
}
