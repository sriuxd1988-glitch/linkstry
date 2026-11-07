'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Circle, Copy, Crop, Download, ImageUp, RotateCcw, Square } from 'lucide-react';
import { applyRatio, centredRect, moveRect, ratioLabel, resizeRect, roundRect, type Handle, type Rect } from '@/lib/crop';
import { cn } from '@/lib/utils';
import { readImageFile } from '../ToolEngine';
import type { WidgetProps } from './index';

const RATIOS: { label: string; value: number | 'original' | null }[] = [
  { label: 'Free', value: null },
  { label: 'Original', value: 'original' },
  { label: '1:1', value: 1 },
  { label: '4:3', value: 4 / 3 },
  { label: '3:2', value: 3 / 2 },
  { label: '16:9', value: 16 / 9 },
  { label: '4:5', value: 4 / 5 },
  { label: '9:16', value: 9 / 16 },
  { label: '3:4', value: 3 / 4 },
];

/** Matches an example's ratio (a number, "16:9" or "original") to one of the buttons */
function normaliseRatio(v: unknown): number | 'original' | null {
  if (v === 'original') return 'original';
  const n = typeof v === 'string' && v.includes(':') ? Number(v.split(':')[0]) / Number(v.split(':')[1]) : Number(v);
  if (!v || !Number.isFinite(n) || n <= 0) return null;
  const match = RATIOS.find((r) => typeof r.value === 'number' && Math.abs(r.value - n) < 1e-6);
  return match ? (match.value as number) : n;
}

const HANDLES: Handle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
const HANDLE_POS: Record<Handle, string> = {
  nw: 'left-0 top-0 cursor-nwse-resize',
  n: 'left-1/2 top-0 cursor-ns-resize',
  ne: 'left-full top-0 cursor-nesw-resize',
  e: 'left-full top-1/2 cursor-ew-resize',
  se: 'left-full top-full cursor-nwse-resize',
  s: 'left-1/2 top-full cursor-ns-resize',
  sw: 'left-0 top-full cursor-nesw-resize',
  w: 'left-0 top-1/2 cursor-ew-resize',
};

type Format = 'png' | 'jpeg' | 'webp';
const MIME: Record<Format, string> = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' };

interface Loaded {
  dataUrl: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  width: number;
  height: number;
}

const inputClass = 'w-full px-2 py-1.5 border border-input bg-background rounded-md text-sm tabular-nums focus:ring-2 focus:ring-ring focus:border-transparent';

export default function ImageCropper({ example }: WidgetProps) {
  const [image, setImage] = useState<Loaded | null>(null);
  const [rect, setRect] = useState<Rect>({ x: 0, y: 0, w: 0, h: 0 });
  const [ratioChoice, setRatioChoice] = useState<number | 'original' | null>(null);
  const [shape, setShape] = useState<'rect' | 'circle'>('rect');
  const [format, setFormat] = useState<Format>('png');
  const [quality, setQuality] = useState(0.92);
  const [outWidth, setOutWidth] = useState('');
  const [error, setError] = useState('');
  const [output, setOutput] = useState<{ url: string; width: number; height: number; size: number; format: Format } | null>(null);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const drag = useRef<{ kind: 'move' | Handle | 'draw'; startX: number; startY: number; start: Rect; scale: number } | null>(null);

  const W = image?.width ?? 1;
  const H = image?.height ?? 1;
  const ratio = ratioChoice === 'original' ? W / H : ratioChoice;
  // A circle crop is always round
  const effectiveRatio = shape === 'circle' ? 1 : ratio;

  const load = useCallback(async (file: File | undefined, preset?: { ratio?: number | 'original' | null; shape?: 'rect' | 'circle' }) => {
    if (!file) return;
    setError('');
    try {
      const info = await readImageFile(file);
      const img: Loaded = {
        dataUrl: info.dataUrl,
        fileName: info.fileName,
        fileSize: info.fileSize,
        fileType: info.fileType,
        width: info.imageWidth,
        height: info.imageHeight,
      };
      setImage(img);
      setOutput(null);
      const r = preset?.ratio === undefined ? null : preset.ratio;
      const sh = preset?.shape ?? 'rect';
      setRatioChoice(r);
      setShape(sh);
      setFormat(info.fileType === 'image/jpeg' && sh === 'rect' ? 'jpeg' : info.fileType === 'image/webp' ? 'webp' : 'png');
      const lock = sh === 'circle' ? 1 : r === 'original' ? img.width / img.height : r;
      setRect(centredRect(img.width, img.height, lock));
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  // "Try an example": load a sample image with a preset ratio or shape
  useEffect(() => {
    if (!example) return;
    const { sampleImage, ratio: r, shape: sh } = example.input as { sampleImage?: string; ratio?: unknown; shape?: 'rect' | 'circle' };
    if (!sampleImage) return;
    fetch(sampleImage)
      .then((res) => res.blob())
      .then((blob) => load(new File([blob], sampleImage.split('/').pop()!, { type: blob.type }), { ratio: normaliseRatio(r), shape: sh }));
  }, [example, load]);

  // Paste an image anywhere on the page
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = Array.from(e.clipboardData?.files ?? []).find((f) => f.type.startsWith('image/'));
      if (file) {
        e.preventDefault();
        load(file);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [load]);

  const chooseRatio = (value: number | 'original' | null) => {
    setRatioChoice(value);
    const lock = shape === 'circle' ? 1 : value === 'original' ? W / H : value;
    setRect((r) => applyRatio(r, lock, W, H));
  };
  const chooseShape = (value: 'rect' | 'circle') => {
    setShape(value);
    if (value === 'circle') {
      setRect((r) => applyRatio(r, 1, W, H));
      if (format === 'jpeg') setFormat('png');
    }
  };

  // ---- Dragging: positions are converted from screen pixels to image pixels ----
  const startDrag = (kind: 'move' | Handle | 'draw') => (e: React.PointerEvent) => {
    if (!imgRef.current || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const scale = W / imgRef.current.getBoundingClientRect().width;
    let start = rect;
    if (kind === 'draw') {
      const box = imgRef.current.getBoundingClientRect();
      const x = (e.clientX - box.left) * scale;
      const y = (e.clientY - box.top) * scale;
      start = { x, y, w: 0, h: 0 };
    }
    drag.current = { kind, startX: e.clientX, startY: e.clientY, start, scale };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.startX) * d.scale;
    const dy = (e.clientY - d.startY) * d.scale;
    if (d.kind === 'move') setRect(moveRect(d.start, dx, dy, W, H));
    else if (d.kind === 'draw') {
      // Drawing a new box works like dragging its far corner
      const handle: Handle = `${dy < 0 ? 'n' : 's'}${dx < 0 ? 'w' : 'e'}` as Handle;
      const anchor = { x: d.start.x, y: d.start.y, w: 0.001, h: 0.001 };
      if (Math.abs(dx) + Math.abs(dy) > 6 * d.scale) setRect(resizeRect(anchor, handle, dx, dy, effectiveRatio, W, H));
    } else setRect(resizeRect(d.start, d.kind, dx, dy, effectiveRatio, W, H));
  };
  const endDrag = () => {
    drag.current = null;
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 1;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (!moves[e.key]) return;
    e.preventDefault();
    setRect((r) => moveRect(r, moves[e.key][0], moves[e.key][1], W, H));
  };

  const px = roundRect(rect, W, H);
  const setPx = (key: keyof Rect, value: number) => {
    if (!Number.isFinite(value)) return;
    setRect((r) => {
      const next = { ...roundRect(r, W, H), [key]: value };
      if (effectiveRatio && key === 'w') next.h = next.w / effectiveRatio;
      if (effectiveRatio && key === 'h') next.w = next.h * effectiveRatio;
      next.w = Math.min(Math.max(1, next.w), W);
      next.h = Math.min(Math.max(1, next.h), H);
      next.x = Math.min(Math.max(0, next.x), W - next.w);
      next.y = Math.min(Math.max(0, next.y), H - next.h);
      return next;
    });
  };

  const crop = async () => {
    if (!image || !imgRef.current) return;
    const target = Number(outWidth) > 0 ? Math.min(10000, Math.round(Number(outWidth))) : px.w;
    const scale = target / px.w;
    const ow = Math.max(1, Math.round(px.w * scale));
    const oh = Math.max(1, Math.round(px.h * scale));
    const canvas = document.createElement('canvas');
    canvas.width = ow;
    canvas.height = oh;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    if (format === 'jpeg') {
      // JPG has no transparency
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, ow, oh);
    }
    if (shape === 'circle') {
      ctx.beginPath();
      ctx.ellipse(ow / 2, oh / 2, ow / 2, oh / 2, 0, 0, Math.PI * 2);
      ctx.clip();
    }
    ctx.drawImage(imgRef.current, px.x, px.y, px.w, px.h, 0, 0, ow, oh);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, MIME[format], quality));
    if (!blob) {
      setError(`Your browser cannot save ${format.toUpperCase()} images. Choose PNG instead.`);
      return;
    }
    if (output) URL.revokeObjectURL(output.url);
    setOutput({ url: URL.createObjectURL(blob), width: ow, height: oh, size: blob.size, format });
  };

  const download = () => {
    if (!output || !image) return;
    const a = document.createElement('a');
    a.href = output.url;
    a.download = `${image.fileName.replace(/\.[^.]+$/, '')}-cropped.${output.format === 'jpeg' ? 'jpg' : output.format}`;
    a.click();
  };
  const copy = async () => {
    if (!output) return;
    try {
      let blob = await (await fetch(output.url)).blob();
      if (blob.type !== 'image/png') {
        // Clipboards accept PNG
        const bmp = await createImageBitmap(blob);
        const c = document.createElement('canvas');
        c.width = bmp.width;
        c.height = bmp.height;
        c.getContext('2d')!.drawImage(bmp, 0, 0);
        blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/png'));
      }
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard images not supported
    }
  };

  const kb = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(2)} MB` : `${(n / 1024).toFixed(1)} KB`);
  const pct = (v: number, total: number) => `${(v / total) * 100}%`;

  if (!image) {
    return (
      <div className="space-y-2">
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => load(e.target.files?.[0])} aria-label="Choose an image" />
        <div
          role="button"
          tabIndex={0}
          onClick={() => fileRef.current?.click()}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            load(e.dataTransfer.files?.[0]);
          }}
          className="flex min-h-[280px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-input p-8 text-center hover:border-primary/50"
        >
          <ImageUp className="h-10 w-10 text-muted-foreground" aria-hidden />
          <p className="font-medium">Choose, drag & drop, or paste (Ctrl/⌘+V) an image</p>
          <p className="text-sm text-muted-foreground">PNG, JPG, WebP, GIF · up to 25 MB</p>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-3">
        <div
          ref={stageRef}
          className="relative mx-auto w-fit touch-none select-none overflow-hidden rounded-lg bg-[repeating-conic-gradient(#e2e8f0_0%_25%,#f8fafc_0%_50%)] bg-[length:16px_16px]"
          onPointerMove={onMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- local data URL being edited */}
          <img
            ref={imgRef}
            src={image.dataUrl}
            alt="Image to crop"
            draggable={false}
            onPointerDown={startDrag('draw')}
            className="block max-h-[520px] max-w-full cursor-crosshair"
          />
          <div
            role="group"
            tabIndex={0}
            aria-roledescription="crop area"
            aria-label={`Crop area, ${px.w} by ${px.h} pixels at ${px.x}, ${px.y}. Drag to move, use the handles to resize, or the arrow keys to nudge.`}
            onKeyDown={onKeyDown}
            onPointerDown={startDrag('move')}
            className={cn('absolute cursor-move outline-none ring-white focus-visible:ring-2', shape === 'circle' && 'rounded-full')}
            style={{
              left: pct(rect.x, W),
              top: pct(rect.y, H),
              width: pct(rect.w, W),
              height: pct(rect.h, H),
              boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.55)',
              outline: '1px solid rgba(255,255,255,0.9)',
            }}
          >
            {/* Rule-of-thirds guides */}
            <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
              {Array.from({ length: 9 }, (_, i) => (
                <div key={i} className="border-white/40 [&:nth-child(-n+6)]:border-b [&:not(:nth-child(3n))]:border-r" />
              ))}
            </div>
            {HANDLES.map((h) => (
              <span
                key={h}
                onPointerDown={startDrag(h)}
                className={cn('absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-sm border border-slate-700 bg-white shadow', HANDLE_POS[h])}
                aria-hidden
              />
            ))}
            <span className="pointer-events-none absolute left-1/2 top-full mt-1.5 -translate-x-1/2 whitespace-nowrap rounded bg-slate-900/80 px-1.5 py-0.5 text-[11px] text-white">
              {px.w} × {px.h}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="break-all">
            <span className="font-medium text-foreground">{image.fileName}</span> · {W}×{H} · {kb(image.fileSize)}
          </span>
          <span className="flex gap-2">
            <button type="button" onClick={() => fileRef.current?.click()} className="rounded border border-input px-2 py-1 hover:bg-accent">
              Change image
            </button>
            <button
              type="button"
              onClick={() => setRect(centredRect(W, H, effectiveRatio))}
              className="flex items-center gap-1 rounded border border-input px-2 py-1 hover:bg-accent"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          </span>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => load(e.target.files?.[0])} aria-label="Choose an image" />
        </div>
        <p className="text-xs text-muted-foreground">Drag the box to move it, drag a corner or edge to resize, or drag on the image to draw a new box. Arrow keys nudge it (Shift = 10 px).</p>
      </div>

      <div className="space-y-4">
        <div>
          <p className="mb-1.5 text-sm font-medium text-muted-foreground">Aspect ratio</p>
          <div className="flex flex-wrap gap-1.5">
            {RATIOS.map((r) => (
              <button
                key={r.label}
                type="button"
                aria-pressed={ratioChoice === r.value}
                disabled={shape === 'circle' && r.value !== 1 && r.value !== null}
                onClick={() => chooseRatio(r.value)}
                className={cn(
                  'rounded-md border px-2.5 py-1 text-sm disabled:opacity-40',
                  ratioChoice === r.value ? 'border-primary bg-primary/10 text-primary' : 'border-input hover:bg-accent'
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-sm font-medium text-muted-foreground">Shape</p>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                ['rect', 'Rectangle', Square],
                ['circle', 'Circle', Circle],
              ] as const
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                aria-pressed={shape === value}
                onClick={() => chooseShape(value)}
                className={cn('flex items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-sm', shape === value ? 'border-primary bg-primary/10 text-primary' : 'border-input hover:bg-accent')}
              >
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </div>
        </div>

        <fieldset className="grid grid-cols-2 gap-2">
          <legend className="mb-1.5 text-sm font-medium text-muted-foreground">
            Crop area (px) · {ratioLabel(px.w, px.h)}
          </legend>
          {(
            [
              ['x', 'X'],
              ['y', 'Y'],
              ['w', 'Width'],
              ['h', 'Height'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="text-xs text-muted-foreground">
              {label}
              <input type="number" min={key === 'w' || key === 'h' ? 1 : 0} className={inputClass} value={px[key]} onChange={(e) => setPx(key, Number(e.target.value))} />
            </label>
          ))}
        </fieldset>

        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs text-muted-foreground">
            Save as
            <select className={inputClass} value={format} onChange={(e) => setFormat(e.target.value as Format)}>
              <option value="png">PNG</option>
              <option value="jpeg" disabled={shape === 'circle'}>
                JPG
              </option>
              <option value="webp">WebP</option>
            </select>
          </label>
          <label className="text-xs text-muted-foreground">
            Output width (optional)
            <input type="number" min={1} max={10000} placeholder={String(px.w)} className={inputClass} value={outWidth} onChange={(e) => setOutWidth(e.target.value)} />
          </label>
          {format !== 'png' && (
            <label className="col-span-2 text-xs text-muted-foreground">
              Quality: {Math.round(quality * 100)}%
              <input type="range" min={0.1} max={1} step={0.05} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="w-full" />
            </label>
          )}
        </div>

        <button
          type="button"
          onClick={crop}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 font-medium text-primary-foreground hover:bg-primary-hover"
        >
          <Crop className="h-4 w-4" /> Crop image
        </button>
        {error && <p className="text-sm text-destructive">{error}</p>}

        {output && (
          <div className="space-y-3 rounded-lg border border-input p-3">
            <div className="rounded-md bg-[repeating-conic-gradient(#e2e8f0_0%_25%,#f8fafc_0%_50%)] bg-[length:12px_12px] p-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- blob URL result */}
              <img src={output.url} alt="Cropped result" className="mx-auto max-h-56" />
            </div>
            <p className="text-xs text-muted-foreground">
              {output.width}×{output.height} · {output.format === 'jpeg' ? 'JPG' : output.format.toUpperCase()} · {kb(output.size)}
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={download} className="flex flex-1 items-center justify-center gap-2 rounded-full bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover">
                <Download className="h-4 w-4" /> Download
              </button>
              <button type="button" onClick={copy} className="flex items-center gap-1.5 rounded-lg border border-input px-3 py-2 text-sm hover:bg-accent">
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
