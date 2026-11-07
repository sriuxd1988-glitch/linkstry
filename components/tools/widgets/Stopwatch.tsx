'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ClipboardCopy, Flag, Pause, Play, RotateCcw } from 'lucide-react';

export function formatElapsed(ms: number): string {
  const totalCs = Math.floor(ms / 10);
  const cs = totalCs % 100;
  const s = Math.floor(totalCs / 100) % 60;
  const m = Math.floor(totalCs / 6000) % 60;
  const h = Math.floor(totalCs / 360000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${h ? `${h}:` : ''}${pad(m)}:${pad(s)}.${pad(cs)}`;
}

export default function Stopwatch() {
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [laps, setLaps] = useState<number[]>([]);
  // Time accumulated before the current run, and when the current run started
  const base = useRef(0);
  const startedAt = useRef(0);

  useEffect(() => {
    if (!running) return;
    let frame = 0;
    const tick = () => {
      setElapsed(base.current + performance.now() - startedAt.current);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running]);

  const toggle = () => {
    if (running) {
      base.current += performance.now() - startedAt.current;
      setElapsed(base.current);
    } else {
      startedAt.current = performance.now();
    }
    setRunning(!running);
  };

  const reset = () => {
    setRunning(false);
    base.current = 0;
    setElapsed(0);
    setLaps([]);
  };

  const lap = () => setLaps((l) => [...l, base.current + performance.now() - startedAt.current]);

  // Keyboard: Space start/pause, L lap, R reset (ignored while typing in a field)
  const keys = useRef({ toggle, lap, reset, running });
  keys.current = { toggle, lap, reset, running };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as Element | null)?.closest?.('input, textarea, select, button') || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = keys.current;
      if (e.code === 'Space') {
        e.preventDefault();
        k.toggle();
      } else if (e.key.toLowerCase() === 'l' && k.running) k.lap();
      else if (e.key.toLowerCase() === 'r') k.reset();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const [copied, setCopied] = useState(false);
  const copyLaps = () => {
    // Tab-separated, so it pastes straight into a spreadsheet
    const lines = ['Lap\tLap time\tTotal', ...laps.map((t, i) => `${i + 1}\t${formatElapsed(t - (laps[i - 1] ?? 0))}\t${formatElapsed(t)}`)];
    navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const lapTimes = laps.map((t, i) => t - (laps[i - 1] ?? 0));
  const average = lapTimes.length ? lapTimes.reduce((a, b) => a + b, 0) / lapTimes.length : 0;
  const fastest = lapTimes.length > 1 ? Math.min(...lapTimes) : -1;
  const slowest = lapTimes.length > 1 ? Math.max(...lapTimes) : -1;

  return (
    <div className="max-w-md mx-auto text-center space-y-6">
      <output aria-live="off" className="block font-mono text-6xl font-semibold tabular-nums tracking-tight">
        {formatElapsed(elapsed)}
      </output>
      <div className="flex justify-center gap-3">
        <button onClick={reset} disabled={!elapsed} className="h-14 w-14 rounded-full border border-input hover:bg-accent disabled:opacity-40 flex items-center justify-center" aria-label="Reset">
          <RotateCcw className="h-5 w-5" />
        </button>
        <button onClick={toggle} className="h-14 px-8 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover flex items-center gap-2 font-medium">
          {running ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
          {running ? 'Pause' : elapsed ? 'Resume' : 'Start'}
        </button>
        <button onClick={lap} disabled={!running} className="h-14 w-14 rounded-full border border-input hover:bg-accent disabled:opacity-40 flex items-center justify-center" aria-label="Lap">
          <Flag className="h-5 w-5" />
        </button>
      </div>
      <p className="text-xs text-muted-foreground">Keyboard: Space start / pause · L lap · R reset</p>
      {laps.length > 0 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            {laps.length} laps · average {formatElapsed(average)}
          </span>
          <button onClick={copyLaps} className="px-2.5 py-1 rounded-lg border border-input hover:bg-accent flex items-center gap-1.5">
            {copied ? <Check className="h-4 w-4" /> : <ClipboardCopy className="h-4 w-4" />} {copied ? 'Copied' : 'Copy laps'}
          </button>
        </div>
      )}
      {laps.length > 0 && (
        <ol className="border border-input rounded-lg divide-y divide-input text-sm font-mono">
          {lapTimes
            .map((t, i) => ({ t, i, total: laps[i] }))
            .reverse()
            .map(({ t, i, total }) => (
              <li key={i} className="flex justify-between px-4 py-2">
                <span className="text-muted-foreground">Lap {i + 1}</span>
                <span className={t === fastest ? 'text-green-600' : t === slowest ? 'text-red-600' : ''}>{formatElapsed(t)}</span>
                <span className="text-muted-foreground">{formatElapsed(total)}</span>
              </li>
            ))}
        </ol>
      )}
    </div>
  );
}
