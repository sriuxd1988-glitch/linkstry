'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { AlertTriangle, Check, Contact, Copy, Download, Link2, Mail, MessageSquare, Phone, Type, Wifi } from 'lucide-react';
import { buildQrPayload, contrastRatio, isInverted, qrToSvg, type QrContentType, type QrErrorLevel, type QrFields } from '@/lib/qr';
import { cn } from '@/lib/utils';
import type { WidgetProps } from './index';

const TYPES: { value: QrContentType; label: string; icon: typeof Type }[] = [
  { value: 'url', label: 'Website', icon: Link2 },
  { value: 'text', label: 'Text', icon: Type },
  { value: 'wifi', label: 'Wi-Fi', icon: Wifi },
  { value: 'email', label: 'Email', icon: Mail },
  { value: 'phone', label: 'Phone', icon: Phone },
  { value: 'sms', label: 'SMS', icon: MessageSquare },
  { value: 'vcard', label: 'Contact', icon: Contact },
];

const LEVELS: { value: QrErrorLevel; label: string }[] = [
  { value: 'L', label: 'Low (7%) - smallest code' },
  { value: 'M', label: 'Medium (15%) - recommended' },
  { value: 'Q', label: 'Quartile (25%)' },
  { value: 'H', label: 'High (30%) - for print and wear' },
];

const inputClass = 'w-full px-3 py-2 border border-input bg-background rounded-lg text-sm focus:ring-2 focus:ring-ring focus:border-transparent';

interface Style {
  level: QrErrorLevel;
  size: number;
  margin: number;
  dark: string;
  light: string;
  transparent: boolean;
}

type QrResult = { modules: boolean[][]; version: number; size: number } | { error: string } | null;

const DEFAULT_STYLE: Style = { level: 'M', size: 512, margin: 4, dark: '#000000', light: '#ffffff', transparent: false };

export default function QrGenerator({ example }: WidgetProps) {
  const [type, setType] = useState<QrContentType>('url');
  const [fields, setFields] = useState<QrFields>({ url: 'https://example.com', encryption: 'WPA' });
  const [style, setStyle] = useState<Style>(DEFAULT_STYLE);
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // "Try an example" chips fill the form
  useEffect(() => {
    if (!example) return;
    const { type: t, ...rest } = example.input as { type?: QrContentType } & Partial<QrFields & Style>;
    if (t) setType(t);
    setFields((f) => ({ ...f, ...rest }));
    setStyle((s) => ({ ...s, ...(rest.level ? { level: rest.level } : {}), ...(rest.dark ? { dark: rest.dark } : {}), ...(rest.light ? { light: rest.light } : {}) }));
  }, [example]);

  const set = <K extends keyof QrFields>(key: K, value: QrFields[K]) => setFields((f) => ({ ...f, [key]: value }));
  const payload = useMemo(() => buildQrPayload(type, fields), [type, fields]);

  const qr = useMemo<QrResult>(() => {
    if (!payload) return null;
    try {
      const code = QRCode.create(payload, { errorCorrectionLevel: style.level });
      const n = code.modules.size;
      const modules = Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => Boolean(code.modules.get(y, x))));
      return { modules, version: code.version, size: n };
    } catch (e) {
      return { error: (e as Error).message.includes('too big') ? 'Too much content for a QR code. Shorten it, or lower the error correction.' : (e as Error).message };
    }
  }, [payload, style.level]);

  const light = style.transparent ? 'transparent' : style.light;
  // Whole pixels per module keep the code sharp, so the image size is rounded to fit the grid
  const cell = qr && 'modules' in qr ? Math.max(1, Math.round(style.size / (qr.size + style.margin * 2))) : 0;
  const pixelSize = qr && 'modules' in qr ? cell * (qr.size + style.margin * 2) : 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !qr || !('modules' in qr)) return;
    canvas.width = canvas.height = pixelSize;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, pixelSize, pixelSize);
    if (light !== 'transparent') {
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, pixelSize, pixelSize);
    }
    ctx.fillStyle = style.dark;
    qr.modules.forEach((row, y) => row.forEach((on, x) => on && ctx.fillRect((x + style.margin) * cell, (y + style.margin) * cell, cell, cell)));
  }, [qr, cell, pixelSize, style.dark, light, style.margin]);

  const fileBase = `qr-${type}`;
  const downloadPng = () =>
    canvasRef.current?.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${fileBase}.png`;
      a.click();
      URL.revokeObjectURL(a.href);
    }, 'image/png');
  const downloadSvg = () => {
    if (!qr || !('modules' in qr)) return;
    const svg = qrToSvg(qr.modules, { margin: style.margin, dark: style.dark, light, size: pixelSize });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    a.download = `${fileBase}.svg`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const copyPng = () =>
    canvasRef.current?.toBlob(async (blob) => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      } catch {
        // clipboard images not supported here
      }
    }, 'image/png');

  const warnings: string[] = [];
  if (!style.transparent && contrastRatio(style.dark, style.light) < 4) warnings.push('The colours are too similar - many phones will not be able to scan this code. Use a dark colour on a light background.');
  if (!style.transparent && isInverted(style.dark, style.light)) warnings.push('Light-on-dark (inverted) codes do not scan in many camera apps. Swap the colours if you can.');
  if (style.margin < 2) warnings.push('A quiet zone of at least 4 modules (2 at the very least) helps scanners find the code.');
  if (qr && 'modules' in qr && qr.version > 15) warnings.push('This is a dense code. Print it larger (at least 4 cm / 1.5 in) or shorten the content so it scans reliably.');

  const field = (key: keyof QrFields, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={`qr-${key}`} className="block text-sm font-medium text-muted-foreground mb-1">
        {label}
      </label>
      <input id={`qr-${key}`} className={inputClass} value={String(fields[key] ?? '')} onChange={(e) => set(key, e.target.value as never)} {...props} />
    </div>
  );

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 items-start">
      <div className="space-y-5">
        <div role="tablist" aria-label="What the QR code contains" className="grid grid-cols-4 sm:grid-cols-7 md:grid-cols-4 xl:grid-cols-7 gap-1.5">
          {TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={type === t.value}
              onClick={() => setType(t.value)}
              className={cn(
                'flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-xs font-medium transition-colors',
                type === t.value ? 'border-primary bg-primary/5 text-primary' : 'border-input text-muted-foreground hover:text-foreground'
              )}
            >
              <t.icon className="h-4 w-4" aria-hidden />
              {t.label}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {type === 'url' && field('url', 'Website address', { type: 'url', placeholder: 'https://example.com', inputMode: 'url' })}
          {type === 'text' && (
            <div>
              <label htmlFor="qr-text" className="block text-sm font-medium text-muted-foreground mb-1">
                Text
              </label>
              <textarea id="qr-text" rows={4} className={inputClass} value={fields.text ?? ''} onChange={(e) => set('text', e.target.value)} placeholder="Any text, up to about 2,900 characters" />
            </div>
          )}
          {type === 'wifi' && (
            <>
              {field('ssid', 'Network name (SSID)', { placeholder: 'MyHomeWiFi' })}
              <div>
                <label htmlFor="qr-encryption" className="block text-sm font-medium text-muted-foreground mb-1">
                  Security
                </label>
                <select id="qr-encryption" className={inputClass} value={fields.encryption} onChange={(e) => set('encryption', e.target.value as QrFields['encryption'])}>
                  <option value="WPA">WPA / WPA2 / WPA3</option>
                  <option value="WEP">WEP (old)</option>
                  <option value="nopass">None (open network)</option>
                </select>
              </div>
              {fields.encryption !== 'nopass' && field('password', 'Password', { type: 'text', autoComplete: 'off', spellCheck: false })}
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={Boolean(fields.hidden)} onChange={(e) => set('hidden', e.target.checked)} /> Hidden network
              </label>
            </>
          )}
          {type === 'email' && (
            <>
              {field('email', 'Email address', { type: 'email', placeholder: 'hello@example.com' })}
              {field('subject', 'Subject (optional)')}
              <div>
                <label htmlFor="qr-body" className="block text-sm font-medium text-muted-foreground mb-1">
                  Message (optional)
                </label>
                <textarea id="qr-body" rows={3} className={inputClass} value={fields.body ?? ''} onChange={(e) => set('body', e.target.value)} />
              </div>
            </>
          )}
          {(type === 'phone' || type === 'sms') && field('phone', 'Phone number (with country code)', { type: 'tel', placeholder: '+1 555 123 4567' })}
          {type === 'sms' && (
            <div>
              <label htmlFor="qr-message" className="block text-sm font-medium text-muted-foreground mb-1">
                Message (optional)
              </label>
              <textarea id="qr-message" rows={3} className={inputClass} value={fields.message ?? ''} onChange={(e) => set('message', e.target.value)} />
            </div>
          )}
          {type === 'vcard' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {field('firstName', 'First name')}
              {field('lastName', 'Last name')}
              {field('org', 'Company')}
              {field('jobTitle', 'Job title')}
              {field('tel', 'Phone', { type: 'tel' })}
              {field('contactEmail', 'Email', { type: 'email' })}
              <div className="sm:col-span-2">{field('website', 'Website')}</div>
              <div className="sm:col-span-2">{field('address', 'Address')}</div>
            </div>
          )}
        </div>

        <details className="rounded-lg border border-input p-4 [&_summary::-webkit-details-marker]:hidden" open>
          <summary className="cursor-pointer text-sm font-semibold">Design and size</summary>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="qr-dark" className="block text-sm font-medium text-muted-foreground mb-1">
                Code colour
              </label>
              <input id="qr-dark" type="color" value={style.dark} onChange={(e) => setStyle((s) => ({ ...s, dark: e.target.value }))} className="h-10 w-full rounded-lg border border-input bg-background" />
            </div>
            <div>
              <label htmlFor="qr-light" className="block text-sm font-medium text-muted-foreground mb-1">
                Background
              </label>
              <input
                id="qr-light"
                type="color"
                value={style.light}
                disabled={style.transparent}
                onChange={(e) => setStyle((s) => ({ ...s, light: e.target.value }))}
                className="h-10 w-full rounded-lg border border-input bg-background disabled:opacity-40"
              />
            </div>
            <label className="sm:col-span-2 flex items-center gap-2 text-sm">
              <input type="checkbox" checked={style.transparent} onChange={(e) => setStyle((s) => ({ ...s, transparent: e.target.checked }))} /> Transparent background
            </label>
            <div className="sm:col-span-2">
              <label htmlFor="qr-level" className="block text-sm font-medium text-muted-foreground mb-1">
                Error correction
              </label>
              <select id="qr-level" className={inputClass} value={style.level} onChange={(e) => setStyle((s) => ({ ...s, level: e.target.value as QrErrorLevel }))}>
                {LEVELS.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="qr-size" className="block text-sm font-medium text-muted-foreground mb-1">
                Size: {style.size}px
              </label>
              <input id="qr-size" type="range" min={128} max={2048} step={32} value={style.size} onChange={(e) => setStyle((s) => ({ ...s, size: Number(e.target.value) }))} className="w-full" />
            </div>
            <div>
              <label htmlFor="qr-margin" className="block text-sm font-medium text-muted-foreground mb-1">
                Quiet zone: {style.margin} modules
              </label>
              <input id="qr-margin" type="range" min={0} max={10} value={style.margin} onChange={(e) => setStyle((s) => ({ ...s, margin: Number(e.target.value) }))} className="w-full" />
            </div>
          </div>
        </details>
      </div>

      <div className="space-y-4 md:sticky md:top-4">
        <div className="flex min-h-[300px] items-center justify-center rounded-xl border border-input bg-[repeating-conic-gradient(#f1f5f9_0%_25%,#fff_0%_50%)] bg-[length:16px_16px] p-4">
          {qr && 'modules' in qr ? (
            <canvas ref={canvasRef} className="h-auto w-full max-w-[320px] [image-rendering:pixelated]" aria-label={`QR code for: ${payload.slice(0, 100)}`} role="img" />
          ) : (
            <p className="max-w-xs text-center text-sm text-slate-500">{qr && 'error' in qr ? qr.error : 'Fill in the details to create your QR code.'}</p>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={downloadPng}
            disabled={!qr || !('modules' in qr)}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
          >
            <Download className="h-4 w-4" /> PNG
          </button>
          <button
            type="button"
            onClick={downloadSvg}
            disabled={!qr || !('modules' in qr)}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-full border border-input px-4 py-2 font-medium hover:bg-accent disabled:opacity-50"
          >
            <Download className="h-4 w-4" /> SVG
          </button>
          <button
            type="button"
            onClick={copyPng}
            disabled={!qr || !('modules' in qr)}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-input px-4 py-2 hover:bg-accent disabled:opacity-50"
            title="Copy the image"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        {qr && 'modules' in qr && (
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              ['Image size', `${pixelSize}×${pixelSize}px`],
              ['QR version', `${qr.version} (${qr.size}×${qr.size})`],
              ['Characters', payload.length.toLocaleString()],
              ['Error correction', style.level],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border border-input bg-muted/50 p-3">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-sm font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        )}

        {warnings.map((w) => (
          <p key={w} className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden /> {w}
          </p>
        ))}

        {payload && (
          <details className="rounded-lg border border-input p-3 text-sm">
            <summary className="cursor-pointer font-medium">Encoded content</summary>
            <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-all font-mono text-xs text-muted-foreground">{payload}</pre>
          </details>
        )}
      </div>
    </div>
  );
}
