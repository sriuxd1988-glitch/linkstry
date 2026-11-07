'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Monitor } from 'lucide-react';

interface Info {
  screenW: number;
  screenH: number;
  availW: number;
  availH: number;
  viewportW: number;
  viewportH: number;
  dpr: number;
  colorDepth: number;
  orientation: string;
  touch: boolean;
}

/** Common screen sizes, in CSS pixels, for the "closest match" line */
const COMMON: [number, number, string][] = [
  [1920, 1080, 'Full HD (1080p) monitor or laptop'],
  [2560, 1440, 'QHD (1440p) monitor'],
  [3840, 2160, '4K UHD monitor'],
  [1366, 768, 'Common budget laptop'],
  [1536, 864, 'Laptop at 125% scaling (1920×1080 physical)'],
  [1440, 900, 'MacBook Air 13" (older)'],
  [1470, 956, 'MacBook Air 13" (M2/M3)'],
  [1512, 982, 'MacBook Pro 14"'],
  [1728, 1117, 'MacBook Pro 16"'],
  [1280, 800, 'Small laptop / tablet'],
  [1024, 1366, 'iPad Pro 12.9"'],
  [820, 1180, 'iPad Air'],
  [768, 1024, 'iPad (older)'],
  [390, 844, 'iPhone 12-14'],
  [393, 852, 'iPhone 15 / 16'],
  [430, 932, 'iPhone Pro Max'],
  [412, 915, 'Android phone (Pixel, Galaxy)'],
  [360, 800, 'Android phone (compact)'],
];

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
function aspect(w: number, h: number) {
  const g = gcd(w, h) || 1;
  const a = w / g;
  const b = h / g;
  if (a <= 32 && b <= 32) return `${a}:${b}`;
  // Near-standard ratios get a friendly name
  const r = w / h;
  const named: [number, string][] = [[16 / 9, '≈16:9'], [16 / 10, '≈16:10'], [4 / 3, '≈4:3'], [21 / 9, '≈21:9'], [9 / 19.5, '≈9:19.5'], [3 / 2, '≈3:2']];
  return named.find(([x]) => Math.abs(x - r) < 0.03)?.[1] ?? r.toFixed(2);
}

export default function ScreenResolution() {
  const [info, setInfo] = useState<Info | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const read = () =>
      setInfo({
        screenW: screen.width,
        screenH: screen.height,
        availW: screen.availWidth,
        availH: screen.availHeight,
        viewportW: window.innerWidth,
        viewportH: window.innerHeight,
        dpr: window.devicePixelRatio || 1,
        colorDepth: screen.colorDepth,
        orientation: screen.orientation?.type?.startsWith('portrait') ? 'Portrait' : screen.orientation?.type ? 'Landscape' : screen.height > screen.width ? 'Portrait' : 'Landscape',
        touch: navigator.maxTouchPoints > 0,
      });
    read();
    window.addEventListener('resize', read);
    screen.orientation?.addEventListener?.('change', read);
    return () => {
      window.removeEventListener('resize', read);
      screen.orientation?.removeEventListener?.('change', read);
    };
  }, []);

  if (!info) return <p className="text-muted-foreground">Reading your screen…</p>;

  const physW = Math.round(info.screenW * info.dpr);
  const physH = Math.round(info.screenH * info.dpr);
  const match = COMMON.find(([w, h]) => (w === info.screenW && h === info.screenH) || (h === info.screenW && w === info.screenH));
  const rows: [string, string, string][] = [
    ['Screen size', `${info.screenW} × ${info.screenH}`, 'In CSS pixels - what websites see'],
    ['Physical resolution', `${physW} × ${physH}`, `Screen size × pixel ratio (${info.dpr}×)`],
    ['Browser window (viewport)', `${info.viewportW} × ${info.viewportH}`, 'Changes as you resize the window'],
    ['Available screen', `${info.availW} × ${info.availH}`, 'Minus the taskbar or dock'],
    ['Device pixel ratio', `${info.dpr}×`, info.dpr > 1 ? 'High-density (Retina) display' : 'Standard density'],
    ['Aspect ratio', aspect(info.screenW, info.screenH), info.orientation],
    ['Colour depth', `${info.colorDepth}-bit`, info.colorDepth >= 30 ? 'Wide colour / HDR capable' : `${(2 ** Math.min(info.colorDepth, 24)).toLocaleString()} colours`],
    ['Touch screen', info.touch ? 'Yes' : 'No', ''],
  ];
  const summary = rows.map(([k, v]) => `${k}: ${v}`).join('\n');

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-center gap-2 rounded-2xl border border-input bg-muted/40 p-8 text-center">
        <Monitor className="h-10 w-10 text-primary" aria-hidden />
        <p className="text-sm text-muted-foreground">Your screen resolution is</p>
        <p className="text-5xl font-bold tabular-nums tracking-tight" aria-live="polite">
          {info.screenW} × {info.screenH}
        </p>
        {info.dpr !== 1 && (
          <p className="text-sm text-muted-foreground">
            {physW} × {physH} physical pixels at {info.dpr}× scaling
          </p>
        )}
        {match && <p className="mt-1 rounded-full bg-primary/10 px-3 py-1 text-sm text-primary">Typical of: {match[2]}</p>}
      </div>

      <div className="overflow-hidden rounded-lg border border-input">
        <table className="w-full text-sm">
          <tbody>
            {rows.map(([k, v, note]) => (
              <tr key={k} className="border-t border-input first:border-t-0">
                <th scope="row" className="w-1/3 bg-muted/40 px-3 py-2 text-left font-medium">
                  {k}
                </th>
                <td className="px-3 py-2 font-mono tabular-nums">{v}</td>
                <td className="hidden px-3 py-2 text-muted-foreground sm:table-cell">{note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(summary);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
        className="inline-flex items-center gap-2 rounded-full border border-input px-4 py-2 text-sm hover:bg-accent"
      >
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? 'Copied' : 'Copy all details'}
      </button>
    </div>
  );
}
