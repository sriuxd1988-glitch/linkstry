'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, ImageUp } from 'lucide-react';
import { fitFontSize } from '@/lib/text-wrap';
import { cn } from '@/lib/utils';
import { readImageFile } from '../ToolEngine';
import type { WidgetProps } from './index';

const FONTS = {
  impact: { label: 'Impact (classic)', stack: 'Impact, "Anton", "Arial Black", sans-serif' },
  arial: { label: 'Arial Bold', stack: '"Arial Black", Arial, sans-serif' },
  comic: { label: 'Comic', stack: '"Comic Sans MS", "Comic Neue", cursive' },
  serif: { label: 'Serif', stack: 'Georgia, "Times New Roman", serif' },
} as const;
type Font = keyof typeof FONTS;

/** The longest side of the downloaded meme; bigger photos are scaled down to keep files shareable */
const MAX_SIDE = 1600;
const LINE_HEIGHT = 1.1;

interface Settings {
  top: string;
  bottom: string;
  font: Font;
  uppercase: boolean;
  /** 0 = fit automatically; otherwise % of the image width */
  size: number;
  color: string;
  outline: string;
}

const DEFAULTS: Settings = { top: '', bottom: '', font: 'impact', uppercase: true, size: 0, color: '#ffffff', outline: '#000000' };

function drawMeme(canvas: HTMLCanvasElement, img: HTMLImageElement, s: Settings) {
  const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * scale);
  const h = Math.round(img.naturalHeight * scale);
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, w, h);

  const margin = Math.round(w * 0.04);
  const box = { width: w - margin * 2, height: h * 0.3 };
  const measureAt = (size: number) => {
    ctx.font = `bold ${size}px ${FONTS[s.font].stack}`;
    return (t: string) => ctx.measureText(t).width;
  };
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.fillStyle = s.color;
  ctx.strokeStyle = s.outline;

  for (const [raw, place] of [
    [s.top, 'top'],
    [s.bottom, 'bottom'],
  ] as const) {
    const text = s.uppercase ? raw.toUpperCase() : raw;
    if (!text.trim()) continue;
    const fitted = s.size
      ? fitFontSize(text, { width: box.width, height: Infinity }, measureAt, { max: (w * s.size) / 100, min: (w * s.size) / 100, lineHeight: LINE_HEIGHT })
      : fitFontSize(text, box, measureAt, { max: w / 7, min: Math.max(10, w / 40), lineHeight: LINE_HEIGHT });
    ctx.font = `bold ${fitted.size}px ${FONTS[s.font].stack}`;
    ctx.lineWidth = Math.max(2, fitted.size / 8);
    const lineH = fitted.size * LINE_HEIGHT;
    ctx.textBaseline = place === 'top' ? 'top' : 'bottom';
    fitted.lines.forEach((line, i) => {
      const y = place === 'top' ? margin + i * lineH : h - margin - (fitted.lines.length - 1 - i) * lineH;
      ctx.strokeText(line, w / 2, y);
      ctx.fillText(line, w / 2, y);
    });
  }
}

const field = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:border-transparent focus:ring-2 focus:ring-ring';

export default function MemeGenerator({ example }: WidgetProps) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [fileName, setFileName] = useState('meme');
  const [s, setS] = useState<Settings>(DEFAULTS);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => setS((prev) => ({ ...prev, [key]: value }));

  const loadUrl = useCallback(
    (url: string, name: string) =>
      new Promise<void>((resolve) => {
        const image = new Image();
        image.onload = () => {
          setImg(image);
          setFileName(name.replace(/\.[^.]+$/, '') || 'meme');
          resolve();
        };
        image.onerror = () => {
          setError('This image could not be opened');
          resolve();
        };
        image.src = url;
      }),
    []
  );

  const loadFile = useCallback(
    async (file?: File) => {
      if (!file) return;
      setError(null);
      try {
        const info = await readImageFile(file);
        await loadUrl(String(info.dataUrl), file.name);
      } catch (e) {
        setError((e as Error).message);
      }
    },
    [loadUrl]
  );

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = Array.from(e.clipboardData?.files ?? []).find((f) => f.type.startsWith('image/'));
      if (file) {
        e.preventDefault();
        loadFile(file);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [loadFile]);

  useEffect(() => {
    if (!example) return;
    const { sampleImage, ...rest } = example.input as Partial<Settings> & { sampleImage?: string };
    setS({ ...DEFAULTS, ...rest });
    if (sampleImage) loadUrl(sampleImage, sampleImage.split('/').pop()!);
  }, [example, loadUrl]);

  // Redraw on every change; fonts may finish loading after the first draw
  useEffect(() => {
    if (!img || !canvasRef.current) return;
    drawMeme(canvasRef.current, img, s);
    document.fonts?.ready.then(() => canvasRef.current && drawMeme(canvasRef.current, img, s));
  }, [img, s]);

  const download = (type: 'png' | 'jpeg') => {
    canvasRef.current?.toBlob(
      (blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${fileName}-meme.${type === 'jpeg' ? 'jpg' : 'png'}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      `image/${type}`,
      0.92
    );
  };

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      <div className="space-y-4">
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => loadFile(e.target.files?.[0])} aria-label="Choose an image" />
        <div
          role="button"
          tabIndex={0}
          onClick={() => fileRef.current?.click()}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            loadFile(e.dataTransfer.files?.[0]);
          }}
          className={cn('cursor-pointer rounded-lg border-2 border-dashed border-input p-5 text-center hover:border-primary/50', dragging && 'border-primary bg-primary/5')}
        >
          <ImageUp className="mx-auto h-7 w-7 text-muted-foreground" />
          <p className="mt-1 text-sm font-medium">{img ? 'Choose a different picture' : 'Choose a picture'}</p>
          <p className="text-xs text-muted-foreground">Click, drag & drop or paste · stays on your device</p>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}

        <label className="block space-y-1 text-sm">
          <span className="font-medium">Top text</span>
          <textarea rows={2} value={s.top} onChange={(e) => set('top', e.target.value)} className={field} placeholder="When the code works first time" />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Bottom text</span>
          <textarea rows={2} value={s.bottom} onChange={(e) => set('bottom', e.target.value)} className={field} placeholder="And you don't know why" />
        </label>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <label className="space-y-1">
            <span className="font-medium">Font</span>
            <select value={s.font} onChange={(e) => set('font', e.target.value as Font)} className={field}>
              {Object.entries(FONTS).map(([k, f]) => (
                <option key={k} value={k}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-medium">Text size {s.size ? `(${s.size}%)` : '(auto)'}</span>
            <input type="range" min={0} max={20} step={1} value={s.size} onChange={(e) => set('size', Number(e.target.value))} className="w-full" aria-label="Text size, 0 is automatic" />
          </label>
          <label className="flex items-center gap-2">
            <input type="color" value={s.color} onChange={(e) => set('color', e.target.value)} className="h-8 w-10 rounded border border-input" />
            Text colour
          </label>
          <label className="flex items-center gap-2">
            <input type="color" value={s.outline} onChange={(e) => set('outline', e.target.value)} className="h-8 w-10 rounded border border-input" />
            Outline colour
          </label>
          <label className="col-span-2 flex items-center gap-2">
            <input type="checkbox" checked={s.uppercase} onChange={(e) => set('uppercase', e.target.checked)} />
            ALL CAPITALS
          </label>
        </div>
      </div>

      <div className="space-y-3">
        <span className="block text-sm font-medium text-muted-foreground">Preview</span>
        {img ? (
          <>
            <canvas ref={canvasRef} className="mx-auto h-auto max-h-[560px] max-w-full rounded-lg border border-input" aria-label="Meme preview" />
            <div className="flex gap-2">
              <button type="button" onClick={() => download('jpeg')} className="flex flex-1 items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 font-medium text-primary-foreground hover:bg-primary-hover">
                <Download className="h-4 w-4" /> Download JPG
              </button>
              <button type="button" onClick={() => download('png')} className="flex items-center gap-2 rounded-lg border border-input px-4 py-2 hover:bg-accent">
                <Download className="h-4 w-4" /> PNG
              </button>
            </div>
          </>
        ) : (
          <div className="flex min-h-[300px] items-center justify-center rounded-lg border border-dashed border-input p-6 text-center text-muted-foreground">
            <p>Choose a picture, or try an example above, then type your captions.</p>
          </div>
        )}
      </div>
    </div>
  );
}
