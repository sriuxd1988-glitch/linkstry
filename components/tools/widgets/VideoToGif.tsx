'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Film, Loader2, Square } from 'lucide-react';
import { formatTime, gifSize, MAX_GIF_SECONDS, planFrames } from '@/lib/video-gif';
import { cn } from '@/lib/utils';
import type { WidgetProps } from './index';

const MAX_VIDEO_BYTES = 500 * 1024 * 1024;
const WIDTHS = [240, 320, 480, 640, 800];
const FPS = [5, 8, 10, 12, 15, 20];

interface Clip {
  url: string;
  name: string;
  size: number;
  duration: number;
  width: number;
  height: number;
}

interface Output {
  url: string;
  size: number;
  width: number;
  height: number;
  frames: number;
}

const seek = (video: HTMLVideoElement, t: number) =>
  new Promise<void>((resolve, reject) => {
    const done = () => {
      video.removeEventListener('seeked', done);
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      video.removeEventListener('seeked', done);
      reject(new Error('The video stopped responding while reading frames. Try a shorter clip or a different file.'));
    }, 10000);
    video.addEventListener('seeked', done);
    video.currentTime = t;
  });

/** Loads a video's metadata; recordings without a stored length (some WebM files) are measured by seeking to the end */
function readClip(url: string, name: string, size: number): Promise<Clip> {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    v.onerror = () => reject(new Error('Your browser cannot play this video format. MP4 (H.264) and WebM work in every modern browser.'));
    v.onloadedmetadata = async () => {
      if (!Number.isFinite(v.duration)) {
        await new Promise<void>((r) => {
          v.ondurationchange = () => Number.isFinite(v.duration) && r();
          v.currentTime = 1e7;
        });
      }
      if (!v.videoWidth) return reject(new Error('This file has no video picture (it may be audio only)'));
      resolve({ url, name, size, duration: v.duration, width: v.videoWidth, height: v.videoHeight });
    };
    v.src = url;
  });
}

/** A 4-second animated clip recorded from a canvas, so the example works without any file */
async function recordDemo(): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  const ctx = canvas.getContext('2d')!;
  const stream = canvas.captureStream(30);
  const type = ['video/webm;codecs=vp9', 'video/webm', 'video/mp4'].find((t) => MediaRecorder.isTypeSupported(t));
  if (!type) throw new Error('Your browser cannot record the example video');
  const rec = new MediaRecorder(stream, { mimeType: type });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => chunks.push(e.data);
  const stopped = new Promise<void>((r) => (rec.onstop = () => r()));
  rec.start();
  const t0 = performance.now();
  await new Promise<void>((resolve) => {
    const frame = () => {
      const t = (performance.now() - t0) / 1000;
      const g = ctx.createLinearGradient(0, 0, 640, 360);
      g.addColorStop(0, '#1e1b4b');
      g.addColorStop(1, '#4f46e5');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 640, 360);
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(80 + ((t * 160) % 480), 180 + Math.sin(t * 4) * 90, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 40px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('AllTools', 320, 70);
      if (t < 4) requestAnimationFrame(frame);
      else resolve();
    };
    frame();
  });
  rec.stop();
  await stopped;
  return new Blob(chunks, { type: type.split(';')[0] });
}

const field = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:border-transparent focus:ring-2 focus:ring-ring';

export default function VideoToGif({ example }: WidgetProps) {
  const [clip, setClip] = useState<Clip | null>(null);
  const [start, setStart] = useState(0);
  const [length, setLength] = useState(5);
  const [fps, setFps] = useState(10);
  const [width, setWidth] = useState(480);
  const [colors, setColors] = useState(256);
  const [loop, setLoop] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<Output | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLVideoElement>(null);
  const cancelRef = useRef(false);

  const open = useCallback(async (blob: Blob, name: string) => {
    setError(null);
    setOutput(null);
    if (!blob.type.startsWith('video/') && !/\.(mp4|webm|mov|m4v|ogv|mkv)$/i.test(name)) return setError(`"${name}" is not a video file`);
    if (blob.size > MAX_VIDEO_BYTES) return setError(`This video is ${(blob.size / 1048576).toFixed(0)} MB - the limit is 500 MB`);
    try {
      const next = await readClip(URL.createObjectURL(blob), name, blob.size);
      setClip((old) => {
        if (old) URL.revokeObjectURL(old.url);
        return next;
      });
      setStart(0);
      setLength(Math.min(5, Math.floor(next.duration * 10) / 10 || 1));
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    if (!example) return;
    const o = example.input as { fps?: number; width?: number; length?: number };
    (async () => {
      setBusy('Recording the example video…');
      try {
        await open(await recordDemo(), 'example.webm');
        if (o.fps) setFps(o.fps);
        if (o.width) setWidth(o.width);
        if (o.length) setLength(o.length);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(null);
      }
    })();
  }, [example, open]);

  const convert = async () => {
    if (!clip) return;
    setError(null);
    setOutput(null);
    cancelRef.current = false;
    setBusy('Reading frames…');
    setProgress(0);
    try {
      const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
      const plan = planFrames(clip.duration, start, length, fps);
      const size = gifSize(clip.width, clip.height, width);
      const video = document.createElement('video');
      video.muted = true;
      video.preload = 'auto';
      video.src = clip.url;
      await new Promise<void>((r, j) => {
        video.onloadeddata = () => r();
        video.onerror = () => j(new Error('The video could not be read'));
      });
      const canvas = document.createElement('canvas');
      canvas.width = size.width;
      canvas.height = size.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      const gif = GIFEncoder();
      for (const [i, t] of plan.times.entries()) {
        if (cancelRef.current) throw new Error('Stopped');
        await seek(video, t);
        ctx.drawImage(video, 0, 0, size.width, size.height);
        const rgba = ctx.getImageData(0, 0, size.width, size.height).data;
        // Each frame gets its own palette, so colours stay accurate as the scene changes
        const palette = quantize(rgba, colors);
        gif.writeFrame(applyPalette(rgba, palette), size.width, size.height, { palette, delay: plan.delay, ...(i === 0 ? { repeat: loop ? 0 : -1 } : {}) });
        setProgress((i + 1) / plan.times.length);
        // Let the page repaint between frames
        if (i % 3 === 2) await new Promise((r) => setTimeout(r, 0));
      }
      gif.finish();
      video.removeAttribute('src');
      video.load();
      const blob = new Blob([new Uint8Array(gif.bytes())], { type: 'image/gif' });
      setOutput((old) => {
        if (old) URL.revokeObjectURL(old.url);
        return { url: URL.createObjectURL(blob), size: blob.size, frames: plan.times.length, ...size };
      });
    } catch (e) {
      if ((e as Error).message !== 'Stopped') setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const download = () => {
    if (!output || !clip) return;
    const a = document.createElement('a');
    a.href = output.url;
    a.download = `${clip.name.replace(/\.[^.]+$/, '')}.gif`;
    a.click();
  };

  const maxLength = clip ? Math.max(0.1, Math.min(MAX_GIF_SECONDS, +(clip.duration - start).toFixed(1))) : MAX_GIF_SECONDS;
  const estimate = clip ? gifSize(clip.width, clip.height, width) : null;

  return (
    <div className="space-y-6">
      <input ref={fileRef} type="file" accept="video/*,.mkv" className="hidden" onChange={(e) => e.target.files?.[0] && open(e.target.files[0], e.target.files[0].name)} aria-label="Choose a video file" />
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
          const f = e.dataTransfer.files?.[0];
          if (f) open(f, f.name);
        }}
        className={cn('cursor-pointer rounded-lg border-2 border-dashed border-input p-6 text-center hover:border-primary/50', dragging && 'border-primary bg-primary/5')}
      >
        <Film className="mx-auto h-8 w-8 text-muted-foreground" />
        <p className="mt-2 text-sm font-medium">{clip ? 'Choose a different video' : 'Choose a video'}</p>
        <p className="text-xs text-muted-foreground">MP4, WebM or MOV · up to 500 MB · processed in your browser, never uploaded</p>
      </div>

      {error && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      {clip && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="space-y-4">
            <video ref={previewRef} src={clip.url} controls muted playsInline className="max-h-72 w-full rounded-lg bg-black" />
            <p className="text-xs text-muted-foreground">
              {clip.name} · {clip.width}×{clip.height} · {formatTime(clip.duration)} · {(clip.size / 1048576).toFixed(1)} MB
            </p>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <label className="space-y-1">
                <span className="font-medium">Start (seconds)</span>
                <input type="number" min={0} max={clip.duration} step={0.1} value={start} onChange={(e) => setStart(Math.max(0, Math.min(clip.duration, Number(e.target.value))))} className={field} />
              </label>
              <label className="space-y-1">
                <span className="font-medium">Length (max {maxLength}s)</span>
                <input type="number" min={0.1} max={maxLength} step={0.1} value={length} onChange={(e) => setLength(Math.max(0.1, Math.min(maxLength, Number(e.target.value))))} className={field} />
              </label>
              <button
                type="button"
                onClick={() => previewRef.current && setStart(+previewRef.current.currentTime.toFixed(1))}
                className="col-span-2 rounded-md border border-input px-3 py-1.5 text-sm hover:bg-accent"
              >
                Start from the paused video position
              </button>
              <label className="space-y-1">
                <span className="font-medium">Frames per second</span>
                <select value={fps} onChange={(e) => setFps(Number(e.target.value))} className={field}>
                  {FPS.map((f) => (
                    <option key={f} value={f}>
                      {f} fps
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium">Width</span>
                <select value={width} onChange={(e) => setWidth(Number(e.target.value))} className={field}>
                  {WIDTHS.filter((w) => w <= Math.max(clip.width, 240)).map((w) => (
                    <option key={w} value={w}>
                      {w} px
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium">Colours</span>
                <select value={colors} onChange={(e) => setColors(Number(e.target.value))} className={field}>
                  <option value={256}>256 (best)</option>
                  <option value={128}>128</option>
                  <option value={64}>64 (smaller)</option>
                  <option value={32}>32 (smallest)</option>
                </select>
              </label>
              <label className="flex items-center gap-2 self-end pb-2">
                <input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} /> Loop forever
              </label>
            </div>
            <p className="text-xs text-muted-foreground">
              {Math.round(Math.min(length, maxLength) * fps)} frames at {estimate?.width}×{estimate?.height}. More frames and a larger width make bigger files.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={convert}
                disabled={Boolean(busy)}
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-primary px-4 py-3 font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {busy ? `${busy} ${Math.round(progress * 100)}%` : 'Convert to GIF'}
              </button>
              {busy && progress > 0 && (
                <button type="button" onClick={() => (cancelRef.current = true)} className="flex items-center gap-1 rounded-lg border border-input px-3 hover:bg-accent">
                  <Square className="h-4 w-4" /> Stop
                </button>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <span className="block text-sm font-medium text-muted-foreground">GIF</span>
            {output ? (
              <section className="space-y-3" aria-label="GIF result">
                {/* eslint-disable-next-line @next/next/no-img-element -- blob URL output */}
                <img src={output.url} alt="Your GIF" className="mx-auto max-h-80 max-w-full rounded-lg border border-input" />
                <p className="text-sm text-muted-foreground">
                  {output.width}×{output.height} · {output.frames} frames · {(output.size / 1048576).toFixed(2)} MB
                </p>
                <button type="button" onClick={download} className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 font-medium text-primary-foreground hover:bg-primary-hover">
                  <Download className="h-4 w-4" /> Download GIF
                </button>
                {output.size > 8 * 1048576 && <p className="text-sm text-amber-700 dark:text-amber-300">Over 8 MB - some chat apps refuse GIFs this big. Lower the width, frames per second or colours.</p>}
              </section>
            ) : (
              <div className="flex min-h-[260px] items-center justify-center rounded-lg border border-dashed border-input p-6 text-center text-muted-foreground">
                <p>{busy ? 'Working…' : 'Pick the part of the video you want, then click Convert to GIF.'}</p>
              </div>
            )}
          </div>
        </div>
      )}
      {!clip && busy && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> {busy}
        </p>
      )}
    </div>
  );
}
