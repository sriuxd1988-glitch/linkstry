'use client';

import { useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy, ExternalLink, Flame, Loader2, Plus, Share2 } from 'lucide-react';

const MAX_BYTES = 512 * 1024;

// Patterns that suggest the text contains a secret that should not go into a shareable link
const SECRET_PATTERNS: [RegExp, string][] = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'an AWS access key'],
  [/\b(sk|rk)_live_[0-9a-zA-Z]{16,}/, 'a Stripe live key'],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}/, 'a GitHub token'],
  [/\bxox[abpr]-[A-Za-z0-9-]{10,}/, 'a Slack token'],
  [/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/, 'a JWT access token'],
  [/\b(password|passwd|pwd|secret|api[_-]?key)\s*[:=]\s*\S{4,}/i, 'a password or API key'],
];

export default function PasteShare() {
  const [content, setContent] = useState('');
  const [expiresIn, setExpiresIn] = useState('7d');
  const [burnAfterRead, setBurnAfterRead] = useState(false);
  const [link, setLink] = useState<{ url: string; expiresAt: string; burn: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const bytes = useMemo(() => new TextEncoder().encode(content).length, [content]);
  const tooBig = bytes > MAX_BYTES;
  const secret = useMemo(() => SECRET_PATTERNS.find(([re]) => re.test(content))?.[1], [content]);

  const create = async () => {
    if (!content.trim() || tooBig || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/paste', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, expiresIn, burnAfterRead }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.path) throw new Error(data.error || 'Could not create the paste. Please try again.');
      setLink({ url: new URL(data.path, window.location.origin).toString(), expiresAt: data.expiresAt, burn: Boolean(data.burnAfterRead) });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setContent('');
    setLink(null);
    setError(null);
  };

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center justify-between mb-2">
          <label htmlFor="paste-content" className="block text-sm font-medium text-muted-foreground">
            Text to share
          </label>
          <span className={`text-xs tabular-nums ${tooBig ? 'text-destructive font-medium' : 'text-muted-foreground'}`}>
            {bytes < 1024 ? `${bytes} bytes` : `${(bytes / 1024).toFixed(1)} KB`} of 512 KB
          </span>
        </div>
        <textarea
          id="paste-content"
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            setLink(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) create();
          }}
          placeholder="Paste text or code here..."
          className="w-full min-h-[300px] p-4 border border-input bg-background rounded-lg font-mono text-sm resize-y"
        />
      </div>
      {secret && (
        <p className="flex items-start gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/40 text-sm">
          <AlertTriangle className="h-4 w-4 mt-0.5 text-amber-600 shrink-0" />
          This looks like it contains {secret}. Anyone with the link can read it - consider removing it, or at least use
          &quot;Delete after the first view&quot; and a short expiry.
        </p>
      )}
      <div className="flex flex-wrap items-end gap-4">
        <label>
          <span className="block text-sm font-medium text-muted-foreground mb-1">Delete after</span>
          <select value={expiresIn} onChange={(e) => setExpiresIn(e.target.value)} className="px-3 py-2 border border-input bg-background rounded-lg">
            <option value="1h">1 hour</option>
            <option value="1d">1 day</option>
            <option value="7d">7 days</option>
            <option value="30d">30 days</option>
          </select>
        </label>
        <label className="flex items-center gap-2 py-2 text-sm">
          <input type="checkbox" checked={burnAfterRead} onChange={(e) => setBurnAfterRead(e.target.checked)} />
          <Flame className="h-4 w-4 text-amber-600" /> Delete after the first view
        </label>
        <button
          onClick={create}
          disabled={!content.trim() || tooBig || loading}
          className="px-5 py-2 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover disabled:opacity-50 flex items-center gap-2"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />}
          Create share link
        </button>
      </div>
      <p className="text-xs text-muted-foreground">
        Anyone with the link can read the text. Links are not listed or indexed by search engines. Ctrl/⌘ + Enter creates the link.
      </p>
      {error && <p className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</p>}
      {link && (
        <div className="space-y-2 p-3 rounded-lg border border-primary/50 bg-primary/5">
          <div className="flex items-center gap-2">
            <a href={link.url} target="_blank" rel="noopener noreferrer" className="flex-1 font-mono text-sm text-primary break-all hover:underline">
              {link.url}
            </a>
            <button
              onClick={() => {
                navigator.clipboard.writeText(link.url);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="p-2 rounded hover:bg-accent"
              aria-label="Copy link"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            </button>
            <a href={link.url} target="_blank" rel="noopener noreferrer" className="p-2 rounded hover:bg-accent" aria-label="Open link">
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
          <p className="text-xs text-muted-foreground">
            {link.burn ? 'Deleted after the first view, or ' : 'Deleted '}
            on {new Date(link.expiresAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}.
            {link.burn && ' Opening it yourself will use up the view.'}
          </p>
          <button onClick={reset} className="text-sm text-primary hover:underline flex items-center gap-1">
            <Plus className="h-3.5 w-3.5" /> New paste
          </button>
        </div>
      )}
    </div>
  );
}
