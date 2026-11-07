'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Copy, Download, FileText, FileUp, Loader2, RotateCcw, RotateCw, Trash2, Undo2, X } from 'lucide-react';
import { zipSync } from 'fflate';
import { addPageNumbers, imagesToPdf, mergePdfs, parsePageRanges, PdfError, reorderPdf, splitPdf, watermarkPdf, type PageSize, type Position, type SplitMode } from '@/lib/pdf';
import { cn } from '@/lib/utils';
import type { WidgetProps } from './index';

export type PdfMode = 'merge' | 'split' | 'rotate' | 'remove' | 'organize' | 'to-images' | 'from-images' | 'compress' | 'to-text' | 'page-numbers' | 'watermark';

interface InFile {
  id: number;
  name: string;
  bytes: Uint8Array;
  size: number;
  type: string;
}

interface OutFile {
  name: string;
  blob: Blob;
  note?: string;
}

interface PageState {
  index: number;
  rotation: number;
  removed: boolean;
}

const MAX_FILE = 100 * 1024 * 1024;
const kb = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(2)} MB` : `${(n / 1024).toFixed(1)} KB`);
const inputClass = 'w-full px-3 py-2 border border-input bg-background rounded-lg text-sm focus:ring-2 focus:ring-ring focus:border-transparent';
let nextId = 1;

const COPY: Record<PdfMode, { action: string; drop: string }> = {
  merge: { action: 'Merge PDFs', drop: 'Choose or drop two or more PDF files' },
  split: { action: 'Split PDF', drop: 'Choose or drop a PDF file' },
  rotate: { action: 'Save rotated PDF', drop: 'Choose or drop a PDF file' },
  remove: { action: 'Remove selected pages', drop: 'Choose or drop a PDF file' },
  organize: { action: 'Save new PDF', drop: 'Choose or drop a PDF file' },
  'to-images': { action: 'Convert to images', drop: 'Choose or drop a PDF file' },
  'from-images': { action: 'Create PDF', drop: 'Choose or drop JPG, PNG or WebP images' },
  compress: { action: 'Compress PDF', drop: 'Choose or drop a PDF file' },
  'to-text': { action: 'Extract text', drop: 'Choose or drop a PDF file' },
  'page-numbers': { action: 'Add page numbers', drop: 'Choose or drop a PDF file' },
  watermark: { action: 'Add watermark', drop: 'Choose or drop a PDF file' },
};

const COMPRESS_LEVELS = {
  light: { dpi: 150, quality: 0.8, label: 'Light - best quality (150 dpi)' },
  medium: { dpi: 110, quality: 0.65, label: 'Recommended - good balance (110 dpi)' },
  strong: { dpi: 72, quality: 0.5, label: 'Strong - smallest file (72 dpi)' },
} as const;

export default function PdfWorkbench({ tool, example }: WidgetProps) {
  const mode = (tool.processorConfig?.pdfMode ?? 'merge') as PdfMode;
  const multiple = mode === 'merge' || mode === 'from-images';
  const usesPages = mode === 'rotate' || mode === 'remove' || mode === 'organize';
  const [files, setFiles] = useState<InFile[]>([]);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [pages, setPages] = useState<PageState[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [outputs, setOutputs] = useState<OutFile[]>([]);
  const [text, setText] = useState('');
  const [copied, setCopied] = useState(false);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Options (only the ones for this tool are shown)
  const [split, setSplit] = useState<{ mode: SplitMode; every: number; ranges: string }>({ mode: 'each', every: 2, ranges: '1-2, 3-5' });
  const [img, setImg] = useState({ format: 'jpeg' as 'jpeg' | 'png', dpi: 150, quality: 0.9, ranges: '' });
  const [page, setPage] = useState({ pageSize: 'a4' as PageSize, orientation: 'auto' as 'auto' | 'portrait' | 'landscape', margin: 20 });
  const [compress, setCompress] = useState({ level: 'medium' as keyof typeof COMPRESS_LEVELS, grayscale: false });
  const [numbers, setNumbers] = useState({ position: 'bottom-center' as Position, format: 'Page {n} of {total}', start: 1, size: 10, skipFirst: false });
  const [mark, setMark] = useState({ text: 'CONFIDENTIAL', size: 60, opacity: 0.2, color: '#dc2626', angle: 45 });
  const [textOpts, setTextOpts] = useState({ separators: true });

  const reset = () => {
    setOutputs([]);
    setText('');
    setError('');
  };

  const addFiles = useCallback(
    async (list: File[]) => {
      reset();
      const accepted: InFile[] = [];
      for (const f of list) {
        const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
        const isImage = /^image\/(jpeg|png|webp)$/.test(f.type);
        if (mode === 'from-images' ? !isImage : !isPdf) {
          setError(`"${f.name}" is not ${mode === 'from-images' ? 'a JPG, PNG or WebP image' : 'a PDF'}.`);
          continue;
        }
        if (f.size > MAX_FILE) {
          setError(`"${f.name}" is ${kb(f.size)} - the limit is 100 MB.`);
          continue;
        }
        accepted.push({ id: nextId++, name: f.name, bytes: new Uint8Array(await f.arrayBuffer()), size: f.size, type: f.type });
      }
      if (!accepted.length) return;
      setFiles((prev) => (multiple ? [...prev, ...accepted] : accepted.slice(0, 1)));
    },
    [mode, multiple]
  );

  // Page previews for single-PDF tools
  useEffect(() => {
    if (multiple || !files[0]) {
      setThumbs([]);
      setPages([]);
      return;
    }
    let cancelled = false;
    setBusy('Reading pages…');
    import('@/lib/pdfjs')
      .then(({ thumbnails }) => thumbnails(files[0].bytes, usesPages ? 150 : 110))
      .then((t) => {
        if (cancelled) return;
        setThumbs(t);
        setPages(t.map((_, i) => ({ index: i, rotation: 0, removed: false })));
      })
      .catch((e) => !cancelled && setError(e instanceof PdfError ? e.message : 'This PDF could not be opened.'))
      .finally(() => !cancelled && setBusy(null));
    return () => {
      cancelled = true;
    };
  }, [files, multiple, usesPages]);

  // "Try an example": sample files from /public/samples plus option presets
  useEffect(() => {
    if (!example) return;
    const { samples, ...opts } = example.input as { samples?: string[]; [k: string]: unknown };
    if (opts.split) setSplit((s) => ({ ...s, ...(opts.split as object) }));
    if (opts.img) setImg((s) => ({ ...s, ...(opts.img as object) }));
    if (opts.page) setPage((s) => ({ ...s, ...(opts.page as object) }));
    if (opts.compress) setCompress((s) => ({ ...s, ...(opts.compress as object) }));
    if (opts.numbers) setNumbers((s) => ({ ...s, ...(opts.numbers as object) }));
    if (opts.mark) setMark((s) => ({ ...s, ...(opts.mark as object) }));
    if (!samples?.length) return;
    setFiles([]);
    Promise.all(samples.map(async (url) => new File([await (await fetch(url)).blob()], url.split('/').pop()!, { type: url.endsWith('.pdf') ? 'application/pdf' : url.endsWith('.png') ? 'image/png' : 'image/jpeg' }))).then(addFiles);
  }, [example, addFiles]);

  const totalIn = files.reduce((n, f) => n + f.size, 0);

  const run = async () => {
    reset();
    try {
      const f = files[0];
      if (!f) throw new PdfError(multiple ? 'Add some files first' : 'Choose a PDF first');
      const pdf = (bytes: Uint8Array, name: string, note?: string): OutFile => ({ name, blob: new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), note });
      const base = f.name.replace(/\.[^.]+$/, '');
      setBusy('Working…');
      switch (mode) {
        case 'merge':
          setOutputs([pdf(await mergePdfs(files.map((x) => x.bytes)), 'merged.pdf')]);
          break;
        case 'split': {
          const parts = await splitPdf(f.bytes, split.mode, { every: split.every, ranges: split.ranges });
          setOutputs(parts.map((p) => pdf(p.bytes, `${base}-${p.name}`, `Pages ${p.pages}`)));
          break;
        }
        case 'rotate':
        case 'organize': {
          const kept = pages.filter((p) => !p.removed);
          if (!kept.length) throw new PdfError('Keep at least one page');
          const out = await reorderPdf(f.bytes, kept.map((p) => p.index), Object.fromEntries(kept.map((p) => [p.index, p.rotation])));
          setOutputs([pdf(out, `${base}-${mode === 'rotate' ? 'rotated' : 'organized'}.pdf`)]);
          break;
        }
        case 'remove': {
          const kept = pages.filter((p) => !p.removed);
          if (kept.length === pages.length) throw new PdfError('Click the pages you want to remove first');
          if (!kept.length) throw new PdfError('You cannot remove every page');
          setOutputs([pdf(await reorderPdf(f.bytes, kept.map((p) => p.index)), `${base}-edited.pdf`, `${pages.length - kept.length} page${pages.length - kept.length === 1 ? '' : 's'} removed`)]);
          break;
        }
        case 'to-images': {
          const { pdfToImages } = await import('@/lib/pdfjs');
          const list = img.ranges.trim() ? parsePageRanges(img.ranges, thumbs.length) : undefined;
          const images = await pdfToImages(f.bytes, { format: img.format, dpi: img.dpi, quality: img.quality, pages: list, onProgress: (d, t) => setBusy(`Rendering page ${d} of ${t}…`) });
          setOutputs(images.map((i) => ({ name: `${base}-${i.name}`, blob: i.blob, note: `${i.width}×${i.height}` })));
          break;
        }
        case 'from-images': {
          const prepared = await Promise.all(
            files.map(async (x) => {
              if (x.type !== 'image/webp') return { bytes: x.bytes, type: (x.type === 'image/png' ? 'png' : 'jpg') as 'png' | 'jpg' };
              // PDFs cannot hold WebP, so convert it to JPG first
              const bmp = await createImageBitmap(new Blob([new Uint8Array(x.bytes)]));
              const c = document.createElement('canvas');
              c.width = bmp.width;
              c.height = bmp.height;
              const ctx = c.getContext('2d')!;
              ctx.fillStyle = '#fff';
              ctx.fillRect(0, 0, c.width, c.height);
              ctx.drawImage(bmp, 0, 0);
              const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/jpeg', 0.92));
              return { bytes: new Uint8Array(await blob.arrayBuffer()), type: 'jpg' as const };
            })
          );
          setOutputs([pdf(await imagesToPdf(prepared, page), 'images.pdf')]);
          break;
        }
        case 'compress': {
          const { compressPdf } = await import('@/lib/pdfjs');
          const level = COMPRESS_LEVELS[compress.level];
          const out = await compressPdf(f.bytes, { ...level, grayscale: compress.grayscale, onProgress: (d, t) => setBusy(`Compressing page ${d} of ${t}…`) });
          if (out.length >= f.size) {
            setOutputs([pdf(f.bytes, f.name, 'Already well compressed - compressing made it larger, so here is the original. Try "Strong" or grayscale.')]);
          } else {
            setOutputs([pdf(out, `${base}-compressed.pdf`, `${Math.round((1 - out.length / f.size) * 100)}% smaller`)]);
          }
          break;
        }
        case 'to-text': {
          const { extractText } = await import('@/lib/pdfjs');
          const texts = await extractText(f.bytes);
          const joined = textOpts.separators ? texts.map((t, i) => `--- Page ${i + 1} ---\n${t}`).join('\n\n') : texts.join('\n\n');
          if (!texts.some((t) => t.trim())) throw new PdfError('No text was found. This PDF is probably scanned images - use Image OCR on a screenshot or PDF to JPG first.');
          setText(joined);
          setOutputs([{ name: `${base}.txt`, blob: new Blob([joined], { type: 'text/plain' }) }]);
          break;
        }
        case 'page-numbers':
          setOutputs([pdf(await addPageNumbers(f.bytes, numbers), `${base}-numbered.pdf`)]);
          break;
        case 'watermark':
          setOutputs([pdf(await watermarkPdf(f.bytes, mark), `${base}-watermarked.pdf`)]);
          break;
      }
    } catch (e) {
      setError(e instanceof PdfError ? e.message : `Something went wrong: ${(e as Error).message}`);
    } finally {
      setBusy(null);
    }
  };

  const download = (o: OutFile) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(o.blob);
    a.download = o.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const downloadZip = async () => {
    const entries = Object.fromEntries(await Promise.all(outputs.map(async (o) => [o.name, new Uint8Array(await o.blob.arrayBuffer())] as const)));
    // Images and PDFs are already compressed, so store them as they are
    download({ name: `${files[0]?.name.replace(/\.[^.]+$/, '') ?? 'files'}.zip`, blob: new Blob([new Uint8Array(zipSync(entries, { level: 0 }))], { type: 'application/zip' }) });
  };

  const movePage = (from: number, to: number) => {
    if (to < 0 || to >= pages.length) return;
    setPages((p) => {
      const next = [...p];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
    reset();
  };
  const moveFile = (from: number, to: number) => {
    if (to < 0 || to >= files.length) return;
    setFiles((list) => {
      const next = [...list];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  };
  const rotateAll = (deg: number) => {
    setPages((p) => p.map((x) => ({ ...x, rotation: (x.rotation + deg + 360) % 360 })));
    reset();
  };

  const outTotal = outputs.reduce((n, o) => n + o.blob.size, 0);

  return (
    <div className="space-y-5">
      {/* Files */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => fileRef.current?.click()}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          addFiles(Array.from(e.dataTransfer.files));
        }}
        className={cn('flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-input p-6 text-center hover:border-primary/50', files.length ? 'py-4' : 'min-h-[180px]')}
      >
        <FileUp className="h-8 w-8 text-muted-foreground" aria-hidden />
        <p className="font-medium">{files.length && multiple ? 'Add more files' : files.length ? 'Choose a different file' : COPY[mode].drop}</p>
        <p className="text-xs text-muted-foreground">Up to 100 MB per file · processed in your browser, never uploaded</p>
        <input
          ref={fileRef}
          type="file"
          multiple={multiple}
          accept={mode === 'from-images' ? 'image/jpeg,image/png,image/webp' : 'application/pdf,.pdf'}
          className="hidden"
          onChange={(e) => {
            addFiles(Array.from(e.target.files ?? []));
            e.target.value = '';
          }}
        />
      </div>

      {files.length > 0 && multiple && (
        <ol className="divide-y divide-border rounded-lg border border-input">
          {files.map((f, i) => (
            <li key={f.id} className="flex items-center gap-3 px-3 py-2 text-sm">
              <span className="w-6 text-right text-muted-foreground">{i + 1}.</span>
              <FileText className="h-4 w-4 shrink-0 text-primary" aria-hidden />
              <span className="min-w-0 flex-1 truncate">{f.name}</span>
              <span className="text-xs text-muted-foreground">{kb(f.size)}</span>
              <button type="button" onClick={() => moveFile(i, i - 1)} disabled={i === 0} className="rounded p-1 hover:bg-accent disabled:opacity-30" aria-label={`Move ${f.name} up`}>
                <ArrowUp className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => moveFile(i, i + 1)} disabled={i === files.length - 1} className="rounded p-1 hover:bg-accent disabled:opacity-30" aria-label={`Move ${f.name} down`}>
                <ArrowDown className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => setFiles((l) => l.filter((x) => x.id !== f.id))} className="rounded p-1 text-destructive hover:bg-accent" aria-label={`Remove ${f.name}`}>
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ol>
      )}

      {files.length > 0 && !multiple && (
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{files[0].name}</span> · {kb(files[0].size)}
          {thumbs.length ? ` · ${thumbs.length} page${thumbs.length === 1 ? '' : 's'}` : ''}
        </p>
      )}

      {/* Page grid */}
      {thumbs.length > 0 && (
        <div>
          {usesPages && (
            <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
              {mode !== 'remove' && (
                <>
                  <button type="button" onClick={() => rotateAll(-90)} className="flex items-center gap-1 rounded-lg border border-input px-3 py-1.5 hover:bg-accent">
                    <RotateCcw className="h-4 w-4" /> Rotate all left
                  </button>
                  <button type="button" onClick={() => rotateAll(90)} className="flex items-center gap-1 rounded-lg border border-input px-3 py-1.5 hover:bg-accent">
                    <RotateCw className="h-4 w-4" /> Rotate all right
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  setPages(thumbs.map((_, i) => ({ index: i, rotation: 0, removed: false })));
                  reset();
                }}
                className="flex items-center gap-1 rounded-lg border border-input px-3 py-1.5 hover:bg-accent"
              >
                <Undo2 className="h-4 w-4" /> Reset
              </button>
              <span className="text-muted-foreground">
                {mode === 'remove' ? 'Click pages to mark them for removal.' : mode === 'rotate' ? 'Click a page to rotate it.' : 'Drag pages to reorder, or use the buttons on each page.'}
              </span>
            </div>
          )}
          <ul className={cn('grid gap-3', usesPages ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5' : 'grid-cols-3 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8')}>
            {(usesPages ? pages : thumbs.map((_, i) => ({ index: i, rotation: 0, removed: false }))).map((p, pos) => (
              <li
                key={p.index}
                draggable={mode === 'organize'}
                onDragStart={() => setDragFrom(pos)}
                onDragOver={(e) => mode === 'organize' && e.preventDefault()}
                onDrop={() => {
                  if (dragFrom !== null) movePage(dragFrom, pos);
                  setDragFrom(null);
                }}
                className={cn('group relative rounded-lg border bg-muted/30 p-2 text-center', p.removed ? 'border-destructive/60 opacity-50' : 'border-input', mode === 'organize' && 'cursor-grab')}
              >
                <button
                  type="button"
                  disabled={!usesPages || mode === 'organize'}
                  onClick={() => {
                    if (mode === 'remove') setPages((list) => list.map((x) => (x.index === p.index ? { ...x, removed: !x.removed } : x)));
                    if (mode === 'rotate') setPages((list) => list.map((x) => (x.index === p.index ? { ...x, rotation: (x.rotation + 90) % 360 } : x)));
                    reset();
                  }}
                  className="flex h-36 w-full items-center justify-center disabled:cursor-default"
                  aria-label={mode === 'remove' ? `${p.removed ? 'Keep' : 'Remove'} page ${p.index + 1}` : mode === 'rotate' ? `Rotate page ${p.index + 1}` : `Page ${p.index + 1}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
                  <img src={thumbs[p.index]} alt="" className="max-h-full max-w-full border border-border bg-white shadow-sm transition-transform" style={{ transform: `rotate(${p.rotation}deg)` }} />
                </button>
                {p.removed && <Trash2 className="absolute right-2 top-2 h-5 w-5 rounded bg-destructive p-0.5 text-white" aria-hidden />}
                <div className="mt-1 flex items-center justify-center gap-1 text-xs text-muted-foreground">
                  {mode === 'organize' && (
                    <button type="button" onClick={() => movePage(pos, pos - 1)} className="rounded p-0.5 hover:bg-accent" aria-label={`Move page ${p.index + 1} earlier`}>
                      <ArrowUp className="h-3.5 w-3.5 -rotate-90" />
                    </button>
                  )}
                  <span>{p.index + 1}</span>
                  {mode === 'organize' && (
                    <>
                      <button type="button" onClick={() => movePage(pos, pos + 1)} className="rounded p-0.5 hover:bg-accent" aria-label={`Move page ${p.index + 1} later`}>
                        <ArrowDown className="h-3.5 w-3.5 -rotate-90" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPages((list) => list.map((x) => (x.index === p.index ? { ...x, rotation: (x.rotation + 90) % 360 } : x)))}
                        className="rounded p-0.5 hover:bg-accent"
                        aria-label={`Rotate page ${p.index + 1}`}
                      >
                        <RotateCw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPages((list) => list.map((x) => (x.index === p.index ? { ...x, removed: !x.removed } : x)))}
                        className="rounded p-0.5 text-destructive hover:bg-accent"
                        aria-label={`${p.removed ? 'Keep' : 'Delete'} page ${p.index + 1}`}
                      >
                        {p.removed ? <Undo2 className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5" />}
                      </button>
                    </>
                  )}
                  {p.rotation ? <span>· {p.rotation}°</span> : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Options */}
      {files.length > 0 && (
        <div className="grid grid-cols-1 gap-3 rounded-lg border border-input p-4 sm:grid-cols-2 lg:grid-cols-3">
          {mode === 'split' && (
            <>
              <label className="text-sm">
                Split into
                <select className={inputClass} value={split.mode} onChange={(e) => setSplit((s) => ({ ...s, mode: e.target.value as SplitMode }))}>
                  <option value="each">One PDF per page</option>
                  <option value="every">A PDF every N pages</option>
                  <option value="ranges">One PDF per range</option>
                  <option value="extract">Extract pages into one PDF</option>
                </select>
              </label>
              {split.mode === 'every' && (
                <label className="text-sm">
                  Pages per file
                  <input type="number" min={1} className={inputClass} value={split.every} onChange={(e) => setSplit((s) => ({ ...s, every: Number(e.target.value) }))} />
                </label>
              )}
              {(split.mode === 'ranges' || split.mode === 'extract') && (
                <label className="text-sm sm:col-span-2">
                  {split.mode === 'ranges' ? 'Ranges (comma separated, e.g. 1-3, 4-6, 7-)' : 'Pages to extract (e.g. 1, 3-5, 9-)'}
                  <input className={inputClass} value={split.ranges} onChange={(e) => setSplit((s) => ({ ...s, ranges: e.target.value }))} />
                </label>
              )}
            </>
          )}
          {mode === 'to-images' && (
            <>
              <label className="text-sm">
                Format
                <select className={inputClass} value={img.format} onChange={(e) => setImg((s) => ({ ...s, format: e.target.value as 'jpeg' | 'png' }))}>
                  <option value="jpeg">JPG (smaller files)</option>
                  <option value="png">PNG (sharp text, larger)</option>
                </select>
              </label>
              <label className="text-sm">
                Resolution
                <select className={inputClass} value={img.dpi} onChange={(e) => setImg((s) => ({ ...s, dpi: Number(e.target.value) }))}>
                  <option value={72}>72 dpi (screen)</option>
                  <option value={150}>150 dpi (recommended)</option>
                  <option value={300}>300 dpi (print)</option>
                </select>
              </label>
              <label className="text-sm">
                Pages (blank = all)
                <input className={inputClass} placeholder="e.g. 1, 3-5" value={img.ranges} onChange={(e) => setImg((s) => ({ ...s, ranges: e.target.value }))} />
              </label>
            </>
          )}
          {mode === 'from-images' && (
            <>
              <label className="text-sm">
                Page size
                <select className={inputClass} value={page.pageSize} onChange={(e) => setPage((s) => ({ ...s, pageSize: e.target.value as PageSize }))}>
                  <option value="a4">A4</option>
                  <option value="letter">US Letter</option>
                  <option value="legal">US Legal</option>
                  <option value="a3">A3</option>
                  <option value="a5">A5</option>
                  <option value="fit">Same as each image</option>
                </select>
              </label>
              <label className="text-sm">
                Orientation
                <select className={inputClass} value={page.orientation} disabled={page.pageSize === 'fit'} onChange={(e) => setPage((s) => ({ ...s, orientation: e.target.value as 'auto' }))}>
                  <option value="auto">Automatic (match each image)</option>
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </label>
              <label className="text-sm">
                Margin (points)
                <input type="number" min={0} max={100} className={inputClass} value={page.margin} onChange={(e) => setPage((s) => ({ ...s, margin: Number(e.target.value) }))} />
              </label>
            </>
          )}
          {mode === 'compress' && (
            <>
              <label className="text-sm sm:col-span-2">
                Compression
                <select className={inputClass} value={compress.level} onChange={(e) => setCompress((s) => ({ ...s, level: e.target.value as keyof typeof COMPRESS_LEVELS }))}>
                  {Object.entries(COMPRESS_LEVELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={compress.grayscale} onChange={(e) => setCompress((s) => ({ ...s, grayscale: e.target.checked }))} /> Grayscale (smaller)
              </label>
            </>
          )}
          {mode === 'to-text' && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={textOpts.separators} onChange={(e) => setTextOpts({ separators: e.target.checked })} /> Mark where each page starts
            </label>
          )}
          {mode === 'page-numbers' && (
            <>
              <label className="text-sm">
                Position
                <select className={inputClass} value={numbers.position} onChange={(e) => setNumbers((s) => ({ ...s, position: e.target.value as Position }))}>
                  <option value="bottom-center">Bottom centre</option>
                  <option value="bottom-right">Bottom right</option>
                  <option value="bottom-left">Bottom left</option>
                  <option value="top-center">Top centre</option>
                  <option value="top-right">Top right</option>
                  <option value="top-left">Top left</option>
                </select>
              </label>
              <label className="text-sm">
                Format ({'{n}'} = number, {'{total}'} = total)
                <input className={inputClass} value={numbers.format} onChange={(e) => setNumbers((s) => ({ ...s, format: e.target.value }))} />
              </label>
              <label className="text-sm">
                First number
                <input type="number" min={0} className={inputClass} value={numbers.start} onChange={(e) => setNumbers((s) => ({ ...s, start: Number(e.target.value) }))} />
              </label>
              <label className="text-sm">
                Text size
                <input type="number" min={6} max={36} className={inputClass} value={numbers.size} onChange={(e) => setNumbers((s) => ({ ...s, size: Number(e.target.value) }))} />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={numbers.skipFirst} onChange={(e) => setNumbers((s) => ({ ...s, skipFirst: e.target.checked }))} /> Skip the first page (cover)
              </label>
            </>
          )}
          {mode === 'watermark' && (
            <>
              <label className="text-sm sm:col-span-2">
                Watermark text
                <input className={inputClass} value={mark.text} maxLength={60} onChange={(e) => setMark((s) => ({ ...s, text: e.target.value }))} />
              </label>
              <label className="text-sm">
                Colour
                <input type="color" className="h-10 w-full rounded-lg border border-input bg-background" value={mark.color} onChange={(e) => setMark((s) => ({ ...s, color: e.target.value }))} />
              </label>
              <label className="text-sm">
                Size: {mark.size}
                <input type="range" min={12} max={120} value={mark.size} onChange={(e) => setMark((s) => ({ ...s, size: Number(e.target.value) }))} className="w-full" />
              </label>
              <label className="text-sm">
                Opacity: {Math.round(mark.opacity * 100)}%
                <input type="range" min={0.05} max={1} step={0.05} value={mark.opacity} onChange={(e) => setMark((s) => ({ ...s, opacity: Number(e.target.value) }))} className="w-full" />
              </label>
              <label className="text-sm">
                Angle
                <select className={inputClass} value={mark.angle} onChange={(e) => setMark((s) => ({ ...s, angle: Number(e.target.value) }))}>
                  <option value={45}>Diagonal (45°)</option>
                  <option value={0}>Horizontal</option>
                  <option value={90}>Vertical</option>
                </select>
              </label>
            </>
          )}
          {['merge', 'rotate', 'remove', 'organize'].includes(mode) && <p className="text-sm text-muted-foreground sm:col-span-3">{mode === 'merge' ? 'Files are joined in the order shown - use the arrows to change it.' : 'Your changes are applied when you save.'}</p>}
        </div>
      )}

      <button
        type="button"
        onClick={run}
        disabled={!files.length || Boolean(busy)}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-3 font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-50 sm:w-auto"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {busy ?? COPY[mode].action}
      </button>

      {error && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      {outputs.length > 0 && (
        <section className="space-y-3 rounded-xl border border-input p-4" aria-label="Results">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">
              {outputs.length === 1 ? 'Your file is ready' : `${outputs.length} files are ready`}
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                {kb(outTotal)}
                {['compress', 'merge'].includes(mode) && totalIn ? ` (was ${kb(totalIn)})` : ''}
              </span>
            </p>
            <div className="flex gap-2">
              {outputs.length > 1 && (
                <button type="button" onClick={downloadZip} className="flex items-center gap-1.5 rounded-full bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover">
                  <Download className="h-4 w-4" /> Download all (ZIP)
                </button>
              )}
              {outputs.length === 1 && (
                <button type="button" onClick={() => download(outputs[0])} className="flex items-center gap-1.5 rounded-full bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover">
                  <Download className="h-4 w-4" /> Download {outputs[0].name.split('.').pop()?.toUpperCase()}
                </button>
              )}
            </div>
          </div>
          {outputs.length === 1 && outputs[0].note && <p className="text-sm text-muted-foreground">{outputs[0].note}</p>}
          {outputs.length > 1 && (
            <ul className="max-h-72 divide-y divide-border overflow-auto rounded-lg border border-input text-sm">
              {outputs.map((o) => (
                <li key={o.name} className="flex items-center gap-3 px-3 py-2">
                  <span className="min-w-0 flex-1 truncate">{o.name}</span>
                  {o.note && <span className="text-xs text-muted-foreground">{o.note}</span>}
                  <span className="text-xs text-muted-foreground">{kb(o.blob.size)}</span>
                  <button type="button" onClick={() => download(o)} className="rounded p-1 hover:bg-accent" aria-label={`Download ${o.name}`}>
                    <Download className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {text && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(text);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
                className="flex items-center gap-1.5 rounded-lg border border-input px-3 py-1.5 text-sm hover:bg-accent"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? 'Copied' : 'Copy text'}
              </button>
              <textarea readOnly value={text} className="h-72 w-full rounded-lg border border-input bg-muted/40 p-3 font-mono text-sm" aria-label="Extracted text" />
            </div>
          )}
        </section>
      )}
    </div>
  );
}
