'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Copy, Link2, Printer } from 'lucide-react';
import type { ToolDefinition, ToolExecutionResult, ToolInput } from '@/types/tool';
import type { ChartSpec } from '@/lib/chart-spec';
import { CURRENCIES, CURRENCY_CODES, guessCurrency, isCurrency, type Currency } from '@/lib/money';
import { encodeInputs, resolveDateToken } from '@/lib/calc-url';
import { cn } from '@/lib/utils';
import { Chart } from './Chart';

/**
 * The calculator layout: inputs (with sliders) on the left, a live result panel on the right - the main
 * answer large, other figures below, a chart, and copy / share / print actions - then solution steps
 * and the breakdown table. Results update as you type; there is no Calculate button.
 */

export interface CalcOption {
  key: string;
  type: 'select' | 'range' | 'number' | 'checkbox' | 'text' | 'textarea' | 'date' | 'datetime-local' | 'time' | 'color';
  label: string;
  placeholder?: string;
  wide?: boolean;
  showWhen?: { key: string; values: (string | number | boolean)[] };
  options?: { value: string; label: string }[];
  min?: number;
  max?: number;
  step?: number;
  default?: unknown;
  /** Slider under a number field: [min, max, step] */
  slider?: [number, number, number];
  /** Shown inside the field before the number: "currency" uses the chosen currency's symbol */
  prefix?: string;
  /** Shown inside the field after the number, e.g. "%" or "years" */
  suffix?: string;
}

const CURRENCY_KEY = 'alltools:currency';
const field = 'w-full rounded-lg border border-input bg-background px-3 py-2.5 text-base tabular-nums focus:border-transparent focus:outline-none focus:ring-2 focus:ring-ring';

interface Props {
  tool: ToolDefinition;
  options: CalcOption[];
  input: ToolInput;
  setInput: React.Dispatch<React.SetStateAction<ToolInput>>;
  result: ToolExecutionResult | null;
  execute: (opts?: { quiet?: boolean }) => Promise<void>;
}

function displayValue(option: CalcOption, value: unknown) {
  if (option.type === 'select') return option.options?.find((o) => o.value === String(value))?.label ?? String(value ?? '');
  if (option.type === 'checkbox') return value ? 'Yes' : 'No';
  return String(value ?? '');
}

export function CalculatorToolUI({ tool, options, input, setInput, result, execute }: Props) {
  const usesCurrency = Boolean(tool.processorConfig?.currency);
  const currency: Currency = isCurrency(input.currency) ? input.currency : 'USD';
  const [copied, setCopied] = useState<'result' | 'link' | null>(null);
  const chartRef = useRef<HTMLDivElement>(null);
  const ready = useRef(false);

  // Pick the visitor's currency once: their last choice, or a guess from time zone and language
  useEffect(() => {
    if (!usesCurrency || isCurrency(input.currency)) return;
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(CURRENCY_KEY);
    } catch {
      // storage blocked
    }
    const c = isCurrency(saved) ? saved : guessCurrency(Intl.DateTimeFormat().resolvedOptions().timeZone, navigator.language);
    setInput((prev) => ({ ...prev, currency: c }));
    // Examples replace all inputs, so the currency is filled in again whenever it goes missing
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usesCurrency, input.currency]);

  // Recalculate shortly after every change
  const inputKey = JSON.stringify(input);
  // Date defaults such as "today" are turned into real dates first
  const pendingDates = options.filter((o) => resolveDateToken(input[o.key]) !== null);
  useEffect(() => {
    if (!pendingDates.length) return;
    setInput((prev) => ({ ...prev, ...Object.fromEntries(pendingDates.map((o) => [o.key, resolveDateToken(prev[o.key])])) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputKey]);
  useEffect(() => {
    if ((usesCurrency && !isCurrency(input.currency)) || pendingDates.length) return;
    const id = setTimeout(() => execute({ quiet: true }), ready.current ? 200 : 0);
    ready.current = true;
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputKey]);

  const visible = options.filter((o) => !o.showWhen || o.showWhen.values.includes(input[o.showWhen.key] as never));
  const set = (key: string, value: unknown) => setInput((prev) => ({ ...prev, [key]: value }));

  const data = result?.success ? (result.data as Record<string, any>) : null;
  const stats = Object.entries((data?.stats ?? {}) as Record<string, string | number>);
  const [primary, ...rest] = stats;
  // A result can have a main chart and extra ones (e.g. a loan's balance over time)
  const charts = [data?.chart, ...((data?.moreCharts as ChartSpec[] | undefined) ?? [])].filter(Boolean) as ChartSpec[];
  const steps = (data?.steps ?? []) as string[];
  const tableData = data?.table as { headers: string[]; rows: (string | number)[][] } | undefined;

  const shareUrl = () => {
    const keys = [...visible.map((o) => o.key), ...(usesCurrency ? ['currency'] : [])];
    const qs = encodeInputs(keys, input);
    return `${window.location.origin}/tools/${tool.slug}${qs ? `?${qs}` : ''}`;
  };

  const summary = () =>
    [
      tool.name,
      ...visible.map((o) => `${o.label}: ${o.prefix === 'currency' ? CURRENCIES[currency].symbol : o.prefix ?? ''}${displayValue(o, input[o.key] ?? o.default)}${o.suffix ? ` ${o.suffix}` : ''}`),
      '',
      ...stats.map(([k, v]) => `${k}: ${v}`),
      '',
      shareUrl(),
    ].join('\n');

  const copy = async (what: 'result' | 'link') => {
    await navigator.clipboard.writeText(what === 'result' ? summary() : shareUrl());
    setCopied(what);
    setTimeout(() => setCopied(null), 1500);
  };

  const print = () => {
    const esc = (s: unknown) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const svg = [...(chartRef.current?.querySelectorAll('svg') ?? [])].map((el) => el.outerHTML).join('');
    const html = `<!doctype html><meta charset="utf-8"><title>${esc(tool.name)}</title>
<style>body{font:14px/1.5 Arial,sans-serif;color:#111;margin:1.5cm}h1{font-size:22px;margin:0 0 4px}p.sub{color:#555;margin:0 0 18px}
table{border-collapse:collapse;width:100%;margin:8px 0 18px}td,th{border:1px solid #ddd;padding:6px 8px;text-align:left}th{background:#f4f4f5}
h2{font-size:16px;margin:18px 0 6px}.big{font-size:20px;font-weight:700}svg{max-width:420px;display:block;margin:8px auto}.muted{fill:#666;color:#666}</style>
<h1>${esc(tool.name)}</h1><p class="sub">${esc(new Date().toLocaleString())} · ${esc(shareUrl())}</p>
<h2>Inputs</h2><table>${visible.map((o) => `<tr><td>${esc(o.label)}</td><td>${esc((o.prefix === 'currency' ? CURRENCIES[currency].symbol : '') + displayValue(o, input[o.key] ?? o.default) + (o.suffix ? ` ${o.suffix}` : ''))}</td></tr>`).join('')}</table>
<h2>Results</h2><table>${stats.map(([k, v], i) => `<tr><td>${esc(k)}</td><td${i === 0 ? ' class="big"' : ''}>${esc(v)}</td></tr>`).join('')}</table>
${svg}
${steps.length ? `<h2>Solution steps</h2><ol>${steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
${tableData ? `<h2>${esc(tool.processorConfig?.tableTitle ?? 'Breakdown')}</h2><table><tr>${tableData.headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>${tableData.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>` : ''}`;
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0;left:-9999px';
    frame.srcdoc = html;
    frame.onload = () => {
      frame.contentWindow?.print();
      setTimeout(() => frame.remove(), 1000);
    };
    document.body.appendChild(frame);
  };

  const symbol = CURRENCIES[currency].symbol;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-0 overflow-hidden rounded-2xl border border-input bg-background shadow-sm lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* Inputs */}
        <div className="space-y-5 p-5 sm:p-6">
          {usesCurrency && (
            <label className="flex items-center justify-between gap-3 text-sm">
              <span className="text-muted-foreground">Currency</span>
              <select
                value={currency}
                onChange={(e) => {
                  set('currency', e.target.value);
                  try {
                    localStorage.setItem(CURRENCY_KEY, e.target.value);
                  } catch {
                    // storage blocked
                  }
                }}
                className="rounded-md border border-input bg-background px-2 py-1 text-sm"
                aria-label="Currency"
              >
                {CURRENCY_CODES.map((c) => (
                  <option key={c} value={c}>
                    {CURRENCIES[c].symbol} {c} - {CURRENCIES[c].name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {visible.map((o) => {
              const value = input[o.key] ?? o.default ?? '';
              const id = `calc-${o.key}`;
              const isAgeCalc = tool.slug === 'age-calculator';
              const wide = o.wide || o.slider || o.type === 'textarea' || (isAgeCalc && (o.key === 'birthDate' || o.key === 'asOf'));
              if (o.type === 'checkbox') {
                return (
                  <label key={o.key} className="flex items-center gap-2 text-sm sm:col-span-2">
                    <input type="checkbox" checked={Boolean(value)} onChange={(e) => set(o.key, e.target.checked)} className="h-4 w-4" />
                    {o.label}
                  </label>
                );
              }
              const prefix = o.prefix === 'currency' ? symbol : o.prefix;
              return (
                <div key={o.key} className={cn('space-y-1.5', wide && 'sm:col-span-2')}>
                  <label htmlFor={id} className="block text-sm font-medium">
                    {o.label}
                  </label>
                  {o.type === 'select' ? (
                    <select id={id} value={String(value)} onChange={(e) => set(o.key, e.target.value)} className={field}>
                      {o.options?.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  ) : o.type === 'textarea' ? (
                    <textarea id={id} rows={5} value={String(value)} placeholder={o.placeholder} onChange={(e) => set(o.key, e.target.value)} className={cn(field, 'font-mono text-sm')} />
                  ) : (
                    <div className={cn('relative', (isAgeCalc || o.type === 'date') && 'max-w-xs sm:max-w-sm')}>
                      {prefix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">{prefix}</span>}
                      <input
                        id={id}
                        type={o.type === 'number' ? 'text' : o.type}
                        inputMode={o.type === 'number' ? 'decimal' : undefined}
                        value={String(value)}
                        placeholder={o.placeholder}
                        onChange={(e) => set(o.key, o.type === 'number' ? e.target.value.replace(/[^\d.\-eE]/g, '') : e.target.value)}
                        className={cn(field, prefix && (prefix.length > 1 ? 'pl-12' : 'pl-8'), o.suffix && 'pr-16')}
                      />
                      {o.suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{o.suffix}</span>}
                    </div>
                  )}
                  {o.slider && (
                    <input
                      type="range"
                      min={o.slider[0]}
                      max={o.slider[1]}
                      step={o.slider[2]}
                      value={Number.isFinite(Number(value)) ? Math.min(o.slider[1], Math.max(o.slider[0], Number(value))) : o.slider[0]}
                      onChange={(e) => set(o.key, e.target.value)}
                      className="w-full accent-primary"
                      aria-label={`${o.label} slider`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Results */}
        <div className="border-t border-input bg-muted/40 p-5 sm:p-6 lg:border-l lg:border-t-0" aria-live="polite">
          {data && primary ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-primary/20 bg-background p-4 shadow-sm">
                <p className="text-sm text-muted-foreground">{primary[0]}</p>
                <p className="mt-1 break-words text-3xl font-bold tracking-tight text-primary tabular-nums sm:text-4xl">{primary[1]}</p>
              </div>
              {rest.length > 0 && (
                <dl className="divide-y divide-border rounded-xl border border-input bg-background">
                  {rest.map(([k, v]) => (
                    <div key={k} className="flex items-baseline justify-between gap-4 px-4 py-2.5 text-sm">
                      <dt className="text-muted-foreground">{k}</dt>
                      <dd className="text-right font-semibold tabular-nums">{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {charts.length > 0 && (
                <div ref={chartRef} className="space-y-3">
                  {charts.map((c, i) => (
                    <figure key={i} className="rounded-xl border border-input bg-background p-3">
                      {charts.length > 1 && c.title && <figcaption className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{c.title}</figcaption>}
                      <Chart chart={c} currency={currency} />
                    </figure>
                  ))}
                </div>
              )}
              {data.note && <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">{data.note}</p>}
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => copy('result')} className="inline-flex items-center gap-1.5 rounded-full border border-input bg-background px-3 py-1.5 text-sm hover:bg-accent">
                  {copied === 'result' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied === 'result' ? 'Copied' : 'Copy result'}
                </button>
                <button type="button" onClick={() => copy('link')} className="inline-flex items-center gap-1.5 rounded-full border border-input bg-background px-3 py-1.5 text-sm hover:bg-accent">
                  {copied === 'link' ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />} {copied === 'link' ? 'Link copied' : 'Copy link'}
                </button>
                <button type="button" onClick={print} className="inline-flex items-center gap-1.5 rounded-full border border-input bg-background px-3 py-1.5 text-sm hover:bg-accent">
                  <Printer className="h-4 w-4" /> Print / PDF
                </button>
              </div>
            </div>
          ) : data?.result ? (
            <p className="text-lg font-semibold">{String(data.result)}</p>
          ) : (
            <div className="flex h-full min-h-48 items-center justify-center rounded-xl border border-dashed border-input p-6 text-center text-sm text-muted-foreground">
              {result && !result.success ? result.error : 'Your result will appear here as you type.'}
            </div>
          )}
        </div>
      </div>

      {steps.length > 0 && (
        <details className="group rounded-xl border border-input bg-background">
          <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3 font-medium text-primary">
            Show solution steps <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
          </summary>
          <ol className="space-y-2 border-t border-input px-5 py-4 text-sm marker:font-semibold marker:text-primary [&>li]:ml-5 [&>li]:list-decimal [&>li]:pl-1">
            {steps.map((s, i) => (
              <li key={i} className="font-mono text-[13px] leading-relaxed">
                {s}
              </li>
            ))}
          </ol>
        </details>
      )}

      {tableData && tableData.rows.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">{tool.processorConfig?.tableTitle ?? 'Breakdown'}</h2>
          <div className="max-h-[460px] overflow-auto rounded-xl border border-input">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted">
                <tr>
                  {tableData.headers.map((h, i) => (
                    <th key={i} className={cn('px-4 py-2.5 font-medium', i === 0 ? 'text-left' : 'text-right')}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tableData.rows.map((row, r) => (
                  <tr key={r} className="border-t border-input">
                    {row.map((cell, i) => (
                      <td key={i} className={cn('px-4 py-2 tabular-nums', i === 0 ? 'text-left' : 'text-right')}>
                        {cell}
                      </td>
                    ))}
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
