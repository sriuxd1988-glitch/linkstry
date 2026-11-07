'use client';

import { useEffect, useMemo, useState } from 'react';
import { Clock, Plus, X } from 'lucide-react';

const DEFAULT_ZONES = ['America/New_York', 'Europe/London', 'Asia/Kolkata', 'Asia/Tokyo', 'Australia/Sydney'];
const STORAGE_KEY = 'alltools-world-clock';

const cityName = (zone: string) => zone.split('/').pop()!.replace(/_/g, ' ');

function offsetLabel(zone: string, date: Date) {
  const part = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'shortOffset' })
    .formatToParts(date)
    .find((p) => p.type === 'timeZoneName')?.value;
  return part === 'GMT' ? 'GMT+0' : part ?? '';
}

/** Minutes the zone is ahead of UTC at that moment (handles daylight saving) */
function zoneOffset(zone: string, date: Date): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
      .formatToParts(date)
      .map((p) => [p.type, Number(p.value)])
  );
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  return Math.round((asUtc - date.getTime()) / 60000);
}

function relative(minutes: number): string {
  if (minutes === 0) return 'same time as you';
  const h = Math.floor(Math.abs(minutes) / 60), m = Math.abs(minutes) % 60;
  return `${h}${m ? `:${String(m).padStart(2, '0')}` : ''} h ${minutes > 0 ? 'ahead' : 'behind'}`;
}

export default function WorldClock() {
  const [now, setNow] = useState<Date | null>(null);
  const [zones, setZones] = useState<string[]>(DEFAULT_ZONES);
  const [adding, setAdding] = useState('');
  // A chosen local date-time to convert; empty means "now"
  const [at, setAt] = useState('');
  const local = typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'UTC';

  const allZones = useMemo(() => {
    try {
      return (Intl as any).supportedValuesOf('timeZone') as string[];
    } catch {
      return DEFAULT_ZONES;
    }
  }, []);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (Array.isArray(saved)) setZones(saved);
    } catch {
      // ignore
    }
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const save = (next: string[]) => {
    setZones(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  // Render nothing time-specific until mounted, to avoid a server/client mismatch
  if (!now) return <div className="min-h-[300px]" />;

  const moment = at ? new Date(at) : now;
  const localOffset = zoneOffset(local, moment);

  const card = (zone: string, removable: boolean) => {
    const time = moment.toLocaleTimeString('en-US', { timeZone: zone, hour: '2-digit', minute: '2-digit', ...(at ? {} : { second: '2-digit' }) });
    const day = moment.toLocaleDateString('en-US', { timeZone: zone, weekday: 'short', month: 'short', day: 'numeric' });
    const hour = Number(moment.toLocaleString('en-US', { timeZone: zone, hour: 'numeric', hourCycle: 'h23' }));
    const working = hour >= 9 && hour < 18;
    const isDay = hour >= 6 && hour < 18;
    return (
      <li key={zone} className="relative border border-input rounded-xl p-4 bg-card">
        {removable && (
          <button onClick={() => save(zones.filter((z) => z !== zone))} className="absolute top-2 right-2 p-1 rounded hover:bg-accent text-muted-foreground" aria-label={`Remove ${cityName(zone)}`}>
            <X className="h-4 w-4" />
          </button>
        )}
        <p className="font-semibold">
          {isDay ? '☀️' : '🌙'} {cityName(zone)}
        </p>
        <p className="font-mono text-3xl font-semibold tabular-nums mt-1">{time}</p>
        <p className="text-sm text-muted-foreground">
          {day} · {offsetLabel(zone, moment)}
        </p>
        {removable && (
          <p className="text-xs text-muted-foreground mt-1">
            {relative(zoneOffset(zone, moment) - localOffset)}
            {at && (working ? ' · working hours' : ' · outside working hours')}
          </p>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3 p-3 rounded-lg border border-input bg-muted/30">
        <label className="text-sm">
          <span className="flex items-center gap-1.5 text-muted-foreground mb-1">
            <Clock className="h-4 w-4" /> Convert a time (your time zone)
          </span>
          <input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} className="px-3 py-2 border border-input bg-background rounded-lg" />
        </label>
        {at && (
          <button onClick={() => setAt('')} className="px-3 py-2 rounded-lg border border-input hover:bg-accent text-sm">
            Back to now
          </button>
        )}
        <p className="text-xs text-muted-foreground basis-full">
          {at ? 'Showing what time it will be everywhere at the moment you picked - handy for planning calls.' : 'Pick a date and time to see it in every city below.'}
        </p>
      </div>
      <div>
        <h3 className="text-sm font-medium text-muted-foreground mb-2">Your time ({cityName(local)})</h3>
        <ul>{card(local, false)}</ul>
      </div>
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{zones.map((z) => card(z, true))}</ul>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (adding && allZones.includes(adding) && !zones.includes(adding)) save([...zones, adding]);
          setAdding('');
        }}
        className="flex gap-2 max-w-md"
      >
        <input
          list="timezones"
          value={adding}
          onChange={(e) => setAdding(e.target.value)}
          placeholder="Add a time zone, e.g. Europe/Paris"
          aria-label="Time zone to add"
          className="flex-1 px-3 py-2 border border-input bg-background rounded-lg"
        />
        <datalist id="timezones">
          {allZones.map((z) => (
            <option key={z} value={z} />
          ))}
        </datalist>
        <button type="submit" className="px-4 py-2 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover flex items-center gap-1">
          <Plus className="h-4 w-4" /> Add
        </button>
      </form>
    </div>
  );
}
