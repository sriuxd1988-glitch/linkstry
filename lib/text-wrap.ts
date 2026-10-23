/**
 * Line wrapping for text drawn on a canvas (Text to Image, Meme Generator).
 * `measure` returns a string's width in pixels, e.g. ctx.measureText(s).width.
 */

/** Wraps text to a maximum width, keeping the user's own line breaks */
export function wrapLines(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const out: string[] = [];
  for (const para of text.split(/\r?\n/)) {
    if (!maxWidth || measure(para) <= maxWidth) {
      out.push(para);
      continue;
    }
    let line = '';
    for (const word of para.split(/(\s+)/)) {
      const next = line + word;
      if (line && measure(next.trimEnd()) > maxWidth) {
        out.push(line.trimEnd());
        line = word.trimStart();
      } else line = next;
      // A single word longer than the line is broken by characters
      while (measure(line) > maxWidth && line.length > 1) {
        let cut = line.length - 1;
        while (cut > 1 && measure(line.slice(0, cut)) > maxWidth) cut--;
        out.push(line.slice(0, cut));
        line = line.slice(cut);
      }
    }
    out.push(line.trimEnd());
  }
  return out;
}

/**
 * The largest font size (from max down to min) at which the wrapped text fits the box.
 * measureAt(size) returns a measure function for that font size.
 */
export function fitFontSize(
  text: string,
  box: { width: number; height: number },
  measureAt: (size: number) => (s: string) => number,
  opts: { max: number; min: number; lineHeight: number }
): { size: number; lines: string[] } {
  let size = Math.floor(opts.max);
  for (; size > opts.min; size -= Math.max(1, Math.floor(size / 20))) {
    const lines = wrapLines(text, box.width, measureAt(size));
    if (lines.length * size * opts.lineHeight <= box.height) return { size, lines };
  }
  return { size: opts.min, lines: wrapLines(text, box.width, measureAt(opts.min)) };
}
