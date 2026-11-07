'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Bug, CheckCircle2, Flag, HelpCircle, Lightbulb, Loader2, MessageCircle, MoreHorizontal, Send } from 'lucide-react';
import { CONTACT_MESSAGE_MAX, CONTACT_TOPICS, ContactSchema, type ContactTopic } from '@/lib/contact';
import { cn } from '@/lib/utils';

export interface ToolOption {
  slug: string;
  name: string;
  category: string;
}

const TOPIC_ICONS: Record<ContactTopic, typeof Bug> = {
  general: HelpCircle,
  bug: Bug,
  'tool-request': Lightbulb,
  feedback: MessageCircle,
  'report-link': Flag,
  other: MoreHorizontal,
};

const PLACEHOLDERS: Record<ContactTopic, string> = {
  general: 'How can we help?',
  bug: 'What did you enter, what did you expect, and what happened instead? Include your browser if you can.',
  'tool-request': 'Which tool would you like to see, and what would you use it for?',
  feedback: 'What works well, and what could be better?',
  'report-link': 'Paste the short link (e.g. …/s/abc1234) and tell us why it is harmful - spam, phishing, malware or something else.',
  other: 'Your message',
};

// Topics where it helps to know which tool the message is about
const TOOL_TOPICS: ContactTopic[] = ['bug', 'feedback'];
const DRAFT_KEY = 'alltools:contact-draft';

type Fields = { name: string; email: string; topic: ContactTopic; toolSlug: string; message: string; website: string };
type Errors = Partial<Record<keyof Fields, string>>;

const fieldClass =
  'w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent aria-[invalid=true]:border-destructive';

export function ContactForm({ tools, initialTopic, initialTool }: { tools: ToolOption[]; initialTopic?: ContactTopic; initialTool?: string }) {
  const [fields, setFields] = useState<Fields>({
    name: '',
    email: '',
    topic: initialTopic ?? 'general',
    toolSlug: initialTool ?? '',
    message: '',
    website: '',
  });
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [serverError, setServerError] = useState<string | null>(null);

  // Restore an unsent draft (the topic and tool from the link win)
  useEffect(() => {
    try {
      const draft = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null');
      if (draft) setFields((f) => ({ ...f, name: draft.name || '', email: draft.email || '', message: draft.message || '' }));
    } catch {
      // storage unavailable
    }
  }, []);

  useEffect(() => {
    if (status === 'sent') return;
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ name: fields.name, email: fields.email, message: fields.message }));
    } catch {
      // storage unavailable
    }
  }, [fields.name, fields.email, fields.message, status]);

  const set = <K extends keyof Fields>(key: K, value: Fields[K]) => {
    setFields((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const showTool = TOOL_TOPICS.includes(fields.topic);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const payload = { ...fields, toolSlug: showTool ? fields.toolSlug : '' };
    const parsed = ContactSchema.safeParse(payload);
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof Fields;
        next[key] ??= issue.message;
      }
      setErrors(next);
      document.getElementById(`contact-${Object.keys(next)[0]}`)?.focus();
      return;
    }

    setStatus('sending');
    try {
      const res = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (body.field) setErrors({ [body.field]: body.error });
        setServerError(body.error || 'Something went wrong. Please try again.');
        setStatus('idle');
        return;
      }
      setStatus('sent');
      try {
        sessionStorage.removeItem(DRAFT_KEY);
      } catch {
        // storage unavailable
      }
    } catch {
      setServerError('Could not reach the server. Check your connection and try again.');
      setStatus('idle');
    }
  };

  if (status === 'sent') {
    return (
      <div className="py-10 text-center" role="status">
        <CheckCircle2 className="mx-auto h-12 w-12 text-green-600" />
        <h2 className="mt-4 text-2xl font-semibold">Thanks, {fields.name.trim().split(/\s+/)[0]}!</h2>
        <p className="mt-2 text-muted-foreground">
          Your message has been sent. If it needs a reply, we&apos;ll write back to <strong className="text-foreground">{fields.email.trim()}</strong>.
        </p>
        <button
          type="button"
          onClick={() => {
            setFields((f) => ({ ...f, message: '', toolSlug: '' }));
            setStatus('idle');
          }}
          className="mt-6 rounded-full border border-input px-4 py-2 text-sm font-medium hover:bg-accent"
        >
          Send another message
        </button>
      </div>
    );
  }

  const remaining = CONTACT_MESSAGE_MAX - fields.message.length;

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <fieldset>
        <legend className="mb-3 text-sm font-medium">What is it about?</legend>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {CONTACT_TOPICS.map((t) => {
            const Icon = TOPIC_ICONS[t.value];
            const active = fields.topic === t.value;
            return (
              <label
                key={t.value}
                className={cn(
                  'flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border p-3 last:col-span-2 sm:last:col-span-1 text-center text-xs font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
                  active ? 'border-primary bg-primary/5 text-primary' : 'border-input text-muted-foreground hover:border-primary/40 hover:text-foreground'
                )}
              >
                <input type="radio" name="topic" value={t.value} checked={active} onChange={() => set('topic', t.value)} className="sr-only" />
                <Icon className="h-5 w-5" aria-hidden />
                {t.label}
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field id="contact-name" label="Your name" error={errors.name}>
          <input id="contact-name" type="text" autoComplete="name" maxLength={100} value={fields.name} onChange={(e) => set('name', e.target.value)} className={fieldClass} aria-invalid={!!errors.name} aria-describedby={errors.name ? 'contact-name-error' : undefined} />
        </Field>
        <Field id="contact-email" label="Email address" error={errors.email}>
          <input id="contact-email" type="email" autoComplete="email" maxLength={200} value={fields.email} onChange={(e) => set('email', e.target.value)} className={fieldClass} aria-invalid={!!errors.email} aria-describedby={errors.email ? 'contact-email-error' : undefined} />
        </Field>
      </div>

      {showTool && (
        <Field id="contact-toolSlug" label="Which tool?" hint="Optional" error={errors.toolSlug}>
          <select id="contact-toolSlug" value={fields.toolSlug} onChange={(e) => set('toolSlug', e.target.value)} className={fieldClass}>
            <option value="">Not about a specific tool</option>
            {groupByCategory(tools).map(([category, list]) => (
              <optgroup key={category} label={category}>
                {list.map((t) => (
                  <option key={t.slug} value={t.slug}>
                    {t.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </Field>
      )}

      <Field id="contact-message" label="Message" error={errors.message}>
        <textarea
          id="contact-message"
          rows={7}
          maxLength={CONTACT_MESSAGE_MAX}
          value={fields.message}
          onChange={(e) => set('message', e.target.value)}
          placeholder={PLACEHOLDERS[fields.topic]}
          className={cn(fieldClass, 'resize-y min-h-[140px]')}
          aria-invalid={!!errors.message}
          aria-describedby={errors.message ? 'contact-message-error contact-message-count' : 'contact-message-count'}
        />
        <p id="contact-message-count" className={cn('mt-1 text-right text-xs', remaining < 200 ? 'text-amber-600' : 'text-muted-foreground')}>
          {remaining.toLocaleString()} characters left
        </p>
      </Field>

      {/* Honeypot: hidden from people and screen readers */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Website
          <input type="text" tabIndex={-1} autoComplete="off" value={fields.website} onChange={(e) => set('website', e.target.value)} />
        </label>
      </div>

      {serverError && (
        <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive" role="alert">
          {serverError}
        </p>
      )}

      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          We only use your details to reply. See our <Link href="/privacy" className="text-primary hover:underline">privacy policy</Link>.
        </p>
        <button
          type="submit"
          disabled={status === 'sending'}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-70"
        >
          {status === 'sending' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          {status === 'sending' ? 'Sending…' : 'Send message'}
        </button>
      </div>
    </form>
  );
}

function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 flex items-baseline justify-between text-sm font-medium">
        {label}
        {hint && <span className="text-xs font-normal text-muted-foreground">{hint}</span>}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function groupByCategory(tools: ToolOption[]) {
  const groups = new Map<string, ToolOption[]>();
  for (const t of tools) groups.set(t.category, [...(groups.get(t.category) ?? []), t]);
  return [...groups];
}
