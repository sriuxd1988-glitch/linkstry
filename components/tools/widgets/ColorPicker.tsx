'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Pipette } from 'lucide-react';
import { hsvToRgb, rgbToHex, rgbToHsl, rgbToHsv, nearestColorName, type RGB } from '@/lib/color';

const SIZE = 280;

/** Any CSS colour (hex, rgb(), hsl(), names...) to RGB, using the browser's own parser */
function parseCssColor(value: string): RGB | null {
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx || !value.trim()) return null;
  // Two different sentinels reveal whether the browser accepted the value
  ctx.fillStyle = '#010203';
  ctx.fillStyle = value;
  const a = ctx.fillStyle;
  ctx.fillStyle = '#040506';
  ctx.fillStyle = value;
  if (a !== ctx.fillStyle) return null;
  const hex = a.match(/^#([0-9a-f]{6})$/i);
  if (hex) return { r: parseInt(hex[1].slice(0, 2), 16), g: parseInt(hex[1].slice(2, 4), 16), b: parseInt(hex[1].slice(4), 16) };
  const nums = a.match(/[\d.]+/g);
  return nums ? { r: Math.round(+nums[0]), g: Math.round(+nums[1]), b: Math.round(+nums[2]) } : null;
}

/** WCAG relative luminance and contrast ratio */
function luminance({ r, g, b }: RGB) {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
const contrast = (a: RGB, b: RGB) => {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
};
const wcag = (ratio: number) => (ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'AA large text' : 'Fails');

function toCmyk({ r, g, b }: RGB) {
  const k = 1 - Math.max(r, g, b) / 255;
  if (k === 1) return 'cmyk(0%, 0%, 0%, 100%)';
  const c = (1 - r / 255 - k) / (1 - k), m = (1 - g / 255 - k) / (1 - k), y = (1 - b / 255 - k) / (1 - k);
  return `cmyk(${[c, m, y, k].map((v) => `${Math.round(v * 100)}%`).join(', ')})`;
}

type HSV = { h: number; s: number; v: number };
const rotate = (c: HSV, deg: number): HSV => ({ ...c, h: (c.h + deg + 360) % 360 });

export default function ColorPicker() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hsv, setHsv] = useState<HSV>({ h: 210, s: 0.75, v: 0.9 });
  const [colorInput, setColorInput] = useState('');
  const [inputError, setInputError] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [canEyedrop, setCanEyedrop] = useState(false);
  const dragging = useRef(false);

  useEffect(() => setCanEyedrop(typeof window !== 'undefined' && 'EyeDropper' in window), []);

  const rgb = hsvToRgb(hsv.h, hsv.s, hsv.v);
  const hex = rgbToHex(rgb);
  const hsl = rgbToHsl(rgb);
  const name = nearestColorName(rgb);

  // Draw the hue/saturation wheel at the current brightness
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const image = ctx.createImageData(SIZE, SIZE);
    const r = SIZE / 2;
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const dx = x - r, dy = y - r;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const i = (y * SIZE + x) * 4;
        if (dist > r) {
          image.data[i + 3] = 0;
          continue;
        }
        const hue = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
        const c = hsvToRgb(hue, dist / r, hsv.v);
        image.data[i] = c.r;
        image.data[i + 1] = c.g;
        image.data[i + 2] = c.b;
        // Soft anti-aliased edge
        image.data[i + 3] = Math.round(255 * Math.min(1, r - dist));
      }
    }
    ctx.putImageData(image, 0, 0);
  }, [hsv.v]);

  const pick = useCallback((clientX: number, clientY: number) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const scale = SIZE / rect.width;
    const dx = (clientX - rect.left) * scale - SIZE / 2;
    const dy = (clientY - rect.top) * scale - SIZE / 2;
    const h = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
    const s = Math.min(1, Math.sqrt(dx * dx + dy * dy) / (SIZE / 2));
    setHsv((prev) => ({ ...prev, h, s }));
  }, []);

  const applyColor = (value: string) => {
    setColorInput(value);
    const parsed = parseCssColor(value);
    setInputError(Boolean(value.trim()) && !parsed);
    if (parsed) setHsv(rgbToHsv(parsed));
  };

  const eyedrop = async () => {
    try {
      // EyeDropper is available in Chromium browsers; the user picks a pixel anywhere on screen
      const result = await new (window as any).EyeDropper().open();
      applyColor(result.sRGBHex);
    } catch {
      // cancelled
    }
  };

  const copy = (label: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopied(label);
    setTimeout(() => setCopied(null), 1500);
  };

  const hsvText = `hsv(${Math.round(hsv.h)}, ${Math.round(hsv.s * 100)}%, ${Math.round(hsv.v * 100)}%)`;
  const formats: [string, string][] = [
    ['HEX', hex],
    ['RGB', `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`],
    ['HSL', `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`],
    ['HSV', hsvText],
    ['CMYK', toCmyk(rgb)],
    ['Name', name.exact ? name.name : `≈ ${name.name}`],
  ];

  const white = { r: 255, g: 255, b: 255 }, black = { r: 0, g: 0, b: 0 };
  const onWhite = contrast(rgb, white), onBlack = contrast(rgb, black);

  const harmonies: [string, HSV[]][] = [
    ['Complementary', [hsv, rotate(hsv, 180)]],
    ['Analogous', [rotate(hsv, -30), hsv, rotate(hsv, 30)]],
    ['Triadic', [hsv, rotate(hsv, 120), rotate(hsv, 240)]],
    ['Split complementary', [hsv, rotate(hsv, 150), rotate(hsv, 210)]],
    ['Shades', [1, 0.8, 0.6, 0.4, 0.2].map((f) => ({ ...hsv, v: hsv.v * f }))],
    ['Tints', [1, 0.75, 0.5, 0.3, 0.12].map((f) => ({ ...hsv, s: hsv.s * f, v: Math.min(1, hsv.v + (1 - hsv.v) * (1 - f)) }))],
  ];

  // Marker position on the wheel
  const angle = (hsv.h * Math.PI) / 180;
  const markerX = 50 + Math.cos(angle) * hsv.s * 50;
  const markerY = 50 + Math.sin(angle) * hsv.s * 50;

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2 items-start">
        <div className="space-y-4">
          <div className="relative mx-auto w-full max-w-[280px] aspect-square touch-none select-none">
            <canvas
              ref={canvasRef}
              width={SIZE}
              height={SIZE}
              className="w-full h-full cursor-crosshair rounded-full"
              aria-label="Color wheel: drag to choose hue and saturation"
              onPointerDown={(e) => {
                dragging.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                pick(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => dragging.current && pick(e.clientX, e.clientY)}
              onPointerUp={() => (dragging.current = false)}
            />
            <div
              className="pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.5)]"
              style={{ left: `${markerX}%`, top: `${markerY}%`, background: hex }}
            />
          </div>
          <div>
            <label htmlFor="brightness" className="block text-sm font-medium text-muted-foreground mb-1">
              Brightness {Math.round(hsv.v * 100)}%
            </label>
            <input
              id="brightness"
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={hsv.v}
              onChange={(e) => setHsv((prev) => ({ ...prev, v: parseFloat(e.target.value) }))}
              className="w-full"
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className="h-28 rounded-xl border border-input flex items-end justify-between p-3 text-sm font-medium" style={{ background: hex }}>
            <span style={{ color: '#fff' }}>White text {onWhite.toFixed(2)}:1</span>
            <span style={{ color: '#000' }}>Black text {onBlack.toFixed(2)}:1</span>
          </div>
          <div>
            <label htmlFor="color-input" className="block text-sm font-medium text-muted-foreground mb-1">
              Enter any colour (hex, rgb(), hsl() or a name)
            </label>
            <div className="flex gap-2">
              <input
                id="color-input"
                value={colorInput}
                placeholder={hex}
                onChange={(e) => applyColor(e.target.value)}
                aria-invalid={inputError}
                className={`flex-1 px-3 py-2 border bg-background rounded-lg font-mono ${inputError ? 'border-destructive' : 'border-input'}`}
              />
              {canEyedrop && (
                <button onClick={eyedrop} className="px-3 py-2 border border-input rounded-lg hover:bg-accent flex items-center gap-1.5 text-sm" title="Pick a colour from anywhere on your screen">
                  <Pipette className="h-4 w-4" /> Pick
                </button>
              )}
            </div>
            {inputError && <p className="mt-1 text-xs text-destructive">Not a colour your browser recognises - try #ff8800, rgb(255 136 0) or tomato.</p>}
          </div>
          <ul className="space-y-2">
            {formats.map(([label, value]) => (
              <li key={label} className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-muted/50 border border-input">
                <span className="text-sm text-muted-foreground w-12">{label}</span>
                <code className="flex-1 font-mono text-sm">{value}</code>
                <button onClick={() => copy(label, value.replace(/^≈ /, ''))} className="p-1.5 rounded hover:bg-accent" aria-label={`Copy ${label} value`}>
                  {copied === label ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </button>
              </li>
            ))}
          </ul>
          <dl className="grid grid-cols-2 gap-2 text-sm">
            {[
              ['On white', onWhite],
              ['On black', onBlack],
            ].map(([label, ratio]) => (
              <div key={label as string} className="p-2 rounded-lg border border-input">
                <dt className="text-xs text-muted-foreground">Contrast {label}</dt>
                <dd className="font-semibold">
                  {(ratio as number).toFixed(2)}:1 <span className={wcag(ratio as number) === 'Fails' ? 'text-destructive' : 'text-green-600'}>{wcag(ratio as number)}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-medium text-muted-foreground">Colour harmonies - click a swatch to use it</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {harmonies.map(([label, colors]) => (
            <div key={label}>
              <p className="text-xs text-muted-foreground mb-1">{label}</p>
              <div className="flex rounded-lg overflow-hidden border border-input h-10">
                {colors.map((c, i) => {
                  const swatch = rgbToHex(hsvToRgb(c.h, c.s, c.v));
                  return (
                    <button
                      key={i}
                      onClick={() => setHsv(c)}
                      title={swatch}
                      aria-label={`Use ${swatch}`}
                      className="flex-1 hover:scale-y-110 transition-transform"
                      style={{ background: swatch }}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
