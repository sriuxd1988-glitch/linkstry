'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Archive, ArchiveRestore, Mail, MailOpen, Trash2 } from 'lucide-react';
import { topicLabel } from '@/lib/contact';

interface Message {
  id: string;
  name: string;
  email: string;
  topic: string;
  toolSlug: string | null;
  message: string;
  status: string;
  createdAt: string;
  createdLabel: string;
}

export function MessageList({ messages }: { messages: Message[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const act = async (id: string, init: RequestInit) => {
    setBusy(id);
    setError(null);
    const res = await fetch(`/api/admin/messages/${id}`, { ...init, headers: { 'Content-Type': 'application/json' } });
    setBusy(null);
    if (!res.ok) setError((await res.json().catch(() => ({}))).error || 'Action failed');
    router.refresh();
  };
  const setStatus = (id: string, status: string) => act(id, { method: 'PATCH', body: JSON.stringify({ status }) });
  const remove = (m: Message) => {
    if (confirm(`Delete the message from ${m.name}? This cannot be undone.`)) act(m.id, { method: 'DELETE' });
  };

  if (!messages.length) {
    return <div className="border border-dashed border-input rounded-lg p-10 text-center text-muted-foreground">No messages here.</div>;
  }

  return (
    <div className="space-y-3">
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      {messages.map((m) => {
        const unread = m.status === 'new';
        return (
          <article key={m.id} className={`border rounded-lg p-4 ${unread ? 'border-primary/40 bg-primary/5' : 'border-input'} ${busy === m.id ? 'opacity-60' : ''}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {unread && <span className="h-2 w-2 rounded-full bg-primary" aria-label="Unread" />}
                  <span className="font-semibold">{m.name}</span>
                  <a href={`mailto:${m.email}`} className="text-sm text-primary hover:underline break-all">{m.email}</a>
                </div>
                <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                  <span className="px-2 py-0.5 rounded-full bg-muted">{topicLabel(m.topic)}</span>
                  {m.toolSlug && (
                    <Link href={`/tools/${m.toolSlug}`} className="px-2 py-0.5 rounded-full bg-muted hover:text-foreground" target="_blank">
                      Tool: {m.toolSlug}
                    </Link>
                  )}
                  <time dateTime={m.createdAt}>{m.createdLabel}</time>
                </div>
              </div>
              <div className="flex gap-1">
                <IconButton label={unread ? 'Mark as read' : 'Mark as unread'} onClick={() => setStatus(m.id, unread ? 'read' : 'new')} disabled={busy === m.id}>
                  {unread ? <MailOpen className="h-4 w-4" /> : <Mail className="h-4 w-4" />}
                </IconButton>
                {m.status === 'archived' ? (
                  <IconButton label="Move to inbox" onClick={() => setStatus(m.id, 'read')} disabled={busy === m.id}>
                    <ArchiveRestore className="h-4 w-4" />
                  </IconButton>
                ) : (
                  <IconButton label="Archive" onClick={() => setStatus(m.id, 'archived')} disabled={busy === m.id}>
                    <Archive className="h-4 w-4" />
                  </IconButton>
                )}
                <IconButton label="Delete" onClick={() => remove(m)} disabled={busy === m.id}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </IconButton>
              </div>
            </div>
            <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed">{m.message}</p>
            <a
              href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${topicLabel(m.topic)}`)}`}
              onClick={() => unread && setStatus(m.id, 'read')}
              className="mt-3 inline-block text-sm text-primary hover:underline"
            >
              Reply by email
            </a>
          </article>
        );
      })}
    </div>
  );
}

function IconButton({ label, children, ...props }: { label: string; children: React.ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" title={label} aria-label={label} className="p-2 rounded hover:bg-accent disabled:opacity-50" {...props}>
      {children}
    </button>
  );
}
