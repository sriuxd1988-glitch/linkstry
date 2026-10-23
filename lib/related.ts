/**
 * "Related tools" for a tool page: same category, shared words in the name and description, and the
 * reverse converter (Text to Hex <-> Hex to Text) first. Pure function, unit-tested.
 */

export interface RelatableTool {
  slug: string;
  name: string;
  shortDesc: string;
  categorySlug: string;
}

const STOP = new Set('a an and or the to of in on for with from by your any all into back more text tool tools online free generator converter checker calculator'.split(' '));

const words = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .split(' ')
      .filter((w) => w.length > 1 && !STOP.has(w))
  );

/** "Text to Hex" and "Hex to Text" are each other's reverse */
function isReverse(a: string, b: string) {
  const parts = (n: string) => n.toLowerCase().split(/\s+to\s+/);
  const [a1, a2] = parts(a);
  const [b1, b2] = parts(b);
  return Boolean(a2 && b2 && a1 === b2 && a2 === b1);
}

export function relatedTools<T extends RelatableTool>(tool: RelatableTool, all: T[], count = 6): T[] {
  const nameWords = words(tool.name);
  const descWords = words(tool.shortDesc);
  const scored = all
    .filter((t) => t.slug !== tool.slug)
    .map((t) => {
      let score = 0;
      if (isReverse(tool.name, t.name)) score += 20;
      if (t.categorySlug === tool.categorySlug) score += 3;
      for (const w of words(t.name)) if (nameWords.has(w)) score += 4;
      let shared = 0;
      for (const w of words(t.shortDesc)) if (descWords.has(w) || nameWords.has(w)) shared++;
      score += Math.min(shared, 4);
      return { t, score };
    })
    // Anything in the same category qualifies; closer matches rank first
    .filter((x) => x.score >= 3)
    .sort((a, b) => b.score - a.score || a.t.name.localeCompare(b.t.name));
  return scored.slice(0, count).map((x) => x.t);
}
