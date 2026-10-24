import { z } from 'zod';

/**
 * The admin tool editor: what can be edited, its validation, and which fields an edit changed.
 * The tool's code-side settings (how it calculates, its formulas and example inputs, its address) are not editable
 * here, since changing them needs a developer.
 */

const text = (max: number) => z.string().trim().max(max);
const line = text(500).min(1, 'Remove empty lines from the lists');

export const ROBOTS_OPTIONS = {
  'index, follow': 'Show in search results',
  'noindex, follow': 'Hide from search results',
  'noindex, nofollow': 'Hide, and don’t follow its links',
} as const;
export type RobotsOption = keyof typeof ROBOTS_OPTIONS;

export const EditorGuideSchema = z.object({
  howItWorks: z.array(line).max(20),
  requirements: z.array(line).max(20),
  tips: z.array(line).max(20),
  limitations: z.array(line).max(20),
  privacy: text(1000),
  workedExamples: z.array(z.object({ title: text(120).min(1, 'Every worked example needs a title'), text: text(1500).min(1, 'Every worked example needs its text') })).max(10),
  definitions: z.array(z.tuple([text(80).min(1, 'Every definition needs a term'), text(500).min(1, 'Every definition needs its meaning')])).max(30),
});
export type EditorGuide = z.infer<typeof EditorGuideSchema>;

export const EditorFaqSchema = z.object({
  question: text(300).min(1, 'Every FAQ needs a question'),
  answer: text(3000).min(1, 'Every FAQ needs an answer'),
  hidden: z.boolean(),
});
export type EditorFaq = z.infer<typeof EditorFaqSchema>;

export const EditorSeoSchema = z.object({
  title: text(120),
  description: text(320),
  canonical: z.union([z.literal(''), z.string().trim().max(500).regex(/^(\/(?![/\\])|https:\/\/)\S*$/, 'The canonical address must start with / or https://')]),
  robots: z.enum(Object.keys(ROBOTS_OPTIONS) as [RobotsOption, ...RobotsOption[]]),
  ogTitle: text(120),
  ogDescription: text(320),
});
export type EditorSeo = z.infer<typeof EditorSeoSchema>;

export const ToolEditSchema = z.object({
  name: text(120).min(1, 'Enter a name'),
  shortDesc: text(300).min(1, 'Enter a short description'),
  longDesc: text(10000),
  categoryId: z.string().min(1, 'Choose a category'),
  status: z.enum(['DRAFT', 'PUBLISHED', 'DISABLED', 'ARCHIVED']),
  featured: z.boolean(),
  sortOrder: z.number().int().min(0).max(10000),
  access: z.enum(['PUBLIC', 'FREE', 'PAID']),
  guide: EditorGuideSchema,
  faqs: z.array(EditorFaqSchema).max(30, 'Use at most 30 FAQs'),
  seo: EditorSeoSchema,
});
export type ToolEdit = z.infer<typeof ToolEditSchema>;

export const EMPTY_SEO: EditorSeo = { title: '', description: '', canonical: '', robots: 'index, follow', ogTitle: '', ogDescription: '' };

/** The editable part of a stored guide; formulas and example inputs stay as they are */
export function editorGuide(guide: Record<string, unknown> | null | undefined): EditorGuide {
  const g = (guide ?? {}) as Partial<EditorGuide>;
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  return {
    howItWorks: list(g.howItWorks),
    requirements: list(g.requirements),
    tips: list(g.tips),
    limitations: list(g.limitations),
    privacy: typeof g.privacy === 'string' ? g.privacy : '',
    workedExamples: Array.isArray(g.workedExamples) ? g.workedExamples : [],
    definitions: Array.isArray(g.definitions) ? g.definitions : [],
  };
}

/** The stored guide with the edited parts replaced. Empty optional lists are left out, as the catalog does. */
export function mergeGuide(stored: Record<string, unknown> | null | undefined, edit: EditorGuide): Record<string, unknown> {
  const out: Record<string, unknown> = { ...(stored ?? {}), howItWorks: edit.howItWorks, requirements: edit.requirements };
  for (const key of ['tips', 'limitations', 'workedExamples', 'definitions'] as const) {
    if (edit[key].length) out[key] = edit[key];
    else delete out[key];
  }
  if (edit.privacy) out.privacy = edit.privacy;
  else delete out.privacy;
  return out;
}

/** Tool fields the catalog seed writes; an edit to any of them is remembered so a re-seed keeps it */
export const SEEDED_FIELDS = ['name', 'shortDesc', 'longDesc', 'categoryId', 'featured', 'sortOrder', 'guide', 'faqs'] as const;

/** JSON with object keys sorted, so values compare equal whatever order their keys are in */
export function stableJson(value: unknown): string {
  return JSON.stringify(value, (_key, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v));
}

/**
 * Deep equality that ignores key order. Postgres stores JSON with its keys re-sorted, so a guide read back from the
 * database has {text, title} where the editor sends {title, text}.
 */
export const sameValue = (a: unknown, b: unknown) => stableJson(a) === stableJson(b);

/** Which seeded fields differ between the stored tool and the edit */
export function changedSeededFields(before: Pick<ToolEdit, 'name' | 'shortDesc' | 'longDesc' | 'categoryId' | 'featured' | 'sortOrder' | 'guide' | 'faqs'>, after: ToolEdit): string[] {
  return SEEDED_FIELDS.filter((f) => !sameValue(before[f], after[f]));
}
