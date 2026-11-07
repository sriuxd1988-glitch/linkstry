'use client';

import { useState } from 'react';
import { Eye, Flame, Loader2 } from 'lucide-react';
import { CopyButton } from './CopyButton';

/**
 * Burn-after-reading pastes are fetched only when the reader clicks, so link previews
 * (Slack, WhatsApp, email scanners) cannot use up the single view.
 */
export function RevealPaste({ id }: { id: string }) {
  const [content, setContent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const reveal = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/paste/${id}`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not open this paste.');
      setContent(data.content);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  if (error) return <p className="p-4 rounded-lg bg-destructive/10 text-destructive">{error}</p>;
  if (content === null) {
    return (
      <div className="p-6 rounded-lg border border-amber-500/50 bg-amber-500/10 space-y-3">
        <p className="flex items-center gap-2 font-medium">
          <Flame className="h-5 w-5 text-amber-600" /> This paste will be deleted as soon as you open it.
        </p>
        <p className="text-sm text-muted-foreground">Make sure you are ready to copy or save it - it cannot be opened again.</p>
        <button
          onClick={reveal}
          disabled={loading}
          className="px-5 py-2 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover disabled:opacity-50 flex items-center gap-2"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}
          Show and delete
        </button>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-amber-700 dark:text-amber-300 dark:text-amber-400 flex items-center gap-1.5">
          <Flame className="h-4 w-4" /> Deleted from our server - copy it now if you need it.
        </span>
        <CopyButton text={content} />
      </div>
      <pre className="p-4 border border-input bg-muted/50 rounded-lg font-mono text-sm overflow-auto whitespace-pre-wrap break-words max-h-[70vh]">{content}</pre>
    </div>
  );
}
