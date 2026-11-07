'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Ban, CheckCircle2, ExternalLink, Trash2 } from 'lucide-react';

interface ShortLinkRow {
  id: string;
  url: string;
  clicks: number;
  disabled: boolean;
  created: string;
}

export function LinkList({ links }: { links: ShortLinkRow[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const act = async (id: string, init: RequestInit) => {
    setBusy(id);
    setError(null);
    const res = await fetch(`/api/admin/links/${encodeURIComponent(id)}`, { ...init, headers: { 'Content-Type': 'application/json' } });
    setBusy(null);
    if (!res.ok) setError((await res.json().catch(() => ({}))).error || 'Action failed');
    router.refresh();
  };

  if (!links.length) {
    return <div className="border border-dashed border-input rounded-lg p-10 text-center text-muted-foreground">No short links here.</div>;
  }

  return (
    <div className="space-y-2">
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      <div className="overflow-x-auto border border-input rounded-lg">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="px-3 py-2 font-medium">Short link</th>
              <th className="px-3 py-2 font-medium">Destination</th>
              <th className="px-3 py-2 font-medium text-right">Clicks</th>
              <th className="px-3 py-2 font-medium">Created</th>
              <th className="px-3 py-2 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {links.map((l) => (
              <tr key={l.id} className={`border-t border-input ${busy === l.id ? 'opacity-60' : ''} ${l.disabled ? 'bg-destructive/5' : ''}`}>
                <td className="px-3 py-2 font-mono whitespace-nowrap">
                  /s/{l.id}
                  {l.disabled && <span className="ml-2 rounded-full bg-destructive/15 px-2 py-0.5 font-sans text-xs text-destructive">Disabled</span>}
                </td>
                <td className="px-3 py-2 min-w-[280px] max-w-[480px]">
                  <a href={l.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 break-all text-muted-foreground hover:text-foreground">
                    {l.url} <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{l.clicks.toLocaleString('en-US')}</td>
                <td className="px-3 py-2 whitespace-nowrap text-muted-foreground">{l.created}</td>
                <td className="px-3 py-2">
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      disabled={busy === l.id}
                      onClick={() => act(l.id, { method: 'PATCH', body: JSON.stringify({ disabled: !l.disabled }) })}
                      className="inline-flex items-center gap-1 rounded-full border border-input px-2 py-1 hover:bg-accent"
                    >
                      {l.disabled ? <CheckCircle2 className="h-4 w-4" /> : <Ban className="h-4 w-4" />} {l.disabled ? 'Enable' : 'Disable'}
                    </button>
                    <button
                      type="button"
                      disabled={busy === l.id}
                      onClick={() => confirm(`Delete /s/${l.id}? Anyone using it will get a "not found" page.`) && act(l.id, { method: 'DELETE' })}
                      className="rounded-md border border-input p-1.5 text-destructive hover:bg-destructive/10"
                      aria-label={`Delete /s/${l.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
