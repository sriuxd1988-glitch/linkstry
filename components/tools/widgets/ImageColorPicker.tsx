'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, ImageUp, Pipette, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { readImageFile } from '../ToolEngine';
import type { WidgetProps } from './index';

interface Rgb {
  r: number;
  g: number;
  b: number;
}

const hex = ({ r, g, b }: Rgb) => `#${[r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
const rgbText = ({ r, g, b }: Rgb) => `rgb(${r}, ${g}, ${b})`;
function hslText({ r, g, b }: Rgb) {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === R ? (G - B) / d + (G < B ? 6 : 0) : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
    h *= 60;
  }
  return `hsl(${Math.round(h)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
}
/** Black or white text, whichever reads better on the swatch */
const textOn = ({ r, g, b }: Rgb) => (0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#111' : '#fff');

/**
 * The main colours of an image: pixels are grouped into 4-bit-per-channel buckets on a downsized copy, the busiest
 * buckets are averaged, and buckets too close to a colour already chosen are skipped so the palette stays varied.
 */
function dominantColours(data: Uint8ClampedArray, count: number): { colour: Rgb; share: number }[] {
  const buckets = new Map<number, { r: number; g: number; b: number; n: number }>();
  let total = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue; // skip transparent pixels
    const key = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
    const b = buckets.get(key) ?? { r: 0, g: 0, b: 0, n: 0 };
    b.r += data[i];
    b.g += data[i + 1];
    b.b += data[i + 2];
    b.n++;
    buckets.set(key, b);
    total++;
  }
  const sorted = [...buckets.values()].sort((a, b) => b.n - a.n).map((b) => ({ colour: { r: Math.round(b.r / b.n), g: Math.round(b.g / b.n), b: Math.round(b.b / b.n) }, n: b.n }));
  const picked: { colour: Rgb; n: number }[] = [];
  const dist = (a: Rgb, b: Rgb) => Math.sqrt((a.r - b.r) ** 2 * 0.3 + (a.g - b.g) ** 2 * 0.59 + (a.b - b.b) ** 2 * 0.11);
  for (const c of sorted) {
    const near = picked.find((p) => dist(p.colour, c.colour) < 28);
    if (near) near.n += c.n;
    else if (picked.length < count) picked.push({ ...c });
  }
  return picked.sort((a, b) => b.n - a.n).map((p) => ({ colour: p.colour, share: total ? p.n / total : 0 }));
}

function CopyChip({ value, className }: { value: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(value).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1200);
        });
      }}
      className={cn('inline-flex items-center gap-1.5 rounded-md border border-input px-2 py-1 font-mono text-xs hover:bg-accent', className)}
      title={`Copy ${value}`}
    >
      {done ? <Check className="h-3.5 w-3.5 text-green-600" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
      {value}
    </button>
  );
}

const LOUPE = 11; // pixels across in the magnifier

export default function ImageColorPicker({ example }: WidgetProps) {
  const [image, setImage] = useState<{ url: string; name: string; width: number; height: number } | null>(null);
  const [hover, setHover] = useState<Rgb | null>(null);
  const [current, setCurrent] = useState<Rgb | null>(null);
  const [picked, setPicked] = useState<Rgb[]>([]);
  const [palette, setPalette] = useState<{ colour: Rgb; share: number }[]>([]);
  const [paletteSize, setPaletteSize] = useState(8);
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const loupeRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pixels = useRef<ImageData | null>(null);

  const load = useCallback(async (file: File | undefined) => {
    if (!file) return;
    setError('');
    try {
      const img = await readImageFile(file);
      setImage({ url: img.dataUrl as string, name: file.name, width: img.imageWidth as number, height: img.imageHeight as number });
      setPicked([]);
      setCurrent(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  // Draw the image at its own size; CSS scales the canvas down to fit, so every pixel can still be picked exactly
  useEffect(() => {
    if (!image) return;
    const el = new Image();
    el.onload = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = el.naturalWidth;
      canvas.height = el.naturalHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(el, 0, 0);
      pixels.current = ctx.getImageData(0, 0, canvas.width, canvas.height);
      // Palette from a copy at most 200px across - plenty for the main colours and fast on big photos
      const scale = Math.min(1, 200 / Math.max(el.naturalWidth, el.naturalHeight));
      const small = document.createElement('canvas');
      small.width = Math.max(1, Math.round(el.naturalWidth * scale));
      small.height = Math.max(1, Math.round(el.naturalHeight * scale));
      const sctx = small.getContext('2d');
      if (!sctx) return;
      sctx.drawImage(el, 0, 0, small.width, small.height);
      const data = sctx.getImageData(0, 0, small.width, small.height).data;
      setPalette(dominantColours(data, paletteSize));
    };
    el.src = image.url;
  }, [image, paletteSize]);

  // "Try an example": a sample picture
  useEffect(() => {
    const sample = (example?.input as { sampleImage?: string } | undefined)?.sampleImage;
    if (!sample) return;
    fetch(sample)
      .then((r) => r.blob())
      .then((blob) => load(new File([blob], sample.split('/').pop()!, { type: blob.type })))
      .catch(() => setError('Could not load the sample image'));
  }, [example, load]);

  // Paste an image anywhere on the page
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = Array.from(e.clipboardData?.files ?? []).find((f) => f.type.startsWith('image/'));
      if (file) load(file);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [load]);

  const pixelAt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const data = pixels.current;
    if (!canvas || !data) return null;
    const box = canvas.getBoundingClientRect();
    const x = Math.min(canvas.width - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * canvas.width)));
    const y = Math.min(canvas.height - 1, Math.max(0, Math.floor(((e.clientY - box.top) / box.height) * canvas.height)));
    const i = (y * data.width + x) * 4;
    return { x, y, colour: { r: data.data[i], g: data.data[i + 1], b: data.data[i + 2] } };
  };

  const drawLoupe = (x: number, y: number) => {
    const loupe = loupeRef.current;
    const canvas = canvasRef.current;
    if (!loupe || !canvas) return;
    const ctx = loupe.getContext('2d');
    if (!ctx) return;
    const half = Math.floor(LOUPE / 2);
    const cell = loupe.width / LOUPE;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, loupe.width, loupe.height);
    ctx.drawImage(canvas, x - half, y - half, LOUPE, LOUPE, 0, 0, loupe.width, loupe.height);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.strokeRect(half * cell, half * cell, cell, cell);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1;
    ctx.strokeRect(half * cell - 1, half * cell - 1, cell + 2, cell + 2);
  };

  const pick = (c: Rgb) => {
    setCurrent(c);
    setPicked((list) => [c, ...list.filter((p) => hex(p) !== hex(c))].slice(0, 12));
  };

  const eyedropper = async () => {
    const EyeDropperCtor = (window as unknown as { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper;
    if (!EyeDropperCtor) return;
    try {
      const { sRGBHex } = await new EyeDropperCtor().open();
      const n = parseInt(sRGBHex.slice(1), 16);
      pick({ r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 });
    } catch {
      // cancelled
    }
  };

  const shown = hover ?? current;
  const cssVars = palette.map((p, i) => `  --color-${i + 1}: ${hex(p.colour)};`).join('\n');

  return (
    <div className="space-y-5">
      <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={(e) => load(e.target.files?.[0])} aria-label="Choose an image" />

      {!image ? (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            load(e.dataTransfer.files?.[0]);
          }}
          className={cn('flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-input p-10 text-center transition-colors hover:border-primary/50', dragOver && 'border-primary bg-primary/5')}
        >
          <ImageUp className="h-10 w-10 text-muted-foreground" aria-hidden />
          <span className="font-medium">Choose an image, drop it here or paste it</span>
          <span className="text-sm text-muted-foreground">JPG, PNG, WebP, GIF or SVG up to 25 MB. It stays on your device.</span>
        </button>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="space-y-2">
            <div className="overflow-hidden rounded-xl border border-input bg-[repeating-conic-gradient(#e5e5e5_0_25%,#fff_0_50%)] bg-[length:16px_16px]">
              <canvas
                ref={canvasRef}
                className="block h-auto max-h-[560px] w-full cursor-crosshair object-contain"
                aria-label={`${image.name} - click a point to pick its colour`}
                onPointerMove={(e) => {
                  const p = pixelAt(e);
                  if (!p) return;
                  setHover(p.colour);
                  drawLoupe(p.x, p.y);
                }}
                onPointerLeave={() => setHover(null)}
                onPointerDown={(e) => {
                  const p = pixelAt(e);
                  if (p) pick(p.colour);
                }}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span className="truncate">
                {image.name} · {image.width} × {image.height}px
              </span>
              <button type="button" onClick={() => fileRef.current?.click()} className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm font-medium text-foreground hover:bg-accent">
                <ImageUp className="h-4 w-4" aria-hidden /> Another image
              </button>
              {typeof window !== 'undefined' && 'EyeDropper' in window && (
                <button type="button" onClick={eyedropper} className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm font-medium text-foreground hover:bg-accent">
                  <Pipette className="h-4 w-4" aria-hidden /> Pick from screen
                </button>
              )}
            </div>
          </div>

          <aside className="space-y-4">
            <div className="rounded-xl border border-input p-3">
              <div className="flex gap-3">
                <canvas ref={loupeRef} width={110} height={110} className="h-[110px] w-[110px] shrink-0 rounded-lg border border-input bg-muted" aria-hidden />
                <div className="min-w-0 flex-1">
                  <div className="h-14 rounded-lg border border-input" style={{ background: shown ? hex(shown) : 'transparent' }} />
                  <p className="mt-2 text-xs text-muted-foreground">{hover ? 'Under the pointer' : current ? 'Picked' : 'Move over the image, click to pick'}</p>
                </div>
              </div>
              {shown && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <CopyChip value={hex(shown)} />
                  <CopyChip value={rgbText(shown)} />
                  <CopyChip value={hslText(shown)} />
                </div>
              )}
            </div>

            {picked.length > 0 && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Picked colours</h3>
                  <button type="button" onClick={() => setPicked([])} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                    <Trash2 className="h-3.5 w-3.5" aria-hidden /> Clear
                  </button>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {picked.map((c) => (
                    <button key={hex(c)} type="button" title={hex(c)} onClick={() => setCurrent(c)} className="aspect-square rounded-md border border-input" style={{ background: hex(c) }} aria-label={`Show ${hex(c)}`} />
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {error && <p className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}

      {image && palette.length > 0 && (
        <section aria-labelledby="palette-title" className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <h3 id="palette-title" className="font-semibold">
              Main colours in this image
            </h3>
            <label className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
              Colours
              <select value={paletteSize} onChange={(e) => setPaletteSize(Number(e.target.value))} className="rounded-md border border-input bg-background px-2 py-1 text-sm text-foreground">
                {[4, 6, 8, 10, 12].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <CopyChip value={`:root {\n${cssVars}\n}`} className="font-sans" />
          </div>
          <div className="flex h-12 overflow-hidden rounded-xl border border-input" aria-hidden>
            {palette.map((p) => (
              <div key={hex(p.colour)} style={{ background: hex(p.colour), flexGrow: Math.max(p.share, 0.02) }} />
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {palette.map((p) => (
              <button
                key={hex(p.colour)}
                type="button"
                onClick={() => pick(p.colour)}
                className="flex items-end justify-between rounded-lg p-3 text-left font-mono text-xs shadow-sm"
                style={{ background: hex(p.colour), color: textOn(p.colour), minHeight: 72 }}
                title="Pick this colour"
              >
                <span>{hex(p.colour)}</span>
                <span>{Math.round(p.share * 100)}%</span>
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">The &quot;Copy&quot; button above copies the palette as CSS variables. Click a swatch to see its RGB and HSL values.</p>
        </section>
      )}
    </div>
  );
}
