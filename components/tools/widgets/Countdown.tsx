'use client';

import { useEffect, useRef, useState } from 'react';
import { Bell, Pause, Play, Plus, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';

function format(ms: number) {
  const total = Math.ceil(ms / 1000);
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d ? `${d}d ` : ''}${pad(h)}:${pad(m)}:${pad(s)}`;
}

function beep() {
  try {
    const ctx = new AudioContext();
    [0, 0.35, 0.7].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.2, ctx.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.3);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + offset);
      osc.stop(ctx.currentTime + offset + 0.3);
    });
  } catch {
    // audio not available
  }
}

const PRESETS = [1, 5, 10, 15, 25, 60];

export default function Countdown() {
  const [mode, setMode] = useState<'duration' | 'date'>('duration');
  const [hours, setHours] = useState(0);
  const [minutes, setMinutes] = useState(5);
  const [seconds, setSeconds] = useState(0);
  const [target, setTarget] = useState('');
  const [remaining, setRemaining] = useState<number | null>(null);
  const [total, setTotal] = useState(0);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);
  const [label, setLabel] = useState('');
  const [notify, setNotify] = useState(false);
  const endsAt = useRef(0);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const left = endsAt.current - Date.now();
      if (left <= 0) {
        setRemaining(0);
        setRunning(false);
        setDone(true);
        beep();
        // A system notification still reaches you if this tab is in the background
        if (notify && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          new Notification(label || "Time's up!", { body: label ? "Time's up!" : 'Your countdown has finished.' });
        }
      } else {
        setRemaining(left);
      }
    }, 100);
    return () => clearInterval(id);
  }, [running, notify, label]);

  // Show the countdown in the tab title while it runs
  useEffect(() => {
    if (remaining === null) return;
    const original = document.title;
    document.title = done ? `⏰ ${label || "Time's up!"}` : `${format(remaining)}${label ? ` ${label}` : ''} - Countdown`;
    return () => {
      document.title = original;
    };
  }, [remaining, done, label]);

  const start = () => {
    setDone(false);
    if (notify && typeof Notification !== 'undefined' && Notification.permission === 'default') Notification.requestPermission();
    if (remaining && remaining > 0) {
      // resume
      endsAt.current = Date.now() + remaining;
    } else {
      const ms =
        mode === 'duration'
          ? ((hours || 0) * 3600 + (minutes || 0) * 60 + (seconds || 0)) * 1000
          : new Date(target).getTime() - Date.now();
      if (!(ms > 0)) return;
      endsAt.current = Date.now() + ms;
      setTotal(ms);
      setRemaining(ms);
    }
    setRunning(true);
  };

  const reset = () => {
    setRunning(false);
    setRemaining(null);
    setDone(false);
  };

  const addMinute = () => {
    endsAt.current += 60_000;
    setTotal((t) => t + 60_000);
    setRemaining((r) => (r ?? 0) + 60_000);
  };

  // Space starts or pauses (ignored while typing in a field)
  const keys = useRef({ start, running });
  keys.current = { start, running };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || (e.target as Element | null)?.closest?.('input, textarea, select, button')) return;
      e.preventDefault();
      if (keys.current.running) {
        setRunning(false);
        setRemaining(endsAt.current - Date.now());
      } else keys.current.start();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const progress = remaining !== null && total ? 1 - remaining / total : 0;
  const numberField = (label: string, value: number, set: (n: number) => void, max: number) => (
    <label className="flex-1">
      <span className="block text-xs text-muted-foreground mb-1">{label}</span>
      <input
        type="number"
        min={0}
        max={max}
        value={value}
        onChange={(e) => set(Math.max(0, Math.min(max, e.target.valueAsNumber || 0)))}
        className="w-full px-3 py-2 border border-input bg-background rounded-lg text-center text-lg font-mono"
      />
    </label>
  );

  return (
    <div className="max-w-md mx-auto space-y-6">
      {remaining === null ? (
        <div className="space-y-4">
          <div role="tablist" className="flex rounded-lg border border-input p-1">
            {(['duration', 'date'] as const).map((m) => (
              <button
                key={m}
                role="tab"
                aria-selected={mode === m}
                onClick={() => setMode(m)}
                className={cn('flex-1 py-1.5 rounded-md text-sm', mode === m ? 'bg-primary text-primary-foreground' : 'hover:bg-accent')}
              >
                {m === 'duration' ? 'Timer' : 'Count down to a date'}
              </button>
            ))}
          </div>
          {mode === 'duration' ? (
            <>
              <div className="flex gap-3">
                {numberField('Hours', hours, setHours, 99)}
                {numberField('Minutes', minutes, setMinutes, 59)}
                {numberField('Seconds', seconds, setSeconds, 59)}
              </div>
              <div className="flex flex-wrap gap-2">
                {PRESETS.map((p) => (
                  <button
                    key={p}
                    onClick={() => {
                      setHours(Math.floor(p / 60));
                      setMinutes(p % 60);
                      setSeconds(0);
                    }}
                    className="px-3 py-1 rounded-full border border-input text-sm hover:bg-accent"
                  >
                    {p < 60 ? `${p} min` : '1 hour'}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <label className="block">
              <span className="block text-xs text-muted-foreground mb-1">Date and time</span>
              <input type="datetime-local" value={target} onChange={(e) => setTarget(e.target.value)} className="w-full px-3 py-2 border border-input bg-background rounded-lg" />
            </label>
          )}
          <label className="block">
            <span className="block text-xs text-muted-foreground mb-1">Label (optional)</span>
            <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={60} placeholder="e.g. Tea is ready" className="w-full px-3 py-2 border border-input bg-background rounded-lg" />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
            <Bell className="h-4 w-4" /> Show a desktop notification when time is up
          </label>
        </div>
      ) : (
        <div className="text-center space-y-4">
          {label && <p className="text-lg font-medium">{label}</p>}
          <output aria-live="polite" className={cn('block font-mono text-6xl font-semibold tabular-nums', done && 'text-primary animate-pulse')}>
            {done ? "Time's up!" : format(remaining)}
          </output>
          <div className="h-2 rounded-full bg-muted overflow-hidden">
            <div className="h-full bg-primary transition-[width] duration-100" style={{ width: `${progress * 100}%` }} />
          </div>
        </div>
      )}
      <p className="text-center text-xs text-muted-foreground">Space starts or pauses · the time left also shows in the browser tab</p>
      <div className="flex justify-center gap-3">
        {remaining !== null && (
          <button onClick={reset} className="h-12 px-5 rounded-full border border-input hover:bg-accent flex items-center gap-2">
            <RotateCcw className="h-4 w-4" /> Reset
          </button>
        )}
        {running && (
          <button onClick={addMinute} className="h-12 px-5 rounded-full border border-input hover:bg-accent flex items-center gap-2">
            <Plus className="h-4 w-4" /> 1 min
          </button>
        )}
        {!done && (
          <button
            onClick={running ? () => {
              setRunning(false);
              setRemaining(endsAt.current - Date.now());
            } : start}
            className="h-12 px-8 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover flex items-center gap-2 font-medium"
          >
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {running ? 'Pause' : remaining ? 'Resume' : 'Start'}
          </button>
        )}
      </div>
    </div>
  );
}
