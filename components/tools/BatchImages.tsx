'use client';

import { useEffect, useState } from 'react';
import { zipSync } from 'fflate';
import { Download, Loader2, Play, Plus, X } from 'lucide-react';
import { ToolDefinition, ToolInput } from '@/types/tool';
import { loadClientProcessor } from '@/lib/processors/client-registry';
import { MAX_BATCH, readImageFile } from './ToolEngine';

/**
 * Batch mode for image tools: the same options applied to up to MAX_BATCH (20) images,
 * downloaded one by one or together as a ZIP. Each image is processed in turn so memory stays low.
 */

interface BatchResult {
  name: string;
  status: 'waiting' | 'working' | 'done' | 'error';
  inSize: number;
  outName?: string;
  blob?: Blob;
  preview?: string;
  error?: string;
}

const formatKb = (bytes: number) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(2)} MB` : `${(bytes / 1024).toFixed(1)} KB`);

/** photo.png + "compressed" + "jpg" -> photo-compressed.jpg, numbered if the name is already taken */
function outputName(file: string, suffix: string, ext: string, taken: Set<string>) {
  const base = file.replace(/\.[^.]+$/, '');
  let name = `${base}-${suffix}.${ext}`;
  for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${base}-${suffix}-${n}.${ext}`;
  taken.add(name.toLowerCase());
  return name;
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function BatchImages({
  tool,
  files,
  input,
  options,
  onAdd,
  onRemove,
  onClear,
}: {
  tool: ToolDefinition;
  files: File[];
  input: ToolInput;
  options: React.ReactNode;
  onAdd: () => void;
  onRemove: (index: number) => void;
  onClear: () => void;
}) {
  const [results, setResults] = useState<BatchResult[]>([]);
  const [busy, setBusy] = useState(false);

  // A new set of files or changed options makes old results stale
  useEffect(() => setResults([]), [files, input]);

  const run = async () => {
    setBusy(true);
    const list: BatchResult[] = files.map((f) => ({ name: f.name, status: 'waiting', inSize: f.size }));
    setResults([...list]);
    const update = (i: number, patch: Partial<BatchResult>) => {
      list[i] = { ...list[i], ...patch };
      setResults([...list]);
    };
    const taken = new Set<string>();
    try {
      const processor = await loadClientProcessor(tool.slug, tool.processorConfig?.module);
      if (!processor) throw new Error('This tool cannot run in batch mode');
      for (const [i, file] of files.entries()) {
        update(i, { status: 'working' });
        try {
          const info = await readImageFile(file);
          const res = await processor.execute({ ...input, ...info });
          if (!res.success || !res.data?.dataUrl) throw new Error(res.error ?? 'No image was produced');
          const blob = await (await fetch(res.data.dataUrl)).blob();
          const ext = (res.data.extension as string | undefined) ?? (String(res.data.format ?? blob.type).split('/')[1] || 'png');
          const outName = outputName(file.name, tool.processorConfig?.downloadSuffix ?? 'edited', ext === 'jpeg' ? 'jpg' : ext, taken);
          update(i, { status: 'done', blob, outName, preview: res.data.dataUrl });
        } catch (e) {
          update(i, { status: 'error', error: (e as Error).message });
        }
      }
    } catch (e) {
      list.forEach((_, i) => list[i].status !== 'done' && update(i, { status: 'error', error: (e as Error).message }));
    } finally {
      setBusy(false);
    }
  };

  const done = results.filter((r) => r.status === 'done' && r.blob);
  const inTotal = done.reduce((s, r) => s + r.inSize, 0);
  const outTotal = done.reduce((s, r) => s + (r.blob?.size ?? 0), 0);

  const downloadZip = async () => {
    const entries: Record<string, Uint8Array> = {};
    for (const r of done) entries[r.outName!] = new Uint8Array(await r.blob!.arrayBuffer());
    // Images are already compressed, so store them without re-compressing
    save(new Blob([new Uint8Array(zipSync(entries, { level: 0 }))], { type: 'application/zip' }), `${tool.slug}-${done.length}-images.zip`);
  };

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="space-y-4">
        <div className="rounded-lg border border-input">
          <div className="flex items-center justify-between gap-2 border-b border-input px-3 py-2 text-sm">
            <span className="font-medium">
              {files.length} image{files.length === 1 ? '' : 's'} <span className="font-normal text-muted-foreground">· up to {MAX_BATCH}</span>
            </span>
            <span className="flex gap-2">
              <button type="button" onClick={onAdd} disabled={busy || files.length >= MAX_BATCH} className="flex items-center gap-1 rounded border border-input px-2 py-1 text-xs hover:bg-accent disabled:opacity-50">
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
              <button type="button" onClick={onClear} disabled={busy} className="rounded border border-input px-2 py-1 text-xs hover:bg-accent disabled:opacity-50">
                Clear all
              </button>
            </span>
          </div>
          <ul className="max-h-72 divide-y divide-border overflow-auto text-sm">
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex items-center gap-3 px-3 py-2">
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                <span className="text-xs text-muted-foreground">{formatKb(f.size)}</span>
                <button type="button" onClick={() => onRemove(i)} disabled={busy} className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-destructive" aria-label={`Remove ${f.name}`}>
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>

        {options}

        <button
          type="button"
          onClick={run}
          disabled={busy || !files.length}
          className="w-full py-3 px-4 bg-primary text-primary-foreground rounded-full font-medium hover:bg-primary-hover transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          {busy ? `Processing ${results.filter((r) => r.status === 'done' || r.status === 'error').length + 1} of ${files.length}…` : `${tool.processorConfig?.runLabel || 'Process'} ${files.length} images`}
        </button>
      </div>

      <div className="space-y-4">
        <label className="block text-sm font-medium text-muted-foreground">Output</label>
        {results.length ? (
          <section className="space-y-3" aria-label="Batch results">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm">
                <span className="font-semibold">
                  {done.length} of {files.length} ready
                </span>
                {done.length > 0 && (
                  <span className="ml-2 text-muted-foreground">
                    {formatKb(inTotal)} → {formatKb(outTotal)}
                    {/* Sizes are not comparable for some conversions (a vector drawing vs. a bitmap) */}
                    {inTotal > 0 && tool.processorConfig?.compareSizes !== false && ` (${outTotal <= inTotal ? `${Math.round((1 - outTotal / inTotal) * 100)}% smaller` : `${Math.round((outTotal / inTotal - 1) * 100)}% larger`})`}
                  </span>
                )}
              </p>
              {done.length > 0 && !busy && (
                <button type="button" onClick={downloadZip} className="flex items-center gap-1.5 rounded-full bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover">
                  <Download className="h-4 w-4" /> Download all (ZIP)
                </button>
              )}
            </div>
            <ul className="divide-y divide-border rounded-lg border border-input text-sm">
              {results.map((r, i) => (
                <li key={`${r.name}-${i}`} className="flex items-center gap-3 px-3 py-2">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded bg-muted">
                    {r.preview ? (
                      // eslint-disable-next-line @next/next/no-img-element -- blob URL output, not optimizable
                      <img src={r.preview} alt="" className="h-full w-full object-cover" />
                    ) : r.status === 'working' ? (
                      <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    ) : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{r.outName ?? r.name}</span>
                    <span className={r.status === 'error' ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'}>
                      {r.status === 'done' && r.blob ? `${formatKb(r.inSize)} → ${formatKb(r.blob.size)}` : r.status === 'error' ? r.error : r.status === 'working' ? 'Processing…' : 'Waiting'}
                    </span>
                  </span>
                  {r.blob && (
                    <button type="button" onClick={() => save(r.blob!, r.outName!)} className="rounded p-1 hover:bg-accent" aria-label={`Download ${r.outName}`}>
                      <Download className="h-4 w-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <div className="flex min-h-[300px] items-center justify-center rounded-lg border border-dashed border-input p-6 text-center text-muted-foreground">
            <p>The same settings are applied to every image. Results appear here, ready to download one by one or as a ZIP.</p>
          </div>
        )}
      </div>
    </div>
  );
}
