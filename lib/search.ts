/**
 * Instant client-side search over tools, categories and guides (used by the homepage search bar).
 */

export type SearchKind = 'tool' | 'category' | 'guide';

export interface SearchItem {
  kind: SearchKind;
  title: string;
  href: string;
  /** Shown under the title: a tool's description, a category's tool count, a guide's category */
  subtitle: string;
  /** Extra text that should match but is not shown (category name, description) */
  keywords?: string;
}

export interface SearchHit extends SearchItem {
  score: number;
}

// Everyday words people type for things the tools call something else
const SYNONYMS: Record<string, string[]> = {
  pic: ['image'],
  photo: ['image'],
  picture: ['image'],
  img: ['image'],
  colour: ['color'],
  pw: ['password'],
  pass: ['password'],
  b64: ['base64'],
  jwt: ['base64'],
  md5: ['hash'],
  sha: ['hash'],
  sha1: ['hash'],
  sha256: ['hash'],
  shrink: ['compress', 'minify'],
  zip: ['compress', 'gzip'],
  beautify: ['format', 'beautifier'],
  prettify: ['format', 'beautifier'],
  pretty: ['format', 'beautifier'],
  ssl: ['tls', 'certificate'],
  cert: ['certificate', 'ssl'],
  whois: ['whois', 'domain'],
  timer: ['countdown', 'stopwatch'],
  random: ['random', 'generator'],
  mortgage: ['home loan', 'emi'],
  amortization: ['emi'],
  amortisation: ['emi'],
  auto: ['car'],
  square: ['exponent'],
  sqrt: ['exponent'],
  difference: ['between'],
  duration: ['between'],
  feet: ['footage'],
  sqft: ['square footage'],
};

const KIND_WEIGHT: Record<SearchKind, number> = { tool: 3, category: 2, guide: 0 };

/** Lowercase, and treat punctuation as spaces ("Base64-Encode/Decode" -> "base64 encode decode") */
export function normalise(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** How well one query term matches a title; 0 when it doesn't */
function titleScore(term: string, title: string, titleWords: string[], compactTitle: string): number {
  if (title === term) return 100;
  if (title.startsWith(term)) return 80;
  if (titleWords.some((w) => w.startsWith(term))) return 60;
  // Short terms only match inside the joined-up title for whole runs ("emi" must not hit "lorEM Ipsum")
  if (title.includes(term) || (term.length >= 4 && compactTitle.includes(term))) return 40;
  return 0;
}

/** Scores every item against the query; returns matches, best first */
export function search(items: SearchItem[], query: string): SearchHit[] {
  const q = normalise(query);
  if (!q) return [];
  const terms = q.split(' ');
  const compactQuery = q.replace(/ /g, '');

  const hits: SearchHit[] = [];
  for (const item of items) {
    const title = normalise(item.title);
    const titleWords = title.split(' ');
    const compactTitle = title.replace(/ /g, '');
    const rest = normalise(`${item.subtitle} ${item.keywords ?? ''}`);

    let score = 0;
    let matchedAll = true;
    for (const term of terms) {
      const variants = [term, ...(SYNONYMS[term] ?? [])];
      let best = 0;
      for (const v of variants) {
        const t = titleScore(v, title, titleWords, compactTitle);
        // A synonym match counts a little less than the word itself
        best = Math.max(best, v === term ? t : t * 0.9, rest.includes(v) ? (v === term ? 15 : 12) : 0);
      }
      if (!best) {
        matchedAll = false;
        break;
      }
      score += best;
    }
    // "base 64" should still find "Base64"
    if (!matchedAll && terms.length > 1 && compactTitle.includes(compactQuery)) {
      matchedAll = true;
      score = 45 * terms.length;
    }
    if (!matchedAll) continue;

    hits.push({ ...item, score: score / terms.length + KIND_WEIGHT[item.kind] });
  }

  return hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
}

/** Best matches grouped for display, with a cap per group */
export function groupedResults(items: SearchItem[], query: string, limits: Record<SearchKind, number> = { tool: 6, category: 3, guide: 3 }) {
  const hits = search(items, query);
  const groups = (['tool', 'category', 'guide'] as const)
    .map((kind) => ({ kind, hits: hits.filter((h) => h.kind === kind).slice(0, limits[kind]) }))
    .filter((g) => g.hits.length);
  return { total: hits.length, groups };
}
