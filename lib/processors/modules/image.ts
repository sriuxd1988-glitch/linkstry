import { z } from 'zod';
import { defineProcessor, ProcessorMap, ToolError, bool, table } from '../define';
import { parseQrPayload } from '@/lib/qr';
import { decodeIcoBitmap, encodeBmp, encodeIco, parseIco, sniffImage } from '@/lib/image-formats';
import { wrapLines } from '@/lib/text-wrap';

/**
 * Image tools. Browser-only: they use <canvas> and run entirely on the user's device.
 */

const FORMATS = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as const;
type Format = keyof typeof FORMATS;
const FORMAT_NAMES: Record<string, string> = { 'image/jpeg': 'JPG', 'image/png': 'PNG', 'image/webp': 'WebP', 'image/gif': 'GIF', 'image/bmp': 'BMP', 'image/svg+xml': 'SVG', 'image/avif': 'AVIF' };
const formatOption = z.enum(['same', 'jpeg', 'png', 'webp']).optional().default('same');
const dataUrl = z.string({ required_error: 'Upload an image first' }).startsWith('data:image/', 'File is not an image');
const quality = z.coerce.number().min(0.05).max(1).optional().default(0.92);
const colorField = (fallback: string) => z.string().regex(/^#[0-9a-f]{6}$/i, 'Pick a valid colour').optional().default(fallback);
const MAX_PIXELS = 50_000_000; // ~50 megapixels keeps canvas memory reasonable

// ---------- Pure helpers (unit-tested) ----------

/** Decoded byte size of a data URL's base64 payload */
export function dataUrlBytes(url: string): number {
  const b64 = url.slice(url.indexOf(',') + 1);
  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return (b64.length * 3) / 4 - padding;
}

export function mimeOf(url: string): string {
  return url.slice(5, url.indexOf(';'));
}

export type FitMode = 'fit' | 'cover' | 'stretch' | 'pad';

export interface ResizePlan {
  /** Output canvas size */
  width: number;
  height: number;
  /** Source rectangle to read */
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  /** Where the source lands on the canvas */
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}

/**
 * Work out how to draw a w×h image into the requested size.
 * fit: keep aspect, fit inside the box (output may be smaller in one dimension)
 * cover: fill the box exactly, cropping the overflow from the centre
 * stretch: fill the box exactly, distorting the aspect ratio
 * pad: fill the box exactly, fitting the image inside and padding the rest
 */
export function planResize(w: number, h: number, opts: { width?: number; height?: number; fit: FitMode; percent?: number }): ResizePlan {
  const full = (W: number, H: number): ResizePlan => ({ width: W, height: H, sx: 0, sy: 0, sw: w, sh: h, dx: 0, dy: 0, dw: W, dh: H });
  if (opts.percent) {
    return full(Math.max(1, Math.round((w * opts.percent) / 100)), Math.max(1, Math.round((h * opts.percent) / 100)));
  }
  const { width, height } = opts;
  if (!width && !height) throw new ToolError('Enter a width, a height, or both', 'MISSING_SIZE');
  // Only one side given: scale proportionally, whatever the fit mode
  if (!width || !height) {
    const scale = width ? width / w : height! / h;
    return full(Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)));
  }
  switch (opts.fit) {
    case 'stretch':
      return full(width, height);
    case 'fit': {
      const scale = Math.min(width / w, height / h);
      return full(Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)));
    }
    case 'pad': {
      const scale = Math.min(width / w, height / h);
      const dw = Math.round(w * scale), dh = Math.round(h * scale);
      return { width, height, sx: 0, sy: 0, sw: w, sh: h, dx: Math.round((width - dw) / 2), dy: Math.round((height - dh) / 2), dw, dh };
    }
    case 'cover': {
      const scale = Math.max(width / w, height / h);
      const sw = Math.round(width / scale), sh = Math.round(height / scale);
      return { width, height, sx: Math.round((w - sw) / 2), sy: Math.round((h - sh) / 2), sw, sh, dx: 0, dy: 0, dw: width, dh: height };
    }
  }
}

/**
 * Find the highest quality whose encoded size fits the target (binary search).
 * encode(q) returns the byte size at quality q.
 */
export async function searchQuality(encode: (q: number) => Promise<number>, targetBytes: number, min = 0.05, max = 0.95, steps = 7) {
  let lo = min, hi = max, best: { quality: number; size: number } | null = null;
  const atMin = await encode(min);
  if (atMin > targetBytes) return { quality: min, size: atMin, reached: false };
  best = { quality: min, size: atMin };
  for (let i = 0; i < steps; i++) {
    const mid = (lo + hi) / 2;
    const size = await encode(mid);
    if (size <= targetBytes) {
      best = { quality: mid, size };
      lo = mid;
    } else hi = mid;
  }
  return { ...best, reached: true };
}

/** Rotated bounding box for an arbitrary angle */
export function rotatedSize(w: number, h: number, degrees: number) {
  const r = (degrees * Math.PI) / 180;
  const cos = Math.abs(Math.cos(r)), sin = Math.abs(Math.sin(r));
  return { width: Math.round(w * cos + h * sin), height: Math.round(w * sin + h * cos) };
}

export const RESIZE_PRESETS: Record<string, [number, number]> = {
  'instagram-square': [1080, 1080],
  'instagram-portrait': [1080, 1350],
  story: [1080, 1920],
  'youtube-thumbnail': [1280, 720],
  'facebook-cover': [820, 312],
  'twitter-header': [1500, 500],
  'linkedin-banner': [1584, 396],
  hd: [1920, 1080],
  '4k': [3840, 2160],
  'app-icon': [512, 512],
};

// ---------- Canvas helpers ----------

/** Format to output: the requested one, or the input's own (falling back to PNG for GIF/BMP/SVG) */
function outputFormat(requested: string, inputUrl: string): Format {
  if (requested !== 'same') return requested as Format;
  const mime = mimeOf(inputUrl);
  return (Object.keys(FORMATS) as Format[]).find((f) => FORMATS[f] === mime) ?? 'png';
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new ToolError('Could not read this image. It may be corrupt or in an unsupported format.', 'INVALID_IMAGE'));
    img.src = url;
  });
}

function createCanvas(width: number, height: number) {
  if (width * height > MAX_PIXELS) throw new ToolError('The image would be too large to process (over 50 megapixels)', 'TOO_LARGE');
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new ToolError('Your browser could not create a drawing canvas', 'CANVAS_ERROR');
  ctx.imageSmoothingQuality = 'high';
  return { canvas, ctx };
}

function toBlob(canvas: HTMLCanvasElement, format: Format, q: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => {
      // Some browsers silently fall back to PNG for unsupported types
      if (!blob || blob.type !== FORMATS[format]) reject(new ToolError(`Your browser cannot save images as ${format.toUpperCase()}`, 'UNSUPPORTED_FORMAT'));
      else resolve(blob);
    }, FORMATS[format], q)
  );
}

function describe(blob: Blob, canvas: HTMLCanvasElement, inputUrl: string, extra: Record<string, unknown> = {}) {
  const originalSize = dataUrlBytes(inputUrl);
  return {
    dataUrl: URL.createObjectURL(blob),
    format: blob.type,
    width: canvas.width,
    height: canvas.height,
    originalSize,
    compressedSize: blob.size,
    compressionRatio: parseFloat((1 - blob.size / originalSize).toFixed(3)),
    ...extra,
  };
}

async function exportCanvas(canvas: HTMLCanvasElement, format: Format, q: number, inputUrl: string, extra: Record<string, unknown> = {}) {
  return describe(await toBlob(canvas, format, q), canvas, inputUrl, extra);
}

/** JPEG has no transparency, so paint a background first */
function prepareBackground(ctx: CanvasRenderingContext2D, format: Format, w: number, h: number, color = '#ffffff') {
  if (format === 'jpeg') {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
  }
}

/** Does the image contain any (semi-)transparent pixels? */
function hasTransparency(img: HTMLImageElement): boolean {
  const scale = Math.min(1, 512 / Math.max(img.naturalWidth, img.naturalHeight));
  const { canvas, ctx } = createCanvas(Math.max(1, Math.round(img.naturalWidth * scale)), Math.max(1, Math.round(img.naturalHeight * scale)));
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const d = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 255) return true;
  return false;
}

/** Draw with stepwise halving so big reductions stay smooth */
function drawScaled(ctx: CanvasRenderingContext2D, img: HTMLImageElement, plan: ResizePlan) {
  let source: CanvasImageSource = img;
  let { sx, sy, sw, sh } = plan;
  while (sw / 2 >= plan.dw && sh / 2 >= plan.dh) {
    const step = createCanvas(Math.round(sw / 2), Math.round(sh / 2));
    step.ctx.drawImage(source, sx, sy, sw, sh, 0, 0, step.canvas.width, step.canvas.height);
    source = step.canvas;
    sx = 0;
    sy = 0;
    sw = step.canvas.width;
    sh = step.canvas.height;
  }
  ctx.drawImage(source, sx, sy, sw, sh, plan.dx, plan.dy, plan.dw, plan.dh);
}

// ---------- Processors ----------

function converter() {
  return defineProcessor(
    z.object({ dataUrl, format: z.enum(['jpeg', 'png', 'webp']), quality, background: colorField('#ffffff'), expected: z.string().optional() }),
    async ({ dataUrl: url, format, quality: q, background, expected }) => {
      const img = await loadImage(url);
      const transparent = hasTransparency(img);
      const { canvas, ctx } = createCanvas(img.naturalWidth, img.naturalHeight);
      prepareBackground(ctx, format, canvas.width, canvas.height, background);
      ctx.drawImage(img, 0, 0);
      const inputType = mimeOf(url);
      const notes: string[] = [];
      if (expected && inputType !== expected) {
        notes.push(`Your file is ${FORMAT_NAMES[inputType] ?? inputType}, not ${FORMAT_NAMES[expected]} - it was converted anyway.`);
      }
      if (transparent && format === 'jpeg') notes.push(`The image has transparent areas; they were filled with ${background} because JPG cannot store transparency.`);
      const blob = await toBlob(canvas, format, q);
      if (format === 'png' && blob.size > dataUrlBytes(url) * 2) {
        notes.push('PNG is lossless, so photos become much larger. For photos, JPG or WebP is the better choice; PNG suits logos, screenshots and graphics.');
      } else if (format !== 'png' && blob.size > dataUrlBytes(url) * 1.5) {
        notes.push(`The new file is larger because ${FORMAT_NAMES[inputType] ?? 'the original format'} compresses this image more efficiently. Lower the quality for a smaller file.`);
      }
      return describe(blob, canvas, url, {
        stats: { Transparency: transparent ? (format === 'jpeg' ? 'Yes - filled' : 'Yes - kept') : 'None' },
        note: notes.join(' ') || undefined,
      });
    }
  );
}

// ---------- More output formats: GIF, BMP and ICO ----------

const OUTPUTS = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', bmp: 'image/bmp', ico: 'image/x-icon' } as const;
type Output = keyof typeof OUTPUTS;
const ICO_SETS: Record<string, number[]> = { favicon: [16, 32, 48], app: [16, 24, 32, 48, 64, 128, 256] };

function base64Bytes(url: string): Uint8Array {
  const b64 = url.slice(url.indexOf(',') + 1);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

const isIco = (url: string) => /^data:image\/(x-icon|vnd\.microsoft\.icon)/.test(url);

/** Draws an image onto a canvas; ICO files are read with our own decoder so the largest size is used */
async function sourceCanvas(url: string, background?: string) {
  if (isIco(url)) {
    const entries = parseIco(base64Bytes(url));
    const best = entries.reduce((a, b) => (b.width * b.height > a.width * a.height || (b.width === a.width && b.bpp > a.bpp) ? b : a));
    const { canvas, ctx } = await icoEntryCanvas(best);
    if (background) {
      const { canvas: bg, ctx: bctx } = createCanvas(canvas.width, canvas.height);
      bctx.fillStyle = background;
      bctx.fillRect(0, 0, bg.width, bg.height);
      bctx.drawImage(canvas, 0, 0);
      return { canvas: bg, ctx: bctx };
    }
    return { canvas, ctx };
  }
  const img = await loadImage(url);
  const { canvas, ctx } = createCanvas(img.naturalWidth, img.naturalHeight);
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, 0, 0);
  return { canvas, ctx };
}

async function icoEntryCanvas(entry: ReturnType<typeof parseIco>[number]) {
  if (entry.kind === 'png') {
    const url = URL.createObjectURL(new Blob([new Uint8Array(entry.bytes)], { type: 'image/png' }));
    try {
      const img = await loadImage(url);
      const { canvas, ctx } = createCanvas(img.naturalWidth, img.naturalHeight);
      ctx.drawImage(img, 0, 0);
      return { canvas, ctx };
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const px = decodeIcoBitmap(entry.bytes);
  const { canvas, ctx } = createCanvas(px.width, px.height);
  ctx.putImageData(new ImageData(new Uint8ClampedArray(px.data), px.width, px.height), 0, 0);
  return { canvas, ctx };
}

const hexToRgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

function canvasHasAlpha(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const d = ctx.getImageData(0, 0, w, h).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 255) return true;
  return false;
}

async function encodeGif(ctx: CanvasRenderingContext2D, w: number, h: number, colors: number): Promise<{ blob: Blob; colours: number }> {
  const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
  const rgba = ctx.getImageData(0, 0, w, h).data;
  const transparent = canvasHasAlpha(ctx, w, h);
  // rgba4444 keeps one fully transparent colour for see-through pixels
  const format = transparent ? 'rgba4444' : 'rgb565';
  const palette = quantize(rgba, colors, { format, oneBitAlpha: transparent });
  const index = applyPalette(rgba, palette, format);
  const gif = GIFEncoder();
  const ti = transparent ? palette.findIndex((c) => c[3] === 0) : -1;
  gif.writeFrame(index, w, h, { palette, transparent: ti >= 0, transparentIndex: Math.max(ti, 0) });
  gif.finish();
  return { blob: new Blob([new Uint8Array(gif.bytes())], { type: 'image/gif' }), colours: palette.length };
}

async function encodeIcoFile(source: HTMLCanvasElement, set: string): Promise<{ blob: Blob; sizes: number[] }> {
  const longest = Math.max(source.width, source.height);
  const sizes = set === 'single' ? [Math.min(256, longest)] : ICO_SETS[set];
  const images: { size: number; png: Uint8Array }[] = [];
  for (const size of sizes) {
    const { canvas, ctx } = createCanvas(size, size);
    // Fit inside a square, centred, keeping transparency around non-square images
    const scale = size / longest;
    const w = Math.max(1, Math.round(source.width * scale));
    const h = Math.max(1, Math.round(source.height * scale));
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, Math.floor((size - w) / 2), Math.floor((size - h) / 2), w, h);
    const blob = await toBlob(canvas, 'png', 1);
    images.push({ size, png: new Uint8Array(await blob.arrayBuffer()) });
  }
  return { blob: new Blob([new Uint8Array(encodeIco(images))], { type: 'image/x-icon' }), sizes };
}

function universalConverter() {
  return defineProcessor(
    z.object({
      dataUrl,
      format: z.enum(Object.keys(OUTPUTS) as [Output, ...Output[]]).optional().default('png'),
      quality,
      background: colorField('#ffffff'),
      keepAlpha: bool(false),
      gifColors: z.enum(['256', '128', '64', '32', '16']).optional().default('256'),
      icoSizes: z.enum(['favicon', 'app', 'single']).optional().default('favicon'),
      expected: z.string().optional(),
    }),
    async (o) => {
      const inputType = mimeOf(o.dataUrl);
      const flatten = o.format === 'jpeg' || (o.format === 'bmp' && !o.keepAlpha);
      const { canvas, ctx } = await sourceCanvas(o.dataUrl, o.format === 'jpeg' ? o.background : undefined);
      const transparent = canvasHasAlpha(ctx, canvas.width, canvas.height);
      const notes: string[] = [];
      if (o.expected && inputType !== o.expected && !(o.expected === 'image/x-icon' && isIco(o.dataUrl))) {
        notes.push(`Your file is ${FORMAT_NAMES[inputType] ?? inputType}, not ${FORMAT_NAMES[o.expected] ?? o.expected} - it was converted anyway.`);
      }
      let blob: Blob;
      let outSize: { width: number; height: number } | undefined;
      const stats: Record<string, string> = { 'From → to': `${FORMAT_NAMES[inputType] ?? (isIco(o.dataUrl) ? 'ICO' : inputType)} → ${o.format === 'jpeg' ? 'JPG' : o.format.toUpperCase()}` };
      if (o.format === 'gif') {
        const gif = await encodeGif(ctx, canvas.width, canvas.height, Number(o.gifColors));
        blob = gif.blob;
        stats.Colours = `${gif.colours} (GIF maximum is 256)`;
        if (inputType === 'image/jpeg' || inputType === 'image/webp') notes.push('GIF can show at most 256 colours, so photos may look banded or grainy. For photos, JPG or WebP is a better choice.');
      } else if (o.format === 'bmp') {
        const px = ctx.getImageData(0, 0, canvas.width, canvas.height);
        blob = new Blob([new Uint8Array(encodeBmp(px, { alpha: o.keepAlpha, background: hexToRgb(o.background) }))], { type: 'image/bmp' });
        stats['Bit depth'] = o.keepAlpha ? '32-bit with transparency' : '24-bit';
        notes.push('BMP files are uncompressed, so they are much larger than PNG or JPG.');
      } else if (o.format === 'ico') {
        const ico = await encodeIcoFile(canvas, o.icoSizes);
        blob = ico.blob;
        stats['Sizes inside'] = ico.sizes.map((n) => `${n}×${n}`).join(', ');
        outSize = { width: Math.max(...ico.sizes), height: Math.max(...ico.sizes) };
        if (canvas.width !== canvas.height) notes.push('Icons are square, so the image was centred with transparent space around it.');
        if (Math.max(canvas.width, canvas.height) < Math.max(...ico.sizes)) notes.push('Some icon sizes are larger than your image, so they were enlarged and may look soft. Start from an image of at least 256×256 for sharp icons.');
      } else {
        blob = await toBlob(canvas, o.format, o.quality);
      }
      if (transparent) stats.Transparency = flatten ? `Filled with ${o.background}` : o.format === 'gif' ? 'Kept (fully transparent pixels only)' : 'Kept';
      const ext = { png: 'png', jpeg: 'jpg', webp: 'webp', gif: 'gif', bmp: 'bmp', ico: 'ico' }[o.format];
      // Icons report their largest size, not the source image's
      return describe(blob, canvas, o.dataUrl, { stats, extension: ext, note: notes.join(' ') || undefined, ...outSize });
    }
  );
}

export const processors: ProcessorMap = {
  'image-compressor': defineProcessor(
    z.object({
      dataUrl,
      mode: z.enum(['quality', 'size']).optional().default('quality'),
      quality: z.coerce.number().min(0.05).max(1).optional().default(0.75),
      targetKb: z.coerce.number().min(5, 'The target must be at least 5 KB').max(50000).optional().default(200),
      format: z.enum(['auto', 'jpeg', 'webp', 'png']).optional().default('auto'),
      maxDimension: z.coerce.number().int().min(0).max(16000).optional().default(0),
    }),
    async (o) => {
      const img = await loadImage(o.dataUrl);
      const transparent = hasTransparency(img);
      // Auto: WebP keeps transparency at small sizes; JPG is the most compatible for photos
      const format: Format = o.format === 'auto' ? (transparent ? 'webp' : 'jpeg') : o.format;
      const longest = Math.max(img.naturalWidth, img.naturalHeight);
      const scale = o.maxDimension && longest > o.maxDimension ? o.maxDimension / longest : 1;
      const plan = planResize(img.naturalWidth, img.naturalHeight, { width: Math.round(img.naturalWidth * scale), height: Math.round(img.naturalHeight * scale), fit: 'stretch' });
      const { canvas, ctx } = createCanvas(plan.width, plan.height);
      prepareBackground(ctx, format, plan.width, plan.height);
      drawScaled(ctx, img, plan);

      let q = o.quality;
      let note: string | undefined;
      if (o.mode === 'size') {
        if (format === 'png') throw new ToolError('Target size needs JPG or WebP - PNG is lossless and has no quality setting', 'PNG_TARGET');
        const target = o.targetKb * 1024;
        const search = await searchQuality(async (quality) => (await toBlob(canvas, format, quality)).size, target);
        q = search.quality;
        if (!search.reached) note = `Even at the lowest quality the image is ${(search.size / 1024).toFixed(0)} KB. Set a maximum width/height to make it smaller.`;
      }
      const blob = await toBlob(canvas, format, q);
      const original = dataUrlBytes(o.dataUrl);
      if (blob.size >= original && !note) {
        note = 'The compressed file is not smaller than your original - your image is already well optimised. Keep the original, or try a lower quality or smaller size.';
      }
      return describe(blob, canvas, o.dataUrl, {
        stats: { Format: FORMAT_NAMES[blob.type], Quality: format === 'png' ? 'Lossless' : `${Math.round(q * 100)}%` },
        note,
      });
    }
  ),

  'image-rotate': defineProcessor(
    z.object({
      dataUrl,
      angle: z.string().optional().default('90'),
      customAngle: z.coerce.number().min(-360).max(360).optional().default(0),
      flipHorizontal: bool(false),
      flipVertical: bool(false),
      background: z.enum(['transparent', 'white', 'black']).optional().default('transparent'),
      format: formatOption,
      quality,
    }),
    async (o) => {
      const angle = o.angle === 'custom' ? o.customAngle : Number(o.angle);
      if (!Number.isFinite(angle)) throw new ToolError('Enter a valid angle', 'INVALID_ANGLE');
      const img = await loadImage(o.dataUrl);
      const { width: w, height: h } = rotatedSize(img.naturalWidth, img.naturalHeight, angle);
      let format = outputFormat(o.format, o.dataUrl);
      // Transparent corners need a format that supports transparency
      const oddAngle = angle % 90 !== 0;
      if (oddAngle && o.background === 'transparent' && format === 'jpeg') format = 'png';
      const { canvas, ctx } = createCanvas(w, h);
      if (format === 'jpeg' || (oddAngle && o.background !== 'transparent')) {
        ctx.fillStyle = o.background === 'black' ? '#000000' : '#ffffff';
        ctx.fillRect(0, 0, w, h);
      }
      ctx.translate(w / 2, h / 2);
      ctx.rotate((angle * Math.PI) / 180);
      ctx.scale(o.flipHorizontal ? -1 : 1, o.flipVertical ? -1 : 1);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      return exportCanvas(canvas, format, o.quality, o.dataUrl, {
        stats: { Rotation: `${angle}°` },
        note: format !== outputFormat(o.format, o.dataUrl) ? 'Saved as PNG so the corners can stay transparent.' : undefined,
      });
    }
  ),

  'image-to-grayscale': defineProcessor(
    z.object({
      dataUrl,
      effect: z.enum(['grayscale', 'sepia', 'blackwhite']).optional().default('grayscale'),
      method: z.enum(['luminance', 'average', 'lightness']).optional().default('luminance'),
      intensity: z.coerce.number().min(0).max(1).optional().default(1),
      threshold: z.coerce.number().int().min(0).max(255).optional().default(128),
      format: formatOption,
      quality,
    }),
    async (o) => {
      const img = await loadImage(o.dataUrl);
      const format = outputFormat(o.format, o.dataUrl);
      const { canvas, ctx } = createCanvas(img.naturalWidth, img.naturalHeight);
      prepareBackground(ctx, format, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = pixels.data;
      const k = o.intensity;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const y =
          o.method === 'average' ? (r + g + b) / 3 : o.method === 'lightness' ? (Math.max(r, g, b) + Math.min(r, g, b)) / 2 : 0.2126 * r + 0.7152 * g + 0.0722 * b; // Rec. 709 luma
        let nr = y, ng = y, nb = y;
        if (o.effect === 'sepia') {
          nr = Math.min(255, 0.393 * r + 0.769 * g + 0.189 * b);
          ng = Math.min(255, 0.349 * r + 0.686 * g + 0.168 * b);
          nb = Math.min(255, 0.272 * r + 0.534 * g + 0.131 * b);
        } else if (o.effect === 'blackwhite') {
          nr = ng = nb = y >= o.threshold ? 255 : 0;
        }
        // Blend with the original by intensity
        d[i] = Math.round(r + (nr - r) * k);
        d[i + 1] = Math.round(g + (ng - g) * k);
        d[i + 2] = Math.round(b + (nb - b) * k);
      }
      ctx.putImageData(pixels, 0, 0);
      return exportCanvas(canvas, format, o.quality, o.dataUrl, {
        stats: { Effect: { grayscale: 'Grayscale', sepia: 'Sepia', blackwhite: 'Black & white' }[o.effect] + (k < 1 ? ` (${Math.round(k * 100)}%)` : '') },
      });
    }
  ),

  'image-resizer': defineProcessor(
    z.object({
      dataUrl,
      mode: z.enum(['pixels', 'percent', 'preset']).optional().default('pixels'),
      preset: z.string().optional().default('instagram-square'),
      width: z.preprocess((v) => (v === '' || v === null ? undefined : v), z.coerce.number().int().min(1).max(16000).optional()),
      height: z.preprocess((v) => (v === '' || v === null ? undefined : v), z.coerce.number().int().min(1).max(16000).optional()),
      percent: z.coerce.number().min(1).max(1000).optional().default(50),
      fit: z.enum(['fit', 'cover', 'stretch', 'pad']).optional().default('fit'),
      padColor: colorField('#ffffff'),
      format: formatOption,
      quality,
    }),
    async (o) => {
      const img = await loadImage(o.dataUrl);
      let width = o.width, height = o.height;
      if (o.mode === 'preset') {
        const preset = RESIZE_PRESETS[o.preset];
        if (!preset) throw new ToolError('Choose a preset size', 'INVALID_PRESET');
        [width, height] = preset;
      }
      const plan = planResize(img.naturalWidth, img.naturalHeight, {
        width,
        height,
        fit: o.mode === 'preset' && o.fit === 'fit' ? 'cover' : o.fit,
        percent: o.mode === 'percent' ? o.percent : undefined,
      });
      const format = outputFormat(o.format, o.dataUrl);
      const { canvas, ctx } = createCanvas(plan.width, plan.height);
      if (o.fit === 'pad' || format === 'jpeg') {
        ctx.fillStyle = o.fit === 'pad' ? o.padColor : '#ffffff';
        ctx.fillRect(0, 0, plan.width, plan.height);
      }
      drawScaled(ctx, img, plan);
      // How much the source pixels were stretched; small enlargements are not worth a warning
      const scale = Math.max(plan.dw / plan.sw, plan.dh / plan.sh);
      return exportCanvas(canvas, format, o.quality, o.dataUrl, {
        stats: { Original: `${img.naturalWidth}×${img.naturalHeight}` },
        note:
          scale > 1.05
            ? `The image was enlarged by ${Math.round((scale - 1) * 100)}% beyond its original resolution, so it may look soft. Start from a larger image for the sharpest result.`
            : undefined,
      });
    }
  ),

  'image-to-base64': defineProcessor(
    z.object({ dataUrl, output: z.enum(['data-url', 'base64', 'html', 'css', 'markdown']).optional().default('data-url') }),
    ({ dataUrl: url, output }) => {
      const base64 = url.slice(url.indexOf(',') + 1);
      const result = {
        'data-url': url,
        base64,
        html: `<img src="${url}" alt="">`,
        css: `background-image: url("${url}");`,
        markdown: `![image](${url})`,
      }[output];
      const bytes = dataUrlBytes(url);
      return {
        result,
        stats: {
          'Image size': `${(bytes / 1024).toFixed(1)} KB`,
          'Base64 length': `${base64.length.toLocaleString('en-US')} characters`,
          Overhead: `+${Math.round((base64.length / bytes - 1) * 100)}%`,
          ...(bytes > 100 * 1024 ? { Advice: 'Large - better as a normal file' } : {}),
        },
      };
    }
  ),

  'jpg-to-png': converter(),
  'jpg-to-webp': converter(),
  'png-to-jpg': converter(),
  'png-to-webp': converter(),
  'webp-to-jpg': converter(),
  'webp-to-png': converter(),

  'image-ocr': defineProcessor(
    z.object({
      dataUrl,
      language: z.enum(['eng', 'spa', 'fra', 'deu', 'ita', 'por', 'nld', 'hin', 'ara', 'chi_sim', 'jpn', 'rus']).optional().default('eng'),
      layout: z.enum(['auto', 'block', 'line', 'sparse']).optional().default('auto'),
      enhance: bool(true),
    }),
    async (o) => {
      const started = performance.now();
      let source = o.dataUrl;
      if (o.enhance) {
        // Upscale small images and boost contrast in grayscale - both help recognition
        const img = await loadImage(o.dataUrl);
        const scale = Math.min(3, Math.max(1, 1500 / Math.max(img.naturalWidth, img.naturalHeight)));
        const { canvas, ctx } = createCanvas(Math.round(img.naturalWidth * scale), Math.round(img.naturalHeight * scale));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const px = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = px.data;
        let min = 255, max = 0;
        for (let i = 0; i < d.length; i += 4) {
          const y = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
          d[i] = d[i + 1] = d[i + 2] = y;
          if (y < min) min = y;
          if (y > max) max = y;
        }
        const range = Math.max(1, max - min);
        for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = ((d[i] - min) * 255) / range;
        ctx.putImageData(px, 0, 0);
        source = canvas.toDataURL('image/png');
      }

      const { createWorker, PSM } = await import('tesseract.js');
      // The OCR engine and language data are downloaded on first use, then cached by the browser
      const worker = await createWorker(o.language);
      try {
        const psm = { auto: PSM.AUTO, block: PSM.SINGLE_BLOCK, line: PSM.SINGLE_LINE, sparse: PSM.SPARSE_TEXT }[o.layout];
        await worker.setParameters({ tessedit_pageseg_mode: psm });
        const { data } = await worker.recognize(source);
        const text = data.text.trim();
        if (!text) throw new ToolError('No text was found in this image. Try a sharper image, or a different layout setting.', 'NO_TEXT');
        const confidence = Math.round(data.confidence);
        return {
          result: text,
          stats: {
            Confidence: `${confidence}%${confidence < 60 ? ' (low - check the result)' : ''}`,
            Words: text.split(/\s+/).length,
            Lines: text.split('\n').filter((l) => l.trim()).length,
            Time: `${((performance.now() - started) / 1000).toFixed(1)} s`,
          },
        };
      } finally {
        await worker.terminate();
      }
    }
  ),
  'image-converter': universalConverter(),
  'png-to-bmp': universalConverter(),
  'png-to-gif': universalConverter(),
  'png-to-ico': universalConverter(),
  'jpg-to-bmp': universalConverter(),
  'jpg-to-gif': universalConverter(),
  'jpg-to-ico': universalConverter(),

  'ico-to-png': defineProcessor(
    z.object({ dataUrl, pick: z.enum(['largest', '16', '32', '48', '64', '128', '256']).optional().default('largest') }),
    async (o) => {
      if (!isIco(o.dataUrl)) throw new ToolError('Choose an .ico file - this one is not an icon', 'NOT_ICO');
      let entries;
      try {
        entries = parseIco(base64Bytes(o.dataUrl));
      } catch (e) {
        throw new ToolError((e as Error).message, 'INVALID_ICO');
      }
      const target = o.pick === 'largest' ? Infinity : Number(o.pick);
      // The requested size, or the closest one available
      const entry = [...entries].sort((a, b) => Math.abs(a.width - target) - Math.abs(b.width - target) || b.bpp - a.bpp)[0];
      const { canvas } = await icoEntryCanvas(entry);
      const blob = await toBlob(canvas, 'png', 1);
      const list = [...new Map(entries.map((e) => [`${e.width}×${e.height}`, e])).values()].sort((a, b) => a.width - b.width);
      return describe(blob, canvas, o.dataUrl, {
        extension: 'png',
        stats: {
          'Sizes in this icon': list.map((e) => `${e.width}×${e.height}`).join(', '),
          'Size extracted': `${canvas.width}×${canvas.height}${o.pick !== 'largest' && entry.width !== target ? ` (closest to ${target})` : ''}`,
          'Stored as': entry.kind === 'png' ? 'PNG' : `${entry.bpp}-bit bitmap`,
        },
      });
    }
  ),

  'base64-to-image': defineProcessor(z.object({ text: z.string().min(1, 'Paste Base64 image data or a data URL') }), async ({ text: input }) => {
    const trimmed = input.trim().replace(/^["'`]|["'`;,]+$/g, '').replace(/^url\((['"]?)(.*)\1\)$/, '$2');
    const b64 = (trimmed.includes(',') && trimmed.startsWith('data:') ? trimmed.slice(trimmed.indexOf(',') + 1) : trimmed).replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/');
    if (!b64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) throw new ToolError('This is not valid Base64 - it may be cut off or contain other text', 'INVALID_BASE64');
    let bytes: Uint8Array;
    try {
      bytes = Uint8Array.from(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0));
    } catch {
      throw new ToolError('This Base64 could not be decoded', 'INVALID_BASE64');
    }
    const type = sniffImage(bytes);
    if (!type) throw new ToolError('The data decodes, but it is not a recognised image (PNG, JPG, GIF, WebP, BMP, ICO, SVG or AVIF)', 'NOT_AN_IMAGE');
    const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: type.mime }));
    let dims = '';
    try {
      const img = await loadImage(url);
      dims = `${img.naturalWidth}×${img.naturalHeight}`;
    } catch {
      dims = 'Your browser cannot display this format';
    }
    const kb = bytes.length >= 1024 ? `${(bytes.length / 1024).toFixed(1)} KB` : `${bytes.length} bytes`;
    return {
      result: `data:${type.mime};base64,${b64}`,
      images: [{ url, label: `${type.name} · ${dims}` }],
      download: { url, fileName: `image.${type.ext}` },
      stats: { Format: type.name, Dimensions: dims, 'File size': kb, 'Base64 length': `${b64.length.toLocaleString('en-US')} characters` },
      ...(type.mime === 'image/svg+xml' ? { note: 'SVG images can contain scripts. It is shown here safely as an image, but only use SVGs from sources you trust on your own site.' } : {}),
    };
  }),

  'qr-code-decoder': defineProcessor(z.object({ dataUrl }), async (o) => {
    const { default: jsQR } = await import('jsqr');
    const img = await loadImage(o.dataUrl);
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    // Phone photos are large and small screenshots are tiny; try a few scales until one decodes
    const longest = Math.max(w, h);
    const scales = [...new Set([Math.min(1, 1200 / longest), Math.min(1, 800 / longest), 1, longest < 400 ? 2 : 0, longest < 200 ? 4 : 0].filter((x) => x > 0))];
    let found: ReturnType<typeof jsQR> = null;
    for (const scale of scales) {
      const { canvas, ctx } = createCanvas(Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)));
      // A white backing makes transparent PNG codes readable
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = scale < 1;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      // attemptBoth also reads light-on-dark (inverted) codes
      found = jsQR(pixels.data, canvas.width, canvas.height, { inversionAttempts: 'attemptBoth' });
      if (found) break;
    }
    if (!found) {
      throw new ToolError(
        'No QR code found. Make sure the whole code is in the picture, in focus and not cut off - cropping the image to just the code often helps.',
        'NO_QR'
      );
    }
    const text = found.data || new TextDecoder().decode(new Uint8Array(found.binaryData));
    if (!text) throw new ToolError('A QR code was found, but it is empty', 'EMPTY_QR');
    const parsed = parseQrPayload(text);
    return {
      result: text,
      stats: {
        Contains: parsed.kind,
        Characters: text.length.toLocaleString('en-US'),
        'QR version': `${found.version} (${17 + found.version * 4}×${17 + found.version * 4})`,
      },
      ...(parsed.fields.length ? { table: table(['Field', 'Value'], parsed.fields) } : {}),
      ...(parsed.kind === 'URL' ? { note: 'Check the address before opening it - QR codes are sometimes used to hide misleading links.' } : {}),
    };
  }),
};

// ---------- Favicon package, SVG <-> PNG, text to image ----------

/** A rounded rectangle path (radius in px) */
function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draws a canvas scaled to a square of the given size, optionally on a solid background */
async function squarePng(source: HTMLCanvasElement, size: number, background?: string) {
  const { canvas, ctx } = createCanvas(size, size);
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, size, size);
  }
  ctx.drawImage(source, 0, 0, size, size);
  return new Uint8Array(await (await toBlob(canvas, 'png', 1)).arrayBuffer());
}

export function faviconHtml(themeColor: string) {
  return [
    '<link rel="icon" href="/favicon.ico" sizes="48x48">',
    '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">',
    '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">',
    '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">',
    '<link rel="manifest" href="/site.webmanifest">',
    `<meta name="theme-color" content="${themeColor}">`,
  ].join('\n');
}

export function webManifest(name: string, shortName: string, themeColor: string, background: string) {
  return JSON.stringify(
    {
      name,
      short_name: shortName,
      icons: [
        { src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
        { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
      ],
      theme_color: themeColor,
      background_color: background,
      display: 'standalone',
    },
    null,
    2
  );
}

/** Reads the intrinsic size of an SVG and returns a copy with an explicit pixel size, so it rasterises sharply */
export function sizedSvg(svgText: string, scale: number, width?: number) {
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  const root = doc.documentElement;
  if (root.nodeName.toLowerCase() !== 'svg' || doc.getElementsByTagName('parsererror').length) {
    throw new ToolError('This file is not a valid SVG image', 'INVALID_SVG');
  }
  const num = (v: string | null) => {
    // Plain numbers and px are pixels; %, em and other units cannot be resolved here
    const m = v?.trim().match(/^([\d.]+)(px)?$/);
    return m ? parseFloat(m[1]) : undefined;
  };
  const vb = root.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
  const vbOk = vb && vb.length === 4 && vb.every((n) => Number.isFinite(n)) && vb[2] > 0 && vb[3] > 0;
  let w = num(root.getAttribute('width'));
  let h = num(root.getAttribute('height'));
  if (vbOk) {
    if (!w && !h) [w, h] = [vb[2], vb[3]];
    else if (!w) w = (h! * vb[2]) / vb[3];
    else if (!h) h = (w * vb[3]) / vb[2];
  }
  const sizeKnown = Boolean(w && h);
  w ??= 300;
  h ??= 150;
  if (!vbOk) root.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const factor = width ? width / w : scale;
  const outW = Math.max(1, Math.round(w * factor));
  const outH = Math.max(1, Math.round(h * factor));
  root.setAttribute('width', String(outW));
  root.setAttribute('height', String(outH));
  return { svg: new XMLSerializer().serializeToString(root), width: outW, height: outH, intrinsic: { width: w, height: h }, sizeKnown };
}

function decodeDataUrlText(url: string) {
  const comma = url.indexOf(',');
  const meta = url.slice(0, comma);
  const body = url.slice(comma + 1);
  return meta.includes(';base64') ? new TextDecoder().decode(base64Bytes(url)) : decodeURIComponent(body);
}

const FONT_STACKS: Record<string, string> = {
  sans: 'Inter, "Helvetica Neue", Arial, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: '"SF Mono", Menlo, Consolas, monospace',
  handwriting: '"Comic Sans MS", "Segoe Print", "Bradley Hand", cursive',
  impact: 'Impact, "Arial Black", sans-serif',
};

const TRACE_PRESETS = ['default', 'detailed', 'posterized2', 'curvy', 'sharp', 'grayscale'] as const;

Object.assign(processors, {
  'favicon-generator': defineProcessor(
    z.object({
      dataUrl,
      background: z.enum(['transparent', 'color']).optional().default('transparent'),
      bgColor: colorField('#ffffff'),
      radius: z.coerce.number().min(0).max(50).optional().default(0),
      padding: z.coerce.number().min(0).max(30).optional().default(0),
      appName: z.string().max(60).optional().default(''),
      themeColor: colorField('#ffffff'),
    }),
    async (o) => {
      const { canvas: src } = await sourceCanvas(o.dataUrl);
      // A 512 px master: background (optionally rounded), then the image centred inside the padding
      const size = 512;
      const { canvas: master, ctx } = createCanvas(size, size);
      if (o.background === 'color') {
        ctx.fillStyle = o.bgColor;
        roundedRect(ctx, 0, 0, size, size, (o.radius / 100) * size);
        ctx.fill();
      }
      const inner = size * (1 - (2 * o.padding) / 100);
      const scale = inner / Math.max(src.width, src.height);
      const w = src.width * scale;
      const h = src.height * scale;
      ctx.drawImage(src, (size - w) / 2, (size - h) / 2, w, h);

      const ico = await encodeIcoFile(master, 'favicon');
      // iOS shows transparent touch icons on black, so the Apple icon always gets a background
      const appleBg = o.background === 'color' && o.radius === 0 ? undefined : o.background === 'color' ? o.bgColor : '#ffffff';
      const name = o.appName.trim() || 'My Website';
      const files: Record<string, Uint8Array> = {
        'favicon.ico': new Uint8Array(await ico.blob.arrayBuffer()),
        'favicon-16x16.png': await squarePng(master, 16),
        'favicon-32x32.png': await squarePng(master, 32),
        'apple-touch-icon.png': await squarePng(master, 180, appleBg),
        'android-chrome-192x192.png': await squarePng(master, 192),
        'android-chrome-512x512.png': await squarePng(master, 512),
        'site.webmanifest': new TextEncoder().encode(webManifest(name, name.slice(0, 12), o.themeColor, o.background === 'color' ? o.bgColor : '#ffffff')),
      };
      const html = faviconHtml(o.themeColor);
      files['favicon-html.txt'] = new TextEncoder().encode(html + '\n');
      const { zipSync } = await import('fflate');
      const zip = new Blob([new Uint8Array(zipSync(files, { level: 6 }))], { type: 'application/zip' });
      const preview = await toBlob(master, 'png', 1);
      const notes: string[] = [];
      if (src.width !== src.height) notes.push('Your image is not square, so it was centred with space around it. A square image gives the best result.');
      if (Math.max(src.width, src.height) < 512) notes.push(`Your image is ${src.width}×${src.height}; the 512 px icon was enlarged and may look soft. Start from at least 512×512 for sharp icons.`);
      return {
        dataUrl: URL.createObjectURL(preview),
        format: 'image/png',
        width: size,
        height: size,
        result: html,
        download: { url: URL.createObjectURL(zip), fileName: 'favicon-package.zip', label: 'ZIP' },
        stats: { 'Files in ZIP': String(Object.keys(files).length), 'ZIP size': `${(zip.size / 1024).toFixed(1)} KB`, 'ICO sizes': ico.sizes.map((n) => `${n}×${n}`).join(', ') },
        note: notes.join(' ') || undefined,
      };
    }
  ),

  'svg-to-png': defineProcessor(
    z.object({
      dataUrl,
      scale: z.enum(['1', '2', '3', '4', 'width']).optional().default('2'),
      width: z.coerce.number().int().min(1).max(8000).optional().default(1024),
      format: z.enum(['png', 'jpeg', 'webp']).optional().default('png'),
      background: z.enum(['transparent', 'color']).optional().default('transparent'),
      bgColor: colorField('#ffffff'),
    }),
    async (o) => {
      if (mimeOf(o.dataUrl) !== 'image/svg+xml') throw new ToolError('Choose an SVG file (.svg)', 'NOT_SVG');
      const sized = sizedSvg(decodeDataUrlText(o.dataUrl), Number(o.scale) || 1, o.scale === 'width' ? o.width : undefined);
      const url = URL.createObjectURL(new Blob([sized.svg], { type: 'image/svg+xml' }));
      let img: HTMLImageElement;
      try {
        img = await loadImage(url);
      } finally {
        URL.revokeObjectURL(url);
      }
      const { canvas, ctx } = createCanvas(sized.width, sized.height);
      // JPG has no transparency, so it always gets a background
      if (o.background === 'color' || o.format === 'jpeg') {
        ctx.fillStyle = o.background === 'color' ? o.bgColor : '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(img, 0, 0, sized.width, sized.height);
      const blob = await toBlob(canvas, o.format, 0.92);
      return describe(blob, canvas, o.dataUrl, {
        extension: o.format === 'jpeg' ? 'jpg' : o.format,
        // A vector and a bitmap are not comparable, so show the file size instead of "% larger"
        originalSize: undefined,
        stats: { 'SVG size': `${Math.round(sized.intrinsic.width)}×${Math.round(sized.intrinsic.height)}`, Format: o.format === 'jpeg' ? 'JPG' : o.format.toUpperCase(), 'File size': `${(blob.size / 1024).toFixed(1)} KB` },
        note: sized.sizeKnown ? undefined : 'This SVG has no size or viewBox, so the browser default of 300×150 was used. Set a width to control the output size.',
      });
    }
  ),

  'png-to-svg': defineProcessor(
    z.object({
      dataUrl,
      preset: z.enum(TRACE_PRESETS).optional().default('default'),
      colors: z.coerce.number().int().min(2).max(64).optional().default(16),
      maxSize: z.coerce.number().int().min(100).max(2000).optional().default(800),
    }),
    async (o) => {
      const { default: tracer } = await import('imagetracerjs');
      const { canvas: src } = await sourceCanvas(o.dataUrl);
      // Tracing is slow on big images, so trace a smaller copy and scale the paths back up
      const s = Math.min(1, o.maxSize / Math.max(src.width, src.height));
      const { canvas, ctx } = createCanvas(Math.max(1, Math.round(src.width * s)), Math.max(1, Math.round(src.height * s)));
      ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
      const options = { ...tracer.optionpresets[o.preset], numberofcolors: o.preset === 'posterized2' ? Math.min(o.colors, 4) : o.colors, scale: 1 / s, viewbox: true, desc: false };
      // Yield first so the loading spinner can paint before the (synchronous) trace starts
      await new Promise((r) => setTimeout(r, 30));
      let svg = tracer.imagedataToSVG(ctx.getImageData(0, 0, canvas.width, canvas.height), options);
      // Give the SVG its real pixel size so it opens at the original dimensions
      svg = svg.replace(/^<svg /, `<svg width="${src.width}" height="${src.height}" `);
      const blob = new Blob([svg], { type: 'image/svg+xml' });
      const paths = (svg.match(/<path/g) ?? []).length;
      const notes: string[] = [];
      if (blob.size > dataUrlBytes(o.dataUrl) * 3) notes.push('The SVG is much larger than the original. Tracing suits logos, icons and drawings with flat colours; for photos, keep the PNG or JPG.');
      return {
        dataUrl: URL.createObjectURL(blob),
        format: 'image/svg+xml',
        extension: 'svg',
        width: src.width,
        height: src.height,
        originalSize: dataUrlBytes(o.dataUrl),
        compressedSize: blob.size,
        compressionRatio: parseFloat((1 - blob.size / dataUrlBytes(o.dataUrl)).toFixed(3)),
        stats: { Paths: paths.toLocaleString('en-US'), Colours: String(options.numberofcolors), ...(s < 1 ? { 'Traced at': `${canvas.width}×${canvas.height}` } : {}) },
        note: notes.join(' ') || undefined,
      };
    }
  ),

  'text-to-image': defineProcessor(
    z.object({
      text: z.string().min(1, 'Type some text first').max(5000, 'Keep the text under 5,000 characters'),
      font: z.enum(['sans', 'serif', 'mono', 'handwriting', 'impact']).optional().default('sans'),
      fontSize: z.coerce.number().min(8).max(200).optional().default(48),
      bold: bool(false),
      color: colorField('#111827'),
      background: z.enum(['color', 'transparent']).optional().default('color'),
      bgColor: colorField('#ffffff'),
      width: z.coerce.number().int().min(0).max(4000).optional().default(1080),
      padding: z.coerce.number().min(0).max(400).optional().default(60),
      align: z.enum(['left', 'center', 'right']).optional().default('center'),
      format: z.enum(['png', 'jpeg', 'webp']).optional().default('png'),
    }),
    async (o) => {
      const font = `${o.bold ? 'bold ' : ''}${o.fontSize}px ${FONT_STACKS[o.font]}`;
      const measureCtx = createCanvas(1, 1).ctx;
      measureCtx.font = font;
      const measure = (s: string) => measureCtx.measureText(s).width;
      const textWidth = o.width ? o.width - o.padding * 2 : 0;
      if (o.width && textWidth < o.fontSize) throw new ToolError('The image is too narrow for this padding and font size', 'TOO_NARROW');
      const lines = wrapLines(o.text, textWidth, measure);
      const lineHeight = Math.round(o.fontSize * 1.35);
      const contentW = o.width ? textWidth : Math.ceil(Math.max(...lines.map(measure), 1));
      const width = Math.round(contentW + o.padding * 2);
      const height = Math.round(lines.length * lineHeight + o.padding * 2);
      const { canvas, ctx } = createCanvas(width, height);
      if (o.background === 'color' || o.format === 'jpeg') {
        ctx.fillStyle = o.background === 'color' ? o.bgColor : '#ffffff';
        ctx.fillRect(0, 0, width, height);
      }
      ctx.font = font;
      ctx.fillStyle = o.color;
      ctx.textBaseline = 'middle';
      ctx.textAlign = o.align;
      const x = o.align === 'left' ? o.padding : o.align === 'right' ? width - o.padding : width / 2;
      lines.forEach((line, i) => ctx.fillText(line, x, o.padding + i * lineHeight + lineHeight / 2));
      const blob = await toBlob(canvas, o.format, 0.92);
      const url = URL.createObjectURL(blob);
      const ext = o.format === 'jpeg' ? 'jpg' : o.format;
      return {
        images: [{ url, label: `${width}×${height} ${ext.toUpperCase()}` }],
        download: { url, fileName: `text-image.${ext}` },
        stats: { Size: `${width}×${height}`, Lines: String(lines.length), 'File size': `${(blob.size / 1024).toFixed(1)} KB` },
      };
    }
  ),
});

// "Compress image to 100 KB" and similar pages are the compressor with a preset target size
export const COMPRESS_PRESETS = [20, 50, 100, 200, 1024] as const;
for (const kb of COMPRESS_PRESETS) processors[`compress-image-to-${kb === 1024 ? '1mb' : `${kb}kb`}`] = processors['image-compressor'];
