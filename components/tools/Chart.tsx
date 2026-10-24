'use client';

import { niceTicks, type ChartSpec, type ScaleChart, type SeriesChart, type DonutChart, type ValueFormat } from '@/lib/chart-spec';
import { compactMoney, formatMoney, type Currency } from '@/lib/money';
import { cn } from '@/lib/utils';

// Distinct colours that read well on light and dark backgrounds. The first two follow the brand colour from the
// Design system settings, so they are CSS values: use them in style props, since SVG attributes cannot read var().
export const CHART_COLORS = ['hsl(var(--primary))', 'hsl(var(--primary) / 0.4)', '#14b8a6', '#f59e0b', '#f43f5e', '#8b5cf6', '#0ea5e9', '#84cc16'];

function formatter(format: ValueFormat | undefined, currency: Currency) {
  return {
    full: (v: number) => (format === 'money' ? formatMoney(v, currency) : format === 'percent' ? `${v.toLocaleString(undefined, { maximumFractionDigits: 1 })}%` : v.toLocaleString(undefined, { maximumFractionDigits: 2 })),
    short: (v: number) =>
      format === 'money' ? compactMoney(v, currency) : format === 'percent' ? `${Math.round(v)}%` : Math.abs(v) >= 1000 ? compactMoney(v, 'USD').replace('$', '') : String(Number(v.toFixed(2))),
  };
}

function Legend({ items }: { items: { label: string; color: string; value?: string }[] }) {
  return (
    <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
      {items.map((it) => (
        <li key={it.label} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: it.color }} />
          <span className="text-muted-foreground">{it.label}</span>
          {it.value && <span className="font-medium tabular-nums">{it.value}</span>}
        </li>
      ))}
    </ul>
  );
}

function Donut({ chart, currency }: { chart: DonutChart; currency: Currency }) {
  const f = formatter(chart.format, currency);
  const items = chart.items.filter((i) => i.value > 0);
  const total = items.reduce((s, i) => s + i.value, 0);
  const r = 70;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <figure className="space-y-3">
      <svg viewBox="0 0 200 200" className="mx-auto h-48 w-48" role="img" aria-label={items.map((i) => `${i.label}: ${f.full(i.value)}`).join(', ')}>
        <circle cx="100" cy="100" r={r} fill="none" strokeWidth="26" className="stroke-muted" />
        {total > 0 &&
          items.map((it, i) => {
            const len = (it.value / total) * c;
            const el = (
              <circle
                key={it.label}
                cx="100"
                cy="100"
                r={r}
                fill="none"
                style={{ stroke: CHART_COLORS[i % CHART_COLORS.length] }}
                strokeWidth="26"
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 100 100)"
              >
                <title>{`${it.label}: ${f.full(it.value)} (${((it.value / total) * 100).toFixed(1)}%)`}</title>
              </circle>
            );
            offset += len;
            return el;
          })}
        {chart.center && (
          <>
            <text x="100" y="94" textAnchor="middle" className="fill-muted-foreground" fontSize="11">
              {chart.center.label}
            </text>
            <text x="100" y="114" textAnchor="middle" className="fill-foreground" fontSize="16" fontWeight="700">
              {chart.center.value}
            </text>
          </>
        )}
      </svg>
      <Legend items={items.map((it, i) => ({ label: it.label, color: CHART_COLORS[i % CHART_COLORS.length], value: total ? `${((it.value / total) * 100).toFixed(0)}%` : undefined }))} />
    </figure>
  );
}

function Series({ chart, currency }: { chart: SeriesChart; currency: Currency }) {
  const f = formatter(chart.format, currency);
  // Drawn at roughly the size it is shown (the results panel is ~300-450px wide), so labels stay readable
  const W = 380;
  const H = 220;
  const pad = { l: 48, r: 8, t: 10, b: 34 };
  const n = chart.labels.length;
  const totals = chart.labels.map((_, i) => (chart.stacked ? chart.series.reduce((s, se) => s + Math.max(0, se.values[i] ?? 0), 0) : Math.max(...chart.series.map((se) => se.values[i] ?? 0))));
  // Losses (e.g. an options payoff) extend the axis below zero; stacked bars stay non-negative
  const low = chart.stacked ? 0 : Math.min(0, ...chart.series.flatMap((se) => se.values));
  const above = niceTicks(Math.max(...totals, 0, low < 0 ? -low : 0));
  const step = above[1] ?? 1;
  const upper = above.filter((t, i) => i === 0 || above[i - 1] < Math.max(...totals, 0));
  const below = low < 0 ? Array.from({ length: Math.ceil(-low / step - 1e-9) }, (_, i) => -step * (i + 1)).reverse() : [];
  const ticks = [...below, ...upper];
  const bottom = ticks[0];
  const top = ticks[ticks.length - 1] || (bottom < 0 ? 0 : 1);
  const x0 = pad.l;
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;
  const y = (v: number) => pad.t + plotH - ((v - bottom) / (top - bottom || 1)) * plotH;
  const band = plotW / Math.max(n, 1);
  // Thin out x labels so they never overlap. The last label always shows, so a regular one too close to it is skipped.
  const every = Math.ceil(n / 8);
  const showLabel = (i: number) => i === n - 1 || (i % every === 0 && n - 1 - i >= Math.ceil(every / 2));
  return (
    <figure className="space-y-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${chart.type === 'bar' ? 'Bar' : 'Line'} chart of ${chart.series.map((s) => s.name).join(' and ')}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x0} x2={W - pad.r} y1={y(t)} y2={y(t)} className={t === 0 && bottom < 0 ? 'stroke-muted-foreground' : 'stroke-border'} strokeWidth="1" />
            <text x={x0 - 6} y={y(t) + 4} textAnchor="end" fontSize="11" className="fill-muted-foreground">
              {f.short(t)}
            </text>
          </g>
        ))}
        {chart.labels.map((label, i) =>
          showLabel(i) ? (
            <text key={i} x={x0 + band * i + band / 2} y={H - pad.b + 16} textAnchor="middle" fontSize="11" className="fill-muted-foreground">
              {label}
            </text>
          ) : null
        )}
        {chart.xTitle && (
          <text x={x0 + plotW / 2} y={H - 2} textAnchor="middle" fontSize="11" className="fill-muted-foreground">
            {chart.xTitle}
          </text>
        )}
        {chart.type === 'bar'
          ? chart.labels.map((label, i) => {
              let base = 0;
              const groupW = Math.min(band * 0.7, 48);
              const barW = chart.stacked ? groupW : groupW / chart.series.length;
              return chart.series.map((se, s) => {
                const v = chart.stacked ? Math.max(0, se.values[i] ?? 0) : (se.values[i] ?? 0);
                const xPos = x0 + band * i + (band - groupW) / 2 + (chart.stacked ? 0 : barW * s);
                const yTop = chart.stacked ? y(base + v) : Math.min(y(v), y(0));
                const h = chart.stacked ? y(base) - y(base + v) : Math.abs(y(0) - y(v));
                if (chart.stacked) base += v;
                return (
                  <rect key={`${i}-${s}`} x={xPos} y={yTop} width={Math.max(1, barW - 1)} height={Math.max(0, h)} rx="2" style={{ fill: CHART_COLORS[s % CHART_COLORS.length] }}>
                    <title>{`${label} - ${se.name}: ${f.full(v)}`}</title>
                  </rect>
                );
              });
            })
          : chart.series.map((se, s) => {
              const pts = se.values.map((v, i) => `${x0 + band * i + band / 2},${y(v)}`).join(' ');
              const color = CHART_COLORS[s % CHART_COLORS.length];
              return (
                <g key={se.name}>
                  {s === 0 && <polygon points={`${x0 + band / 2},${y(0)} ${pts} ${x0 + band * (n - 1) + band / 2},${y(0)}`} style={{ fill: color }} opacity="0.12" />}
                  <polyline points={pts} fill="none" style={{ stroke: color }} strokeWidth="2.5" strokeLinejoin="round" />
                  {se.values.map((v, i) => (
                    <circle key={i} cx={x0 + band * i + band / 2} cy={y(v)} r={n > 30 ? 0 : 3} style={{ fill: color }}>
                      <title>{`${chart.labels[i]} - ${se.name}: ${f.full(v)}`}</title>
                    </circle>
                  ))}
                </g>
              );
            })}
      </svg>
      {chart.series.length > 1 && <Legend items={chart.series.map((se, i) => ({ label: se.name, color: CHART_COLORS[i % CHART_COLORS.length] }))} />}
    </figure>
  );
}

const TONE: Record<ScaleChart['bands'][number]['tone'], string> = { good: '#22c55e', warn: '#f59e0b', bad: '#ef4444', info: '#0ea5e9' };

function Scale({ chart }: { chart: ScaleChart }) {
  const span = chart.max - chart.min || 1;
  const pos = Math.min(100, Math.max(0, ((chart.value - chart.min) / span) * 100));
  return (
    <figure className="space-y-2 px-1 pt-8" aria-label={`${chart.valueLabel} on a scale from ${chart.min} to ${chart.max}`}>
      <div className="relative">
        <div className="absolute -top-7 -translate-x-1/2 rounded-md bg-foreground px-1.5 py-0.5 text-xs font-semibold text-background" style={{ left: `${pos}%` }}>
          {chart.valueLabel}
        </div>
        <div className="flex h-3 overflow-hidden rounded-full">
          {chart.bands.map((b, i) => (
            <div key={i} style={{ width: `${((Math.min(b.to, chart.max) - Math.max(b.from, chart.min)) / span) * 100}%`, background: TONE[b.tone] }} />
          ))}
        </div>
        <div className="absolute -bottom-1.5 h-6 w-1 -translate-x-1/2 rounded bg-foreground" style={{ left: `${pos}%` }} />
      </div>
      <div className="flex text-[11px] text-muted-foreground">
        {chart.bands.map((b, i) => (
          <span key={i} className="truncate text-center" style={{ width: `${((Math.min(b.to, chart.max) - Math.max(b.from, chart.min)) / span) * 100}%` }}>
            {b.label}
          </span>
        ))}
      </div>
    </figure>
  );
}

export function Chart({ chart, currency, className }: { chart: ChartSpec; currency: Currency; className?: string }) {
  return (
    <div className={cn('w-full', className)}>
      {chart.type === 'donut' ? <Donut chart={chart} currency={currency} /> : chart.type === 'scale' ? <Scale chart={chart} /> : <Series chart={chart} currency={currency} />}
    </div>
  );
}
