/**
 * Crop-box geometry for the Image Cropper, in image pixels. Pure functions, unit-tested.
 */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** n, s, e, w edges and the four corners */
export type Handle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

export const MIN_SIZE = 8;

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

/** The largest box of the given ratio (width / height) centred in, or around the centre of, `within` */
export function centredRect(W: number, H: number, ratio: number | null, scale = 0.8): Rect {
  if (!ratio) {
    const w = W * scale;
    const h = H * scale;
    return { x: (W - w) / 2, y: (H - h) / 2, w, h };
  }
  let w = W * scale;
  let h = w / ratio;
  if (h > H * scale) {
    h = H * scale;
    w = h * ratio;
  }
  return { x: (W - w) / 2, y: (H - h) / 2, w, h };
}

/** Changes a box to a new ratio, keeping its centre and staying inside the image */
export function applyRatio(r: Rect, ratio: number | null, W: number, H: number): Rect {
  if (!ratio) return r;
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  // Keep roughly the same area
  let w = Math.sqrt(r.w * r.h * ratio);
  let h = w / ratio;
  const maxW = 2 * Math.min(cx, W - cx);
  const maxH = 2 * Math.min(cy, H - cy);
  const s = Math.min(1, maxW / w, maxH / h);
  w *= s;
  h *= s;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

/** Moves a box by dx/dy without leaving the image */
export function moveRect(r: Rect, dx: number, dy: number, W: number, H: number): Rect {
  return { ...r, x: clamp(r.x + dx, 0, W - r.w), y: clamp(r.y + dy, 0, H - r.h) };
}

/** Resizes a box by dragging a handle; with a ratio, the box keeps its shape */
export function resizeRect(start: Rect, handle: Handle, dx: number, dy: number, ratio: number | null, W: number, H: number): Rect {
  let left = start.x;
  let top = start.y;
  let right = start.x + start.w;
  let bottom = start.y + start.h;
  if (handle.includes('w')) left = clamp(left + dx, 0, right - MIN_SIZE);
  if (handle.includes('e')) right = clamp(right + dx, left + MIN_SIZE, W);
  if (handle.includes('n')) top = clamp(top + dy, 0, bottom - MIN_SIZE);
  if (handle.includes('s')) bottom = clamp(bottom + dy, top + MIN_SIZE, H);
  if (!ratio) return { x: left, y: top, w: right - left, h: bottom - top };

  if (handle === 'n' || handle === 's') {
    // Height leads; width follows, centred
    const cx = start.x + start.w / 2;
    const maxW = 2 * Math.min(cx, W - cx);
    let h = bottom - top;
    let w = h * ratio;
    if (w > maxW) {
      w = maxW;
      h = w / ratio;
    }
    if (handle === 'n') top = bottom - h;
    else bottom = top + h;
    return { x: cx - w / 2, y: top, w, h };
  }
  if (handle === 'e' || handle === 'w') {
    // Width leads; height follows, centred
    const cy = start.y + start.h / 2;
    const maxH = 2 * Math.min(cy, H - cy);
    let w = right - left;
    let h = w / ratio;
    if (h > maxH) {
      h = maxH;
      w = h * ratio;
    }
    if (handle === 'w') left = right - w;
    else right = left + w;
    return { x: left, y: cy - h / 2, w, h };
  }
  // Corner: the opposite corner stays fixed
  const maxW = handle.includes('e') ? W - left : right;
  const maxH = handle.includes('s') ? H - top : bottom;
  let w = Math.max(right - left, (bottom - top) * ratio);
  w = Math.min(w, maxW, maxH * ratio);
  const h = w / ratio;
  const x = handle.includes('e') ? left : right - w;
  const y = handle.includes('s') ? top : bottom - h;
  return { x, y, w, h };
}

/** Whole-pixel box inside the image, for drawing and display */
export function roundRect(r: Rect, W: number, H: number): Rect {
  const x = clamp(Math.round(r.x), 0, W - 1);
  const y = clamp(Math.round(r.y), 0, H - 1);
  return { x, y, w: clamp(Math.round(r.w), 1, W - x), h: clamp(Math.round(r.h), 1, H - y) };
}

/** Greatest common divisor, to show a size like 1920×1080 as 16:9 */
export function ratioLabel(w: number, h: number): string {
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  const g = gcd(Math.round(w), Math.round(h)) || 1;
  const a = Math.round(w) / g;
  const b = Math.round(h) / g;
  return a <= 50 && b <= 50 ? `${a}:${b}` : (w / h).toFixed(2);
}
