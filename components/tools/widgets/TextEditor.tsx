'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bold,
  Download,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Pilcrow,
  Printer,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Underline,
  Undo2,
} from 'lucide-react';
import { htmlToMarkdown } from '@/lib/html-to-markdown';
import { cn } from '@/lib/utils';
import type { WidgetProps } from './index';

const STORE_KEY = 'alltools:text-editor';

// Styles for the editable area and for exported/printed documents
const EDITOR_CLASS =
  'min-h-[420px] rounded-b-lg border border-t-0 border-input bg-background p-5 leading-relaxed outline-none focus:ring-2 focus:ring-ring ' +
  '[&_h1]:mb-3 [&_h1]:mt-5 [&_h1]:text-3xl [&_h1]:font-bold [&_h2]:mb-2 [&_h2]:mt-4 [&_h2]:text-2xl [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:mt-3 [&_h3]:text-xl [&_h3]:font-semibold ' +
  '[&_p]:my-2 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_blockquote]:my-3 [&_blockquote]:border-l-4 [&_blockquote]:border-primary/40 [&_blockquote]:pl-4 [&_blockquote]:italic ' +
  '[&_a]:text-primary [&_a]:underline [&_:first-child]:mt-0 empty:before:text-muted-foreground empty:before:content-[attr(data-placeholder)]';
const DOC_CSS =
  'body{font-family:Georgia,serif;max-width:720px;margin:40px auto;padding:0 20px;line-height:1.6;color:#111}h1,h2,h3{font-family:Arial,sans-serif;line-height:1.25}blockquote{border-left:4px solid #ccc;margin:1em 0;padding-left:1em;color:#444;font-style:italic}a{color:#2563eb}';

function countStats(text: string) {
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  return { words, chars: text.replace(/\n/g, '').length, minutes: Math.max(1, Math.round(words / 230)) };
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function TextEditor({ example }: WidgetProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [stats, setStats] = useState({ words: 0, chars: 0, minutes: 1 });
  const [saved, setSaved] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [plainPaste, setPlainPaste] = useState(false);
  const [fileName, setFileName] = useState('document');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const refresh = useCallback(() => {
    if (!ref.current) return;
    setStats(countStats(ref.current.innerText));
    setSaved('saving');
    clearTimeout(timer.current);
    // Autosave shortly after typing stops
    timer.current = setTimeout(() => {
      try {
        localStorage.setItem(STORE_KEY, ref.current?.innerHTML ?? '');
        setSaved('saved');
      } catch {
        setSaved('idle');
      }
    }, 600);
  }, []);

  useEffect(() => {
    try {
      const html = localStorage.getItem(STORE_KEY);
      if (html && ref.current) ref.current.innerHTML = html;
    } catch {
      // storage blocked: start empty
    }
    if (ref.current) setStats(countStats(ref.current.innerText));
  }, []);

  useEffect(() => {
    if (typeof example?.input.html === 'string' && ref.current) {
      ref.current.innerHTML = example.input.html;
      refresh();
    }
  }, [example, refresh]);

  const exec = (command: string, value?: string) => {
    ref.current?.focus();
    document.execCommand(command, false, value);
    refresh();
  };

  const tools: { icon: React.ElementType; label: string; run: () => void }[][] = [
    [
      { icon: Undo2, label: 'Undo', run: () => exec('undo') },
      { icon: Redo2, label: 'Redo', run: () => exec('redo') },
    ],
    [
      { icon: Heading1, label: 'Heading 1', run: () => exec('formatBlock', 'h1') },
      { icon: Heading2, label: 'Heading 2', run: () => exec('formatBlock', 'h2') },
      { icon: Heading3, label: 'Heading 3', run: () => exec('formatBlock', 'h3') },
      { icon: Pilcrow, label: 'Normal paragraph', run: () => exec('formatBlock', 'p') },
    ],
    [
      { icon: Bold, label: 'Bold (Ctrl+B)', run: () => exec('bold') },
      { icon: Italic, label: 'Italic (Ctrl+I)', run: () => exec('italic') },
      { icon: Underline, label: 'Underline (Ctrl+U)', run: () => exec('underline') },
      { icon: Strikethrough, label: 'Strikethrough', run: () => exec('strikeThrough') },
    ],
    [
      { icon: List, label: 'Bulleted list', run: () => exec('insertUnorderedList') },
      { icon: ListOrdered, label: 'Numbered list', run: () => exec('insertOrderedList') },
      { icon: Quote, label: 'Quote', run: () => exec('formatBlock', 'blockquote') },
      {
        icon: Link2,
        label: 'Link',
        run: () => {
          const url = window.prompt('Link address (https://…)');
          if (url && /^(https?:|mailto:)/i.test(url.trim())) exec('createLink', url.trim());
        },
      },
      { icon: RemoveFormatting, label: 'Clear formatting', run: () => exec('removeFormat') },
    ],
  ];

  const html = () => ref.current?.innerHTML ?? '';
  const text = () => ref.current?.innerText ?? '';
  const fullDoc = () => `<!doctype html>\n<html><head><meta charset="utf-8"><title>${fileName}</title><style>${DOC_CSS}</style></head><body>\n${html()}\n</body></html>`;
  const base = fileName.trim().replace(/[\\/:*?"<>|]+/g, '-') || 'document';

  const exports: { label: string; run: () => void }[] = [
    { label: 'Text (.txt)', run: () => save(new Blob([text()], { type: 'text/plain;charset=utf-8' }), `${base}.txt`) },
    { label: 'Word (.doc)', run: () => save(new Blob(['\ufeff', fullDoc()], { type: 'application/msword' }), `${base}.doc`) },
    { label: 'Web page (.html)', run: () => save(new Blob([fullDoc()], { type: 'text/html;charset=utf-8' }), `${base}.html`) },
    { label: 'Markdown (.md)', run: () => ref.current && save(new Blob([htmlToMarkdown(ref.current)], { type: 'text/markdown;charset=utf-8' }), `${base}.md`) },
  ];

  const print = () => {
    // Print just the document from a hidden frame (the browser offers "Save as PDF")
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0;left:-9999px';
    frame.srcdoc = fullDoc();
    frame.onload = () => {
      frame.contentWindow?.print();
      setTimeout(() => frame.remove(), 1000);
    };
    document.body.appendChild(frame);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">File name</span>
          <input value={fileName} onChange={(e) => setFileName(e.target.value)} className="w-44 rounded-md border border-input bg-background px-2 py-1 text-sm" />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={plainPaste} onChange={(e) => setPlainPaste(e.target.checked)} /> Paste as plain text
        </label>
      </div>

      <div>
        <div className="sticky top-14 z-10 flex flex-wrap gap-1 rounded-t-lg border border-input bg-muted/60 p-1.5 backdrop-blur" role="toolbar" aria-label="Formatting">
          {tools.map((group, g) => (
            <div key={g} className={cn('flex gap-0.5', g > 0 && 'border-l border-input pl-1')}>
              {group.map(({ icon: Icon, label, run }) => (
                <button
                  key={label}
                  type="button"
                  // Keep the text selection while clicking the toolbar
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={run}
                  title={label}
                  aria-label={label}
                  className="rounded p-1.5 hover:bg-background"
                >
                  <Icon className="h-4 w-4" />
                </button>
              ))}
            </div>
          ))}
        </div>
        <div
          ref={ref}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Document"
          data-placeholder="Start typing, or paste text from anywhere…"
          spellCheck
          onInput={refresh}
          onPaste={(e) => {
            if (!plainPaste) return;
            e.preventDefault();
            document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
          }}
          className={EDITOR_CLASS}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-muted-foreground" aria-live="polite">
          {stats.words.toLocaleString('en-US')} words · {stats.chars.toLocaleString('en-US')} characters · {stats.minutes} min read
          <span className="ml-2">{saved === 'saving' ? '· Saving…' : saved === 'saved' ? '· Saved in this browser' : ''}</span>
        </p>
        <div className="flex flex-wrap gap-2">
          {exports.map((x) => (
            <button key={x.label} type="button" onClick={x.run} className="flex items-center gap-1.5 rounded-lg border border-input px-3 py-1.5 hover:bg-accent">
              <Download className="h-4 w-4" /> {x.label}
            </button>
          ))}
          <button type="button" onClick={print} className="flex items-center gap-1.5 rounded-lg border border-input px-3 py-1.5 hover:bg-accent">
            <Printer className="h-4 w-4" /> Print / PDF
          </button>
          <button
            type="button"
            onClick={() => {
              if (ref.current && (!ref.current.innerText.trim() || window.confirm('Delete everything in the editor? This cannot be undone.'))) {
                ref.current.innerHTML = '';
                refresh();
              }
            }}
            className="rounded-lg border border-input px-3 py-1.5 text-destructive hover:bg-destructive/10"
          >
            Clear
          </button>
        </div>
      </div>
    </div>
  );
}
