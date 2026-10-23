/**
 * Encoders and decoders for image formats browsers cannot save themselves: BMP and ICO
 * (GIF uses the gifenc library). Pure functions over RGBA pixels, unit-tested.
 */

export interface Pixels {
  width: number;
  height: number;
  /** RGBA, 4 bytes per pixel, top row first */
  data: Uint8ClampedArray | Uint8Array;
}

const le16 = (v: DataView, o: number, n: number) => v.setUint16(o, n, true);
const le32 = (v: DataView, o: number, n: number) => v.setUint32(o, n, true);

/**
 * Windows bitmap. 24-bit (no transparency) by default; with `alpha`, 32-bit BGRA with a
 * BITMAPV4HEADER so programs that support transparency can read it.
 */
export function encodeBmp(p: Pixels, opts: { alpha?: boolean; background?: [number, number, number] } = {}): Uint8Array {
  const alpha = Boolean(opts.alpha);
  const bg = opts.background ?? [255, 255, 255];
  const bpp = alpha ? 32 : 24;
  const rowSize = Math.ceil((p.width * bpp) / 32) * 4;
  const headerSize = alpha ? 108 : 40;
  const offset = 14 + headerSize;
  const size = offset + rowSize * p.height;
  const out = new Uint8Array(size);
  const v = new DataView(out.buffer);
  out[0] = 0x42; // "BM"
  out[1] = 0x4d;
  le32(v, 2, size);
  le32(v, 10, offset);
  le32(v, 14, headerSize);
  le32(v, 18, p.width);
  // Positive height = rows stored bottom-up
  le32(v, 22, p.height);
  le16(v, 26, 1);
  le16(v, 28, bpp);
  le32(v, 30, alpha ? 3 : 0); // BI_BITFIELDS : BI_RGB
  le32(v, 34, rowSize * p.height);
  le32(v, 38, 2835); // 72 DPI
  le32(v, 42, 2835);
  if (alpha) {
    le32(v, 54, 0x00ff0000); // red mask
    le32(v, 58, 0x0000ff00); // green
    le32(v, 62, 0x000000ff); // blue
    le32(v, 66, 0xff000000); // alpha
    le32(v, 70, 0x73524742); // "sRGB" colour space
  }
  for (let y = 0; y < p.height; y++) {
    const row = offset + (p.height - 1 - y) * rowSize;
    for (let x = 0; x < p.width; x++) {
      const i = (y * p.width + x) * 4;
      const a = p.data[i + 3];
      const o = row + x * (bpp / 8);
      if (alpha) {
        out[o] = p.data[i + 2];
        out[o + 1] = p.data[i + 1];
        out[o + 2] = p.data[i];
        out[o + 3] = a;
      } else {
        // Blend semi-transparent pixels onto the background colour
        const mix = (c: number, b: number) => Math.round((c * a + b * (255 - a)) / 255);
        out[o] = mix(p.data[i + 2], bg[2]);
        out[o + 1] = mix(p.data[i + 1], bg[1]);
        out[o + 2] = mix(p.data[i], bg[0]);
      }
    }
  }
  return out;
}

/** An .ico file holding PNG images (supported since Windows Vista and by every browser) */
export function encodeIco(images: { size: number; png: Uint8Array }[]): Uint8Array {
  const total = 6 + 16 * images.length + images.reduce((n, i) => n + i.png.length, 0);
  const out = new Uint8Array(total);
  const v = new DataView(out.buffer);
  le16(v, 2, 1); // type: icon
  le16(v, 4, images.length);
  let offset = 6 + 16 * images.length;
  images.forEach((img, i) => {
    const e = 6 + i * 16;
    // 256 is written as 0
    out[e] = img.size >= 256 ? 0 : img.size;
    out[e + 1] = img.size >= 256 ? 0 : img.size;
    le16(v, e + 4, 1); // colour planes
    le16(v, e + 6, 32); // bits per pixel
    le32(v, e + 8, img.png.length);
    le32(v, e + 12, offset);
    out.set(img.png, offset);
    offset += img.png.length;
  });
  return out;
}

export interface IcoEntry {
  width: number;
  height: number;
  bpp: number;
  kind: 'png' | 'bmp';
  bytes: Uint8Array;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47];

/** Lists the images inside an .ico (or .cur) file */
export function parseIco(bytes: Uint8Array): IcoEntry[] {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 6 || v.getUint16(0, true) !== 0 || ![1, 2].includes(v.getUint16(2, true))) throw new Error('This is not an ICO file');
  const count = v.getUint16(4, true);
  if (!count || bytes.length < 6 + count * 16) throw new Error('This ICO file is empty or damaged');
  const entries: IcoEntry[] = [];
  for (let i = 0; i < count; i++) {
    const e = 6 + i * 16;
    const size = v.getUint32(e + 8, true);
    const offset = v.getUint32(e + 12, true);
    if (offset + size > bytes.length) continue;
    const data = bytes.subarray(offset, offset + size);
    const isPng = PNG_SIGNATURE.every((b, j) => data[j] === b);
    entries.push({ width: bytes[e] || 256, height: bytes[e + 1] || 256, bpp: v.getUint16(e + 6, true) || (isPng ? 32 : 0), kind: isPng ? 'png' : 'bmp', bytes: data });
  }
  if (!entries.length) throw new Error('No readable images were found in this ICO file');
  return entries;
}

/** Decodes the classic bitmap (DIB) inside an ICO entry: 32, 24, 8, 4 or 1 bits per pixel, with its transparency mask */
export function decodeIcoBitmap(dib: Uint8Array): Pixels {
  const v = new DataView(dib.buffer, dib.byteOffset, dib.byteLength);
  const headerSize = v.getUint32(0, true);
  const width = v.getInt32(4, true);
  // The stored height covers the colour image plus the AND mask
  const height = Math.abs(v.getInt32(8, true)) / 2;
  const bpp = v.getUint16(14, true);
  const colours = v.getUint32(32, true) || (bpp <= 8 ? 1 << bpp : 0);
  const paletteAt = headerSize;
  const pixelsAt = paletteAt + colours * 4;
  const rowSize = Math.ceil((width * bpp) / 32) * 4;
  const maskAt = pixelsAt + rowSize * height;
  const maskRow = Math.ceil(width / 32) * 4;
  const out = new Uint8ClampedArray(width * height * 4);
  let anyAlpha = false;
  for (let y = 0; y < height; y++) {
    const row = pixelsAt + (height - 1 - y) * rowSize;
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      let r = 0, g = 0, b = 0, a = 255;
      if (bpp === 32) {
        b = dib[row + x * 4];
        g = dib[row + x * 4 + 1];
        r = dib[row + x * 4 + 2];
        a = dib[row + x * 4 + 3];
        if (a) anyAlpha = true;
      } else if (bpp === 24) {
        b = dib[row + x * 3];
        g = dib[row + x * 3 + 1];
        r = dib[row + x * 3 + 2];
      } else {
        const bitPos = x * bpp;
        const byte = dib[row + (bitPos >> 3)];
        const index = (byte >> (8 - bpp - (bitPos & 7))) & ((1 << bpp) - 1);
        b = dib[paletteAt + index * 4];
        g = dib[paletteAt + index * 4 + 1];
        r = dib[paletteAt + index * 4 + 2];
      }
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = b;
      out[o + 3] = a;
    }
  }
  // Without real alpha values, the 1-bit AND mask says which pixels are transparent
  if (bpp < 32 || !anyAlpha) {
    for (let y = 0; y < height; y++) {
      const row = maskAt + (height - 1 - y) * maskRow;
      if (row + maskRow > dib.length) break;
      for (let x = 0; x < width; x++) {
        const transparent = (dib[row + (x >> 3)] >> (7 - (x & 7))) & 1;
        out[(y * width + x) * 4 + 3] = transparent ? 0 : 255;
      }
    }
  }
  return { width, height, data: out };
}

/** Detects an image type from its first bytes */
export function sniffImage(bytes: Uint8Array): { mime: string; ext: string; name: string } | null {
  const starts = (...sig: number[]) => sig.every((b, i) => bytes[i] === b);
  if (starts(0x89, 0x50, 0x4e, 0x47)) return { mime: 'image/png', ext: 'png', name: 'PNG' };
  if (starts(0xff, 0xd8, 0xff)) return { mime: 'image/jpeg', ext: 'jpg', name: 'JPG' };
  if (starts(0x47, 0x49, 0x46, 0x38)) return { mime: 'image/gif', ext: 'gif', name: 'GIF' };
  if (starts(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return { mime: 'image/webp', ext: 'webp', name: 'WebP' };
  if (starts(0x42, 0x4d)) return { mime: 'image/bmp', ext: 'bmp', name: 'BMP' };
  if (starts(0x00, 0x00, 0x01, 0x00)) return { mime: 'image/x-icon', ext: 'ico', name: 'ICO' };
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70 && String.fromCharCode(...bytes.subarray(8, 12)).startsWith('avi')) return { mime: 'image/avif', ext: 'avif', name: 'AVIF' };
  const head = new TextDecoder().decode(bytes.subarray(0, 256)).trimStart();
  if (head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'))) return { mime: 'image/svg+xml', ext: 'svg', name: 'SVG' };
  return null;
}
