'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Gauge, Loader2, RotateCcw, Timer } from 'lucide-react';
import { formatMbps, jitter, mbps, median, nextChunk, pingVerdict, speedVerdict } from '@/lib/speedtest';
import { cn } from '@/lib/utils';
import type { WidgetProps } from './index';

const HISTORY_KEY = 'alltools:speed-history';
const DOWNLOAD_MS = 8000;
const UPLOAD_MS = 7000;
const STREAMS = 4;
const MAX_DOWN = 25 * 1024 * 1024;
const MAX_UP = 16 * 1024 * 1024;

type Phase = 'idle' | 'ping' | 'download' | 'upload' | 'done';

interface Result {
  at: string;
  down: number;
  up: number;
  ping: number;
  jitter: number;
}

class Stopped extends Error {}

/** Random bytes for uploads (generated once; random data cannot be compressed on the way) */
let uploadData: Uint8Array | null = null;
function randomData(size: number) {
  if (!uploadData) {
    uploadData = new Uint8Array(MAX_UP);
    for (let i = 0; i < MAX_UP; i += 65536) crypto.getRandomValues(uploadData.subarray(i, i + 65536));
  }
  return uploadData.subarray(0, size);
}

export default function SpeedTest(_props: WidgetProps) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [live, setLive] = useState(0);
  const [result, setResult] = useState<Partial<Result>>({});
  const [history, setHistory] = useState<Result[]>([]);
  const [error, setError] = useState<string | null>(null);
  const stop = useRef(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]');
      if (Array.isArray(saved)) setHistory(saved.slice(0, 10));
    } catch {
      // nothing saved, or storage blocked
    }
    return () => {
      stop.current = true;
    };
  }, []);

  const check = (res: Response) => {
    if (res.status === 429) throw new Error('Too many speed tests from your connection - please wait a minute and try again.');
    if (!res.ok) throw new Error(`The test server answered ${res.status}. Please try again.`);
    return res;
  };

  const measurePing = async () => {
    const times: number[] = [];
    for (let i = 0; i < 12; i++) {
      if (stop.current) throw new Stopped();
      const t0 = performance.now();
      check(await fetch(`/api/speedtest/ping?r=${Math.random()}`, { cache: 'no-store' }));
      const t = performance.now() - t0;
      // The first request also opens the connection, so it is not counted
      if (i > 0) {
        times.push(t);
        setLive(t);
      }
    }
    return { ping: median(times), jitter: jitter(times) };
  };

  const measureDownload = async () => {
    const start = performance.now();
    let bytes = 0;
    let counted = 0;
    let countFrom = 0;
    const stream = async () => {
      let size = 512 * 1024;
      while (performance.now() - start < DOWNLOAD_MS) {
        if (stop.current) throw new Stopped();
        const t0 = performance.now();
        const res = check(await fetch(`/api/speedtest/download?bytes=${size}&r=${Math.random()}`, { cache: 'no-store' }));
        const reader = res.body!.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          bytes += value.byteLength;
          // Ignore the first second while the connection speeds up (TCP slow start)
          if (performance.now() - start > 1000) {
            if (!countFrom) countFrom = performance.now();
            counted += value.byteLength;
            setLive(mbps(counted, performance.now() - countFrom));
          }
        }
        size = nextChunk(size, performance.now() - t0, MAX_DOWN);
      }
    };
    await Promise.all(Array.from({ length: STREAMS }, stream));
    const elapsed = performance.now() - (countFrom || start);
    return mbps(countFrom ? counted : bytes, elapsed);
  };

  const measureUpload = async () => {
    const start = performance.now();
    let counted = 0;
    let countFrom = 0;
    const stream = async () => {
      let size = 256 * 1024;
      while (performance.now() - start < UPLOAD_MS) {
        if (stop.current) throw new Stopped();
        const t0 = performance.now();
        check(await fetch(`/api/speedtest/upload?r=${Math.random()}`, { method: 'POST', body: new Blob([randomData(size) as BlobPart]), cache: 'no-store' }));
        const took = performance.now() - t0;
        if (performance.now() - start > 1000) {
          if (!countFrom) countFrom = t0;
          counted += size;
          setLive(mbps(counted, performance.now() - countFrom));
        }
        size = nextChunk(size, took, MAX_UP);
      }
    };
    await Promise.all(Array.from({ length: 3 }, stream));
    return mbps(counted, performance.now() - (countFrom || start));
  };

  const run = async () => {
    stop.current = false;
    setError(null);
    setResult({});
    try {
      setPhase('ping');
      const p = await measurePing();
      setResult((r) => ({ ...r, ...p }));
      setPhase('download');
      setLive(0);
      const down = await measureDownload();
      setResult((r) => ({ ...r, down }));
      setPhase('upload');
      setLive(0);
      const up = await measureUpload();
      const final: Result = { at: new Date().toISOString(), down, up, ...p };
      setResult(final);
      setPhase('done');
      const next = [final, ...history].slice(0, 10);
      setHistory(next);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {
        // storage blocked: history is just not kept
      }
    } catch (e) {
      setPhase('idle');
      if (!(e instanceof Stopped)) setError(e instanceof TypeError ? 'The connection dropped during the test. Check your internet and try again.' : (e as Error).message);
    }
  };

  const busy = phase === 'ping' || phase === 'download' || phase === 'upload';
  const tiles: { label: string; icon: React.ElementType; value?: number; unit: string; active: boolean; fmt: (v: number) => string }[] = [
    { label: 'Download', icon: ArrowDown, value: result.down, unit: 'Mbps', active: phase === 'download', fmt: formatMbps },
    { label: 'Upload', icon: ArrowUp, value: result.up, unit: 'Mbps', active: phase === 'upload', fmt: formatMbps },
    { label: 'Ping', icon: Timer, value: result.ping, unit: 'ms', active: phase === 'ping', fmt: (v) => v.toFixed(0) },
    { label: 'Jitter', icon: Gauge, value: result.jitter, unit: 'ms', active: false, fmt: (v) => v.toFixed(1) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-input bg-muted/30 p-8 text-center">
        <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground" aria-live="polite">
          {phase === 'idle' ? 'Ready' : phase === 'ping' ? 'Measuring ping…' : phase === 'download' ? 'Testing download…' : phase === 'upload' ? 'Testing upload…' : 'Test complete'}
        </p>
        <p className="text-6xl font-bold tabular-nums sm:text-7xl">
          {busy ? (phase === 'ping' ? live.toFixed(0) : formatMbps(live)) : phase === 'done' && result.down !== undefined ? formatMbps(result.down) : '—'}
          <span className="ml-2 text-xl font-medium text-muted-foreground">{phase === 'ping' ? 'ms' : 'Mbps'}</span>
        </p>
        {busy ? (
          <button type="button" onClick={() => (stop.current = true)} className="flex items-center gap-2 rounded-full border border-input px-6 py-2.5 hover:bg-accent">
            <Loader2 className="h-4 w-4 animate-spin" /> Stop
          </button>
        ) : (
          <button type="button" onClick={run} className="flex items-center gap-2 rounded-full bg-primary px-10 py-3 text-lg font-semibold text-primary-foreground hover:bg-primary-hover">
            {phase === 'done' ? <RotateCcw className="h-5 w-5" /> : <Gauge className="h-5 w-5" />} {phase === 'done' ? 'Test again' : 'Start test'}
          </button>
        )}
        <p className="text-xs text-muted-foreground">Takes about 20 seconds and uses roughly 50-500 MB of data on fast connections.</p>
      </div>

      {error && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map(({ label, icon: Icon, value, unit, active, fmt }) => (
          <div key={label} className={cn('rounded-xl border p-4', active ? 'border-primary bg-primary/5' : 'border-input')}>
            <dt className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Icon className="h-4 w-4" /> {label}
            </dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">
              {value !== undefined ? fmt(value) : active ? '…' : '—'} <span className="text-sm font-normal text-muted-foreground">{unit}</span>
            </dd>
          </div>
        ))}
      </dl>

      {phase === 'done' && result.down !== undefined && result.ping !== undefined && (
        <div className="space-y-1 rounded-xl border border-input p-4 text-sm" role="status">
          <p>
            <span className="font-medium">Download:</span> {speedVerdict(result.down)}
          </p>
          <p>
            <span className="font-medium">Ping:</span> {pingVerdict(result.ping)}.
          </p>
          <p className="text-muted-foreground">Measured between your device and our server. Results vary with Wi-Fi signal, other devices using the connection and the distance to the server.</p>
        </div>
      )}

      {history.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-medium text-muted-foreground">Your recent results (saved in this browser)</h3>
          <div className="overflow-x-auto rounded-lg border border-input">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  {['When', 'Download', 'Upload', 'Ping'].map((h) => (
                    <th key={h} className="px-3 py-2 text-left font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.at} className="border-t border-input tabular-nums">
                    <td className="px-3 py-2">{new Date(h.at).toLocaleString()}</td>
                    <td className="px-3 py-2">{formatMbps(h.down)} Mbps</td>
                    <td className="px-3 py-2">{formatMbps(h.up)} Mbps</td>
                    <td className="px-3 py-2">{h.ping.toFixed(0)} ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
