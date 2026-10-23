/**
 * "Small text": Unicode superscript, subscript and small-capital letters. They are real characters,
 * so they can be pasted into bios, usernames and chats where formatting is not available.
 * Unicode has no complete small alphabets: missing capitals use the small lowercase form, and letters with
 * no small form at all (like q in superscript) are kept. Rarely supported newer characters are avoided.
 */

const SUPER: Record<string, string> = {
  a: 'ᵃ', b: 'ᵇ', c: 'ᶜ', d: 'ᵈ', e: 'ᵉ', f: 'ᶠ', g: 'ᵍ', h: 'ʰ', i: 'ⁱ', j: 'ʲ', k: 'ᵏ', l: 'ˡ', m: 'ᵐ', n: 'ⁿ', o: 'ᵒ', p: 'ᵖ', r: 'ʳ', s: 'ˢ', t: 'ᵗ', u: 'ᵘ', v: 'ᵛ', w: 'ʷ', x: 'ˣ', y: 'ʸ', z: 'ᶻ',
  A: 'ᴬ', B: 'ᴮ', D: 'ᴰ', E: 'ᴱ', G: 'ᴳ', H: 'ᴴ', I: 'ᴵ', J: 'ᴶ', K: 'ᴷ', L: 'ᴸ', M: 'ᴹ', N: 'ᴺ', O: 'ᴼ', P: 'ᴾ', R: 'ᴿ', T: 'ᵀ', U: 'ᵁ', V: 'ⱽ', W: 'ᵂ',
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾',
};

const SUB: Record<string, string> = {
  a: 'ₐ', e: 'ₑ', h: 'ₕ', i: 'ᵢ', j: 'ⱼ', k: 'ₖ', l: 'ₗ', m: 'ₘ', n: 'ₙ', o: 'ₒ', p: 'ₚ', r: 'ᵣ', s: 'ₛ', t: 'ₜ', u: 'ᵤ', v: 'ᵥ', x: 'ₓ',
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
  '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎',
};

const SMALL_CAPS: Record<string, string> = Object.fromEntries(
  Array.from('abcdefghijklmnopqrstuvwxyz').map((c, i) => [c, Array.from('ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ')[i]])
);

export type SmallStyle = 'superscript' | 'subscript' | 'small-caps';

export const SMALL_STYLES: [SmallStyle, string][] = [
  ['superscript', 'Superscript (tiny raised)'],
  ['subscript', 'Subscript (tiny lowered)'],
  ['small-caps', 'Small capitals'],
];

/** Converts text; characters with no small form are kept. Returns how many were converted. */
export function smallText(text: string, style: SmallStyle): { text: string; converted: number; kept: number } {
  let converted = 0;
  let kept = 0;
  const out = Array.from(text)
    .map((ch) => {
      const mapped =
        style === 'superscript' ? (SUPER[ch] ?? SUPER[ch.toLowerCase()]) : style === 'subscript' ? (SUB[ch] ?? SUB[ch.toLowerCase()]) : SMALL_CAPS[ch.toLowerCase()];
      if (mapped) converted++;
      else if (/\S/.test(ch)) kept++;
      return mapped ?? ch;
    })
    .join('');
  return { text: out, converted, kept };
}
