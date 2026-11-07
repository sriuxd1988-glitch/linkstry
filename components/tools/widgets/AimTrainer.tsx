'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Crosshair, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';

const STORAGE_KEY = 'alltools-aim-best';
const COUNTS = [15, 30, 50];
const SIZES = { large: [52, 76], medium: [36, 64], small: [22, 36] } as const;
type Size = keyof typeof SIZES;

interface Target {
  x: number;
  y: number;
  size: number;
  shownAt: number;
}

/** Best average per setting, e.g. { "30-medium": 412 } */
function loadBest(): Record<string, number> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    // Older versions stored a single number for the default setting
    return typeof parsed === 'number' ? { '30-medium': parsed } : parsed;
  } catch {
    return {};
  }
}

export default function AimTrainer() {
  const area = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'idle' | 'playing' | 'done'>('idle');
  const [count, setCount] = useState(30);
  const [size, setSize] = useState<Size>('medium');
  const [target, setTarget] = useState<Target | null>(null);
  const [hits, setHits] = useState<number[]>([]);
  const [misses, setMisses] = useState(0);
  const [best, setBest] = useState<Record<string, number>>({});
  const [newRecord, setNewRecord] = useState(false);
  const key = `${count}-${size}`;

  useEffect(() => setBest(loadBest()), []);

  const spawn = useCallback(() => {
    const rect = area.current!.getBoundingClientRect();
    const [min, max] = SIZES[size];
    const s = min + Math.random() * (max - min);
    setTarget({ x: Math.random() * (rect.width - s), y: Math.random() * (rect.height - s), size: s, shownAt: performance.now() });
  }, [size]);

  const start = () => {
    setHits([]);
    setMisses(0);
    setNewRecord(false);
    setState('playing');
    spawn();
  };

  const hit = (e: React.PointerEvent) => {
    e.stopPropagation();
    if (!target) return;
    const next = [...hits, performance.now() - target.shownAt];
    setHits(next);
    if (next.length < count) return spawn();
    setState('done');
    setTarget(null);
    const avg = Math.round(next.reduce((a, b) => a + b, 0) / next.length);
    if (!best[key] || avg < best[key]) {
      const updated = { ...best, [key]: avg };
      setBest(updated);
      setNewRecord(true);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
    }
  };

  const avg = hits.length ? Math.round(hits.reduce((a, b) => a + b, 0) / hits.length) : 0;
  const fastest = hits.length ? Math.round(Math.min(...hits)) : 0;
  const accuracy = hits.length + misses ? Math.round((hits.length / (hits.length + misses)) * 100) : 100;
  const rating = avg < 400 ? 'Excellent 🏆' : avg < 550 ? 'Good 👍' : avg < 750 ? 'Average' : 'Keep practising';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Targets</span>
          {COUNTS.map((c) => (
            <button key={c} disabled={state === 'playing'} onClick={() => setCount(c)} className={cn('px-2.5 py-1 rounded-full border', count === c ? 'bg-primary text-primary-foreground border-primary' : 'border-input hover:bg-accent')}>
              {c}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Size</span>
          {(Object.keys(SIZES) as Size[]).map((s) => (
            <button key={s} disabled={state === 'playing'} onClick={() => setSize(s)} className={cn('px-2.5 py-1 rounded-full border capitalize', size === s ? 'bg-primary text-primary-foreground border-primary' : 'border-input hover:bg-accent')}>
              {s}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
        {[
          ['Targets', `${hits.length} / ${count}`],
          ['Avg reaction', avg ? `${avg} ms` : '—'],
          ['Fastest', fastest ? `${fastest} ms` : '—'],
          ['Accuracy', `${accuracy}%`],
          ['Best (this setting)', best[key] ? `${best[key]} ms` : '—'],
        ].map(([label, value]) => (
          <div key={label} className="p-3 rounded-lg bg-muted/50 border border-input">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-lg font-semibold tabular-nums">{value}</p>
          </div>
        ))}
      </div>
      <div
        ref={area}
        onPointerDown={() => state === 'playing' && setMisses((m) => m + 1)}
        className="relative h-[420px] rounded-xl border border-input bg-muted/30 overflow-hidden select-none touch-none cursor-crosshair"
      >
        {state === 'playing' && target && (
          <button
            aria-label="Target"
            onPointerDown={hit}
            className="absolute rounded-full bg-primary shadow-lg ring-4 ring-primary/30"
            style={{ left: target.x, top: target.y, width: target.size, height: target.size }}
          />
        )}
        {state !== 'playing' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center p-4">
            {state === 'done' ? (
              <>
                <p className="text-2xl font-bold">{avg} ms average</p>
                <p className="text-muted-foreground">
                  {rating} · fastest {fastest} ms · {accuracy}% accuracy · {misses} missed {misses === 1 ? 'click' : 'clicks'}
                </p>
                {newRecord && <p className="text-primary font-medium">New personal best for this setting!</p>}
              </>
            ) : (
              <>
                <Crosshair className="h-10 w-10 text-primary" />
                <p className="text-muted-foreground max-w-xs">Click {count} targets as fast as you can. Missed clicks lower your accuracy.</p>
              </>
            )}
            <button onClick={start} className="px-6 py-2.5 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover flex items-center gap-2">
              {state === 'done' && <RotateCcw className="h-4 w-4" />}
              {state === 'done' ? 'Play again' : 'Start'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
