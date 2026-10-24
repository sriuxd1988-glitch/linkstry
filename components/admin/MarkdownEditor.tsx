'use client';

import { useMemo, useRef, useState } from 'react';
import { Bold, Code, Heading2, Heading3, ImageIcon, Italic, Link2, List, ListOrdered, Quote } from 'lucide-react';
import { renderMarkdown } from '@/lib/markdown';
import { cn } from '@/lib/utils';
import { Segmented } from './ui';

type Mode = 'write' | 'split' | 'preview';

/** Wraps the selection (or inserts a placeholder) and keeps the cursor on the new text */
function applyFormat(el: HTMLTextAreaElement, value: string, kind: string): { text: string; start: number; end: number } {
  const { selectionStart: s, selectionEnd: e } = el;
  const sel = value.slice(s, e);
  const lineStart = value.lastIndexOf('\n', s - 1) + 1;
  const wrap = (before: string, after: string, placeholder: string) => {
    const inner = sel || placeholder;
    return { text: value.slice(0, s) + before + inner + after + value.slice(e), start: s + before.length, end: s + before.length + inner.length };
  };
  const prefix = (p: string) => {
    const lines = (sel || 'Text').split('\n').map((l, i) => (typeof p === 'string' && p === '1. ' ? `${i + 1}. ` : p) + l);
    const block = lines.join('\n');
    const at = sel ? s : lineStart;
    const replaceEnd = sel ? e : lineStart;
    return { text: value.slice(0, at) + block + (sel ? '' : '\n') + value.slice(replaceEnd), start: at, end: at + block.length };
  };
  switch (kind) {
    case 'bold':
      return wrap('**', '**', 'bold text');
    case 'italic':
      return wrap('_', '_', 'italic text');
    case 'code':
      return sel.includes('\n') ? wrap('```\n', '\n```', 'code') : wrap('`', '`', 'code');
    case 'link':
      return wrap('[', '](https://)', 'link text');
    case 'image':
      return wrap('![', '](https://)', 'description of the image');
    case 'h2':
      return prefix('## ');
    case 'h3':
      return prefix('### ');
    case 'ul':
      return prefix('- ');
    case 'ol':
      return prefix('1. ');
    case 'quote':
      return prefix('> ');
    default:
      return { text: value, start: s, end: e };
  }
}

const TOOLS = [
  { kind: 'h2', icon: Heading2, label: 'Section heading' },
  { kind: 'h3', icon: Heading3, label: 'Small heading' },
  { kind: 'bold', icon: Bold, label: 'Bold' },
  { kind: 'italic', icon: Italic, label: 'Italic' },
  { kind: 'link', icon: Link2, label: 'Link' },
  { kind: 'ul', icon: List, label: 'Bullet list' },
  { kind: 'ol', icon: ListOrdered, label: 'Numbered list' },
  { kind: 'quote', icon: Quote, label: 'Quote' },
  { kind: 'code', icon: Code, label: 'Code' },
  { kind: 'image', icon: ImageIcon, label: 'Image from a link' },
] as const;

/**
 * A Markdown editor with a formatting toolbar and a live preview that looks like the published page.
 * `previewClass` styles the preview the same way the site styles the text.
 */
export function MarkdownEditor({ id, value, onChange, previewClass, rows = 18, placeholder }: { id: string; value: string; onChange: (v: string) => void; previewClass: string; rows?: number; placeholder?: string }) {
  const [mode, setMode] = useState<Mode>('split');
  const ref = useRef<HTMLTextAreaElement>(null);
  const html = useMemo(() => (mode === 'write' ? '' : renderMarkdown(value)), [value, mode]);
  const words = value.split(/\s+/).filter(Boolean).length;

  const format = (kind: string) => {
    const el = ref.current;
    if (!el) return;
    const next = applyFormat(el, value, kind);
    onChange(next.text);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(next.start, next.end);
    });
  };

  return (
    <div className="overflow-hidden rounded-lg border border-input">
      <div className="flex flex-wrap items-center gap-1 border-b border-border bg-muted/40 px-2 py-1.5">
        {mode !== 'preview' &&
          TOOLS.map((t) => (
            <button key={t.kind} type="button" onClick={() => format(t.kind)} title={t.label} aria-label={t.label} className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
              <t.icon className="h-4 w-4" />
            </button>
          ))}
        <span className="ml-auto flex items-center gap-3">
          <span className="text-xs text-muted-foreground">{words} words</span>
          <Segmented
            label="Editor view"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'write', label: 'Write' },
              { value: 'split', label: 'Split' },
              { value: 'preview', label: 'Preview' },
            ]}
          />
        </span>
      </div>
      <div className={cn('grid', mode === 'split' && 'lg:grid-cols-2')}>
        {mode !== 'preview' && (
          <textarea
            id={id}
            ref={ref}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            rows={rows}
            placeholder={placeholder}
            spellCheck
            className="w-full resize-y bg-background p-3 font-mono text-sm leading-relaxed focus:outline-none"
            onKeyDown={(e) => {
              if (!(e.metaKey || e.ctrlKey)) return;
              const k = e.key.toLowerCase();
              if (k === 'b' || k === 'i' || k === 'k') {
                e.preventDefault();
                format(k === 'b' ? 'bold' : k === 'i' ? 'italic' : 'link');
              }
            }}
          />
        )}
        {mode !== 'write' && (
          <div
            className={cn('max-h-[640px] min-h-[200px] overflow-y-auto border-border bg-background p-4', mode === 'split' && 'border-t lg:border-l lg:border-t-0', previewClass)}
            aria-label="Preview"
            // Same safe renderer as the live site
            dangerouslySetInnerHTML={{ __html: html || '<p style="opacity:.6">Nothing to preview yet.</p>' }}
          />
        )}
      </div>
      <p className="border-t border-border bg-muted/30 px-3 py-1.5 text-xs text-muted-foreground">
        Markdown: ## heading, **bold**, _italic_, [link](https://…), - list. Ctrl/⌘ + B, I and K work too.
      </p>
    </div>
  );
}

/** Text styles matching the public pages, for previews */
export const PAGE_PREVIEW_CLASS =
  'space-y-4 text-foreground/90 leading-relaxed [&_a]:text-primary [&_a:hover]:underline [&_blockquote]:border-l-4 [&_blockquote]:border-primary/40 [&_blockquote]:pl-4 [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_h1]:text-3xl [&_h1]:font-bold [&_h2]:mb-3 [&_h2]:mt-8 [&_h2]:text-2xl [&_h2]:font-semibold [&_h3]:mt-6 [&_h3]:text-xl [&_h3]:font-semibold [&_img]:rounded-lg [&_li]:my-1 [&_ol]:list-decimal [&_ol]:pl-6 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-muted [&_pre]:p-3 [&_table]:w-full [&_td]:border [&_td]:border-border [&_td]:p-2 [&_th]:border [&_th]:border-border [&_th]:p-2 [&_ul]:list-disc [&_ul]:pl-6';
