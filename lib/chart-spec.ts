/**
 * Charts a calculator result can ask for (data.chart). Processors describe the data; the page draws it
 * (components/tools/Chart.tsx). Values are plain numbers; `format` says how to label them.
 */

export type ValueFormat = 'money' | 'number' | 'percent';

export interface DonutChart {
  /** Shown above the chart when a result has more than one */
  title?: string;
  type: 'donut';
  items: { label: string; value: number }[];
  format?: ValueFormat;
  /** Text in the middle, e.g. the total */
  center?: { label: string; value: string };
}

export interface SeriesChart {
  /** Shown above the chart when a result has more than one */
  title?: string;
  type: 'bar' | 'line';
  labels: string[];
  series: { name: string; values: number[] }[];
  /** Bars on top of each other (e.g. principal + interest) */
  stacked?: boolean;
  format?: ValueFormat;
  xTitle?: string;
}

export interface ScaleChart {
  /** Shown above the chart when a result has more than one */
  title?: string;
  type: 'scale';
  value: number;
  min: number;
  max: number;
  /** Shown above the marker, e.g. "24.2" */
  valueLabel: string;
  bands: { label: string; from: number; to: number; tone: 'good' | 'warn' | 'bad' | 'info' }[];
}

export type ChartSpec = DonutChart | SeriesChart | ScaleChart;

/** Round axis steps: 1, 2, 2.5 or 5 times a power of ten */
export function niceTicks(max: number, count = 4): number[] {
  if (!(max > 0)) return [0];
  const raw = max / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw)!;
  const ticks: number[] = [];
  for (let v = 0; v <= max + step * 0.001; v += step) ticks.push(Number(v.toPrecision(12)));
  if (ticks[ticks.length - 1] < max) ticks.push(Number((ticks[ticks.length - 1] + step).toPrecision(12)));
  return ticks;
}
