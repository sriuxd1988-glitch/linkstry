'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { CalendarClock, Check, Copy, Download, ExternalLink, Globe, KeyRound, Link2, Loader2, Lock, QrCode, RefreshCw, Sparkles, Trash2, X } from 'lucide-react';
import { qrToSvg } from '@/lib/qr';
import { cn } from '@/lib/utils';
import type { WidgetProps } from './index';

const RECENT_KEY = 'alltools:short-links';
const MAX_RECENT = 20;

interface Created {
  code: string;
  shortUrl: string;
  url: string;
  createdAt: string;
  clicks?: number;
}

type Pro = 'password' | 'expires' | 'domain';
const PRO: Record<Pro, { label: string; icon: React.ElementType; blurb: string }> = {
  password: { label: 'Password protection', icon: KeyRound, blurb: 'Visitors must enter a password before they are sent on - for private documents and early previews.' },
  expires: { label: 'Set expiration', icon: CalendarClock, blurb: 'The link stops working after a date and time you choose - ideal for offers and time-limited invitations.' },
  domain: { label: 'Custom domain', icon: Globe, blurb: 'Use your own short domain (like go.yourbrand.com/sale) so every link carries your brand.' },
};

const field = 'w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm focus:border-transparent focus:ring-2 focus:ring-ring';

function qrSvg(text: string) {
  const code = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const n = code.modules.size;
  const modules = Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => Boolean(code.modules.get(y, x))));
  return qrToSvg(modules, { margin: 2, dark: '#111827', light: '#ffffff' });
}

/** Saves the QR code as a 600 px PNG */
function downloadQr(svg: string, name: string) {
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 600;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, 600, 600);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `qr-${name}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }, 'image/png');
  };
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export default function UrlShortener({ example }: WidgetProps) {
  const [url, setUrl] = useState('');
  const [aliasOn, setAliasOn] = useState(false);
  const [alias, setAlias] = useState('');
  const [qrOn, setQrOn] = useState(true);
  const [pro, setPro] = useState<Pro | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Created | null>(null);
  const [recent, setRecent] = useState<Created[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [origin, setOrigin] = useState('');

  useEffect(() => {
    setOrigin(window.location.origin);
    try {
      const saved = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
      if (Array.isArray(saved)) setRecent(saved.slice(0, MAX_RECENT));
    } catch {
      // nothing saved, or storage blocked
    }
  }, []);

  // Examples only fill the form - links are created when the visitor clicks Shorten
  useEffect(() => {
    if (!example) return;
    const o = example.input as { url?: string; alias?: string };
    if (o.url) setUrl(o.url);
    setAliasOn(Boolean(o.alias));
    setAlias(o.alias ?? '');
    setCreated(null);
    setError(null);
  }, [example]);

  const saveRecent = (list: Created[]) => {
    setRecent(list);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(list));
    } catch {
      // storage blocked: the list is just not kept
    }
  };

  const shorten = async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/shorten', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, alias: aliasOn ? alias : '' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Something went wrong - please try again');
      setCreated(data);
      saveRecent([data, ...recent.filter((r) => r.code !== data.code)].slice(0, MAX_RECENT));
    } catch (e) {
      setError(e instanceof TypeError ? 'Could not reach the server - check your connection.' : (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const refreshClicks = async () => {
    const updated = await Promise.all(
      recent.map(async (r) => {
        const res = await fetch(`/api/shorten/${encodeURIComponent(r.code)}`, { cache: 'no-store' }).catch(() => null);
        if (!res?.ok) return r;
        const d = await res.json();
        return { ...r, clicks: d.clicks };
      })
    );
    saveRecent(updated);
  };

  const copy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied((c) => (c === id ? null : c)), 1500);
  };

  const qr = useMemo(() => (created && qrOn ? qrSvg(created.shortUrl) : null), [created, qrOn]);
  const host = origin.replace(/^https?:\/\//, '');

  const chips: { id: string; label: string; icon: React.ElementType; active: boolean; locked?: boolean; onClick: () => void }[] = [
    { id: 'alias', label: 'Custom alias', icon: Link2, active: aliasOn, onClick: () => setAliasOn((v) => !v) },
    { id: 'qr', label: 'QR code', icon: QrCode, active: qrOn, onClick: () => setQrOn((v) => !v) },
    ...(Object.keys(PRO) as Pro[]).map((k) => ({ id: k, label: PRO[k].label, icon: PRO[k].icon, active: pro === k, locked: true, onClick: () => setPro((p) => (p === k ? null : k)) })),
  ];

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (url.trim() && !busy) shorten();
        }}
        className="space-y-4 rounded-2xl border border-input bg-muted/20 p-4 sm:p-6"
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            inputMode="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Paste a long link, e.g. https://example.com/a/very/long/page?ref=newsletter"
            className={cn(field, 'flex-1 py-3 text-base')}
            aria-label="Long URL"
          />
          <button type="submit" disabled={!url.trim() || busy} className="flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Shorten
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5" role="group" aria-label="Link options">
          {chips.map(({ id, label, icon: Icon, active, locked, onClick }) => (
            <button
              key={id}
              type="button"
              onClick={onClick}
              aria-pressed={active}
              className={cn(
                'relative flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-xs font-medium transition-colors',
                active ? 'border-primary bg-primary/5 text-primary' : 'border-input bg-background hover:bg-accent',
                locked && !active && 'text-muted-foreground'
              )}
            >
              {locked && (
                <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                  <Lock className="h-2.5 w-2.5" /> PRO
                </span>
              )}
              <Icon className="h-5 w-5" />
              {label}
            </button>
          ))}
        </div>

        {aliasOn && (
          <label className="block space-y-1 text-sm">
            <span className="font-medium">Custom alias</span>
            <div className="flex items-stretch overflow-hidden rounded-lg border border-input focus-within:ring-2 focus-within:ring-ring">
              <span className="flex items-center bg-muted px-3 text-muted-foreground">{host || 'alltools'}/s/</span>
              <input value={alias} onChange={(e) => setAlias(e.target.value.replace(/\s+/g, '-'))} placeholder="summer-sale" maxLength={30} className="min-w-0 flex-1 bg-background px-3 py-2.5 outline-none" />
            </div>
            <span className="text-xs text-muted-foreground">3-30 letters, numbers, - or _. Leave empty for a random code.</span>
          </label>
        )}

        {pro && (
          <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50/60 p-4 dark:border-amber-900 dark:bg-amber-950/30" role="region" aria-label={`${PRO[pro].label} (Pro)`}>
            <div className="flex items-start justify-between gap-3">
              <p className="flex items-center gap-2 font-semibold">
                <Lock className="h-4 w-4 text-amber-700 dark:text-amber-300" /> {PRO[pro].label} is a Pro feature
              </p>
              <button type="button" onClick={() => setPro(null)} className="rounded p-1 hover:bg-amber-100 dark:hover:bg-amber-900/40" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-sm text-muted-foreground">{PRO[pro].blurb}</p>
            <fieldset disabled className="cursor-not-allowed opacity-60">
              {pro === 'password' && <input type="password" placeholder="Password visitors must enter" className={field} aria-label="Link password (Pro)" />}
              {pro === 'expires' && <input type="datetime-local" className={field} aria-label="Expiry date (Pro)" />}
              {pro === 'domain' && (
                <select className={field} aria-label="Custom domain (Pro)">
                  <option>go.yourbrand.com</option>
                </select>
              )}
            </fieldset>
            <p className="text-sm">
              AllTools Pro is coming soon.{' '}
              <Link href="/contact?topic=feedback&tool=url-shortener" className="font-medium text-primary hover:underline">
                Tell us you are interested
              </Link>{' '}
              and we will let you know when it launches.
            </p>
          </div>
        )}
      </form>

      {error && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      {created && (
        <section className="flex flex-col gap-5 rounded-2xl border border-primary/30 bg-primary/5 p-5 sm:flex-row sm:items-center" aria-label="Your short link">
          <div className="min-w-0 flex-1 space-y-3">
            <p className="text-sm text-muted-foreground">Your short link is ready</p>
            <a href={created.shortUrl} target="_blank" rel="noopener noreferrer" className="block break-all text-2xl font-bold text-primary hover:underline">
              {created.shortUrl.replace(/^https?:\/\//, '')}
            </a>
            <p className="truncate text-sm text-muted-foreground" title={created.url}>
              → {created.url}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => copy('main', created.shortUrl)} className="flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover">
                {copied === 'main' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied === 'main' ? 'Copied!' : 'Copy link'}
              </button>
              <a href={created.shortUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 rounded-lg border border-input bg-background px-4 py-2 text-sm hover:bg-accent">
                <ExternalLink className="h-4 w-4" /> Open
              </a>
              {qr && (
                <button type="button" onClick={() => downloadQr(qr, created.code)} className="flex items-center gap-1.5 rounded-lg border border-input bg-background px-4 py-2 text-sm hover:bg-accent">
                  <Download className="h-4 w-4" /> QR code (PNG)
                </button>
              )}
            </div>
          </div>
          {qr && (
            // eslint-disable-next-line @next/next/no-img-element -- generated SVG
            <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qr)}`} alt={`QR code for ${created.shortUrl}`} className="h-40 w-40 shrink-0 self-center rounded-lg border border-input bg-white" />
          )}
        </section>
      )}

      {recent.length > 0 && (
        <section className="space-y-2" aria-label="Your recent links">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-muted-foreground">Your recent links (saved in this browser)</h3>
            <div className="flex gap-2">
              <button type="button" onClick={refreshClicks} className="flex items-center gap-1 rounded-md border border-input px-2.5 py-1 text-xs hover:bg-accent">
                <RefreshCw className="h-3.5 w-3.5" /> Update clicks
              </button>
              <button type="button" onClick={() => confirm('Remove the list from this browser? The links keep working.') && saveRecent([])} className="flex items-center gap-1 rounded-md border border-input px-2.5 py-1 text-xs hover:bg-accent">
                <Trash2 className="h-3.5 w-3.5" /> Clear list
              </button>
            </div>
          </div>
          <ul className="divide-y divide-border rounded-lg border border-input">
            {recent.map((r) => (
              <li key={r.code} className="flex items-center gap-3 px-3 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <a href={r.shortUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">
                    {r.shortUrl.replace(/^https?:\/\//, '')}
                  </a>
                  <p className="truncate text-xs text-muted-foreground" title={r.url}>
                    {r.url}
                  </p>
                </div>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{r.clicks !== undefined ? `${r.clicks.toLocaleString('en-US')} clicks` : ''}</span>
                <button type="button" onClick={() => copy(r.code, r.shortUrl)} className="rounded p-1.5 hover:bg-accent" aria-label={`Copy ${r.shortUrl}`}>
                  {copied === r.code ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
