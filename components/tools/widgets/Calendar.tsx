'use client';

import { useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Copy } from 'lucide-react';
import { cn } from '@/lib/utils';

/** ISO 8601 week number */
export function isoWeek(d: Date): number {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

const dayNumber = (d: Date) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
const sameDay = (a: Date, b: Date) => dayNumber(a) === dayNumber(b);
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function Calendar() {
  const [today, setToday] = useState<Date | null>(null);
  const [view, setView] = useState({ year: 2000, month: 0 });
  const [selected, setSelected] = useState<Date | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  // Dates depend on the viewer's clock, so start after mounting
  useEffect(() => {
    const now = new Date();
    const t = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    setToday(t);
    setSelected(t);
    setView({ year: t.getFullYear(), month: t.getMonth() });
  }, []);

  if (!today || !selected) return <div className="min-h-[360px]" />;

  const first = new Date(view.year, view.month, 1);
  const offset = (first.getDay() + 6) % 7; // Monday-first
  const daysInMonth = new Date(view.year, view.month + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((offset + daysInMonth) / 7) * 7 }, (_, i) => new Date(view.year, view.month, i - offset + 1));
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const move = (delta: number) => {
    const d = new Date(view.year, view.month + delta, 1);
    setView({ year: d.getFullYear(), month: d.getMonth() });
  };

  const fromToday = dayNumber(selected) - dayNumber(today);
  const dayOfYear = dayNumber(selected) - dayNumber(new Date(selected.getFullYear(), 0, 1)) + 1;
  const pad = (n: number) => String(n).padStart(2, '0');
  const year = selected.getFullYear();
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const jump = (value: string) => {
    const m = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    setSelected(d);
    setView({ year: d.getFullYear(), month: d.getMonth() });
  };
  const formats: [string, string][] = [
    ['ISO', `${selected.getFullYear()}-${pad(selected.getMonth() + 1)}-${pad(selected.getDate())}`],
    ['US', `${pad(selected.getMonth() + 1)}/${pad(selected.getDate())}/${selected.getFullYear()}`],
    ['European', `${pad(selected.getDate())}/${pad(selected.getMonth() + 1)}/${selected.getFullYear()}`],
    ['Long', selected.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })],
  ];

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      <div className="border border-input rounded-xl p-4 bg-card">
        <div className="flex items-center justify-between mb-3">
          <button onClick={() => move(-1)} className="p-2 rounded hover:bg-accent" aria-label="Previous month">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-2">
            <h3 className="font-semibold">{first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h3>
            <button
              onClick={() => {
                setView({ year: today.getFullYear(), month: today.getMonth() });
                setSelected(today);
              }}
              className="text-xs px-2 py-0.5 rounded border border-input hover:bg-accent"
            >
              Today
            </button>
          </div>
          <button onClick={() => move(1)} className="p-2 rounded hover:bg-accent" aria-label="Next month">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <table className="w-full text-center text-sm" role="grid">
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th className="py-1 font-normal" title="ISO week number">Wk</th>
              {WEEKDAYS.map((d) => (
                <th key={d} className="py-1 font-normal">{d}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week[0].toISOString()}>
                <td className="text-xs text-muted-foreground">{isoWeek(week[0])}</td>
                {week.map((d) => (
                  <td key={d.toISOString()} className="p-0.5">
                    <button
                      onClick={() => setSelected(d)}
                      aria-pressed={sameDay(d, selected)}
                      aria-label={d.toDateString()}
                      className={cn(
                        'h-9 w-full rounded-lg',
                        d.getMonth() !== view.month && 'text-muted-foreground/50',
                        sameDay(d, today) && 'font-bold text-primary',
                        sameDay(d, selected) ? 'bg-primary text-primary-foreground' : 'hover:bg-accent'
                      )}
                    >
                      {d.getDate()}
                    </button>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-4">
        <label className="block text-sm">
          <span className="block text-muted-foreground mb-1">Jump to a date</span>
          <input
            type="date"
            value={`${selected.getFullYear()}-${pad(selected.getMonth() + 1)}-${pad(selected.getDate())}`}
            onChange={(e) => jump(e.target.value)}
            className="px-3 py-2 border border-input bg-background rounded-lg"
          />
        </label>
        <dl className="grid grid-cols-2 gap-2">
          {[
            ['Day', selected.toLocaleDateString('en-US', { weekday: 'long' })],
            ['ISO week', `Week ${isoWeek(selected)}`],
            ['Day of year', `${dayOfYear} of ${leap ? 366 : 365}`],
            ['From today', fromToday === 0 ? 'Today' : fromToday > 0 ? `In ${fromToday} days` : `${-fromToday} days ago`],
            ['Quarter', `Q${Math.floor(selected.getMonth() / 3) + 1} ${selected.getFullYear()}`],
            ['Days in month', `${new Date(selected.getFullYear(), selected.getMonth() + 1, 0).getDate()}`],
            ['Leap year', leap ? `Yes - ${selected.getFullYear()} has 366 days` : 'No'],
            ['Unix time (midnight UTC)', `${Date.UTC(selected.getFullYear(), selected.getMonth(), selected.getDate()) / 1000}`],
          ].map(([label, value]) => (
            <div key={label} className="p-3 rounded-lg bg-muted/50 border border-input">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        <ul className="space-y-2">
          {formats.map(([label, value]) => (
            <li key={label} className="flex items-center gap-2 p-3 rounded-lg border border-input">
              <span className="text-sm text-muted-foreground w-20">{label}</span>
              <code className="flex-1 font-mono text-sm">{value}</code>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(value);
                  setCopied(label);
                  setTimeout(() => setCopied(null), 1500);
                }}
                className="p-1.5 rounded hover:bg-accent"
                aria-label={`Copy ${label} date`}
              >
                {copied === label ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
