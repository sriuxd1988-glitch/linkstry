/**
 * Speech to Text helpers: the languages offered and spoken punctuation ("comma", "new line").
 */

export const SPEECH_LANGUAGES: [string, string][] = [
  ['en-US', 'English (United States)'],
  ['en-GB', 'English (United Kingdom)'],
  ['en-IN', 'English (India)'],
  ['en-AU', 'English (Australia)'],
  ['hi-IN', 'Hindi'],
  ['te-IN', 'Telugu'],
  ['ta-IN', 'Tamil'],
  ['kn-IN', 'Kannada'],
  ['ml-IN', 'Malayalam'],
  ['mr-IN', 'Marathi'],
  ['bn-IN', 'Bengali'],
  ['gu-IN', 'Gujarati'],
  ['ur-PK', 'Urdu'],
  ['es-ES', 'Spanish (Spain)'],
  ['es-MX', 'Spanish (Mexico)'],
  ['fr-FR', 'French'],
  ['de-DE', 'German'],
  ['it-IT', 'Italian'],
  ['pt-BR', 'Portuguese (Brazil)'],
  ['pt-PT', 'Portuguese (Portugal)'],
  ['nl-NL', 'Dutch'],
  ['ru-RU', 'Russian'],
  ['uk-UA', 'Ukrainian'],
  ['pl-PL', 'Polish'],
  ['tr-TR', 'Turkish'],
  ['ar-SA', 'Arabic'],
  ['zh-CN', 'Chinese (Mandarin, simplified)'],
  ['ja-JP', 'Japanese'],
  ['ko-KR', 'Korean'],
  ['id-ID', 'Indonesian'],
  ['vi-VN', 'Vietnamese'],
  ['th-TH', 'Thai'],
];

const COMMANDS: [RegExp, string][] = [
  [/\s*\bnew paragraph\b\s*/gi, '\n\n'],
  [/\s*\bnew line\b\s*/gi, '\n'],
  [/\s*\b(full stop|period)\b/gi, '.'],
  [/\s*\bcomma\b/gi, ','],
  [/\s*\bquestion mark\b/gi, '?'],
  [/\s*\bexclamation (mark|point)\b/gi, '!'],
  [/\s*\bcolon\b/gi, ':'],
  [/\s*\bsemicolon\b/gi, ';'],
];

/** Turns spoken punctuation into symbols and capitalises sentences that start inside the phrase (English only) */
export function applySpokenPunctuation(text: string): string {
  let out = text;
  for (const [re, symbol] of COMMANDS) out = out.replace(re, symbol);
  return out
    .replace(/([.?!:;,])(?=[^\s\n])/g, '$1 ')
    .replace(/([.?!]\s+|\n)([a-z])/g, (_, before: string, ch: string) => before + ch.toUpperCase());
}

/** Joins a new piece of recognised speech onto the transcript with sensible spacing */
export function appendTranscript(current: string, piece: string): string {
  let p = piece.trim();
  if (!p) return current;
  // A new sentence starts with a capital letter (recognisers often return each phrase in lower case)
  if (!current.trim() || /[.?!]\s*$|\n$/.test(current)) p = p.charAt(0).toUpperCase() + p.slice(1);
  if (!current || /\n$/.test(current)) return current + p;
  return `${current.replace(/[ \t]+$/, '')} ${p}`;
}

export const SPEECH_ERRORS: Record<string, string> = {
  'not-allowed': 'Microphone access was blocked. Click the camera/microphone icon in the address bar, allow the microphone for this site and try again.',
  'service-not-allowed': 'Speech recognition is turned off in this browser. Try Google Chrome, Microsoft Edge or Safari.',
  'audio-capture': 'No microphone was found. Connect a microphone (or headset) and try again.',
  network: 'Speech recognition needs an internet connection in this browser - check your connection and try again.',
  'language-not-supported': 'This language is not supported by your browser\'s speech recognition. Choose another language.',
};
