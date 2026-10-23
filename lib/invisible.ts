/**
 * Invisible and blank Unicode characters: what each one is for, plus a detector that finds them
 * hidden in text (they often sneak in when copying from web pages, PDFs or chat apps).
 */

export interface InvisibleChar {
  char: string;
  code: string;
  name: string;
  /** Takes up space like a normal character (true) or has no width at all (false) */
  visibleWidth: boolean;
  useFor: string;
}

export const INVISIBLE_CHARS: InvisibleChar[] = [
  { char: '\u3164', code: 'U+3164', name: 'Hangul Filler', visibleWidth: true, useFor: 'Blank names and messages in games and apps that reject normal spaces (Free Fire, PUBG, WhatsApp, Instagram).' },
  { char: '\u2800', code: 'U+2800', name: 'Braille Pattern Blank', visibleWidth: true, useFor: 'Empty messages, blank lines in bios and posts - many apps do not trim it.' },
  { char: '\uFFA0', code: 'U+FFA0', name: 'Halfwidth Hangul Filler', visibleWidth: true, useFor: 'A narrower blank for names where U+3164 is blocked.' },
  { char: '\u115F', code: 'U+115F', name: 'Hangul Choseong Filler', visibleWidth: true, useFor: 'Another blank accepted by some games as a whole name.' },
  { char: '\u200B', code: 'U+200B', name: 'Zero Width Space', visibleWidth: false, useFor: 'Lets long words or URLs break onto a new line; also used to stop auto-linking.' },
  { char: '\u200C', code: 'U+200C', name: 'Zero Width Non-Joiner', visibleWidth: false, useFor: 'Stops letters joining in scripts like Persian and Hindi; also breaks emoji sequences apart.' },
  { char: '\u200D', code: 'U+200D', name: 'Zero Width Joiner', visibleWidth: false, useFor: 'Joins emoji into one (👩 + ZWJ + 💻 = 👩\u200D💻) and letters in some scripts.' },
  { char: '\u2060', code: 'U+2060', name: 'Word Joiner', visibleWidth: false, useFor: 'Prevents a line break between two characters without adding space.' },
  { char: '\u00A0', code: 'U+00A0', name: 'No-Break Space', visibleWidth: true, useFor: 'Keeps words together on one line, e.g. "10 km" or "Mr. Smith".' },
  { char: '\u2002', code: 'U+2002', name: 'En Space', visibleWidth: true, useFor: 'A wider space (half an em) for alignment in plain text.' },
  { char: '\u2003', code: 'U+2003', name: 'Em Space', visibleWidth: true, useFor: 'A wide space (the width of an "M") for indenting plain text.' },
  { char: '\u2007', code: 'U+2007', name: 'Figure Space', visibleWidth: true, useFor: 'Same width as a digit - lines up numbers in plain-text tables.' },
  { char: '\u202F', code: 'U+202F', name: 'Narrow No-Break Space', visibleWidth: true, useFor: 'Thin unbreakable space used before units and in French punctuation.' },
  { char: '\u2063', code: 'U+2063', name: 'Invisible Separator', visibleWidth: false, useFor: 'Marks separate items in maths without showing a comma.' },
  { char: '\uFEFF', code: 'U+FEFF', name: 'Byte Order Mark (Zero Width No-Break Space)', visibleWidth: false, useFor: 'Marks the start of some text files; a common cause of "invisible" errors in code and CSV files.' },
  { char: '\u00AD', code: 'U+00AD', name: 'Soft Hyphen', visibleWidth: false, useFor: 'Shows a hyphen only if a word is broken at the end of a line.' },
];

const BY_CHAR = new Map(INVISIBLE_CHARS.map((c) => [c.char, c]));
// Other characters that are invisible but not in the list above (bidi controls, tag characters, etc.)
const OTHER = /[\u180E\u200E\u200F\u202A-\u202E\u2061\u2062\u2064\u206A-\u206F\u034F\u{E0000}-\u{E007F}]/u;

// An emoji, or the variation selector / skin tone that can end one before a joiner (❤️‍🔥, 👩🏽‍💻)
const EMOJI_PART = /[\p{Extended_Pictographic}\u{FE0F}\u{1F3FB}-\u{1F3FF}]/u;

export interface FoundInvisible {
  index: number;
  code: string;
  name: string;
}

/** Positions of invisible characters in text (normal spaces, tabs and new lines are not reported) */
export function findInvisible(text: string): FoundInvisible[] {
  const out: FoundInvisible[] = [];
  let index = 0;
  for (const ch of text) {
    const known = BY_CHAR.get(ch);
    if (known || OTHER.test(ch)) {
      const code = `U+${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`;
      out.push({ index, code, name: known?.name ?? 'Invisible formatting character' });
    }
    index++;
  }
  return out;
}

/**
 * Removes zero-width and formatting characters and turns special spaces into normal ones.
 * Zero width joiners inside emoji sequences are kept so emoji like 👩\u200D💻 stay intact.
 */
export function cleanInvisible(text: string): string {
  return Array.from(text)
    .map((ch, i, all) => {
      if (ch === '\u200D' && EMOJI_PART.test(all[i - 1] ?? '') && /\p{Extended_Pictographic}/u.test(all[i + 1] ?? '')) return ch;
      const known = BY_CHAR.get(ch);
      if (known) return known.visibleWidth ? ' ' : '';
      return OTHER.test(ch) ? '' : ch;
    })
    .join('');
}
