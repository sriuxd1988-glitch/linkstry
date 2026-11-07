'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { zipSync, strToU8 } from 'fflate';
import { Maximize2, Minimize2, PanelLeft, Plus, Search, Trash2, X } from 'lucide-react';
import {
  dateTimeStamp,
  displayTitle,
  fileNameFor,
  findAll,
  newNote,
  nextMatch,
  previewOf,
  QUICK_EMOJIS,
  replaceAll,
  searchNotes,
  sortNotes,
  SPECIAL_CHARACTERS,
  textStats,
  uniqueNames,
  type Note,
  type NoteSort,
} from '@/lib/notepad';
import { cn } from '@/lib/utils';
import type { WidgetProps } from './index';

const STORE_KEY = 'alltools:notepad';
const MAX_FILE_BYTES = 2 * 1024 * 1024;

const FONTS = {
  mono: { label: 'Monospace', stack: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace' },
  sans: { label: 'Sans-serif', stack: 'Inter, "Helvetica Neue", Arial, sans-serif' },
  serif: { label: 'Serif', stack: 'Georgia, "Times New Roman", serif' },
} as const;
type FontKey = keyof typeof FONTS;
const SIZES = [12, 14, 16, 18, 20, 24, 28];

interface Prefs {
  wrap: boolean;
  spellcheck: boolean;
  statusBar: boolean;
  font: FontKey;
  size: number;
  sort: NoteSort;
}
const DEFAULT_PREFS: Prefs = { wrap: true, spellcheck: true, statusBar: true, font: 'mono', size: 16, sort: 'updated' };

type Panel = 'find' | 'chars' | 'emoji' | 'font' | 'shortcuts' | null;

const SHORTCUTS: [string, string][] = [
  ['Ctrl/⌘ + S', 'Save the note to a .txt file'],
  ['Ctrl/⌘ + O', 'Open text files as new notes'],
  ['Ctrl/⌘ + F', 'Find'],
  ['Ctrl/⌘ + H', 'Find & replace'],
  ['F3 / Shift + F3', 'Next / previous match'],
  ['Ctrl/⌘ + P', 'Print'],
  ['F5', 'Insert date and time'],
  ['Alt + N', 'New note'],
  ['Ctrl/⌘ + Z / Y', 'Undo / redo'],
  ['Esc', 'Close panels and menus'],
];

const timeAgo = (t: number) => {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString();
};

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export default function OnlineNotepad({ example }: WidgetProps) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState('');
  const [menu, setMenu] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [showReplace, setShowReplace] = useState(false);
  const [find, setFind] = useState('');
  const [replacement, setReplacement] = useState('');
  const [matchCase, setMatchCase] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [current, setCurrent] = useState(-1);
  const [cursor, setCursor] = useState(0);
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'error'>('saved');
  const [message, setMessage] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const findInput = useRef<HTMLInputElement>(null);

  const active = notes.find((n) => n.id === activeId) ?? notes[0];

  // Load saved notes once; start with one empty note
  useEffect(() => {
    let saved: { notes?: Note[]; activeId?: string; prefs?: Partial<Prefs> } = {};
    try {
      saved = JSON.parse(localStorage.getItem(STORE_KEY) ?? '{}');
    } catch {
      // nothing saved, or storage blocked
    }
    const list = Array.isArray(saved.notes) && saved.notes.length ? saved.notes : [newNote()];
    setNotes(list);
    setActiveId(saved.activeId && list.some((n) => n.id === saved.activeId) ? saved.activeId : list[0].id);
    setPrefs({ ...DEFAULT_PREFS, ...saved.prefs });
    setLoaded(true);
  }, []);

  // Autosave shortly after each change
  useEffect(() => {
    if (!loaded) return;
    setSaveState('saving');
    const id = setTimeout(() => {
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify({ notes, activeId, prefs }));
        setSaveState('saved');
      } catch {
        setSaveState('error');
      }
    }, 400);
    return () => clearTimeout(id);
  }, [notes, activeId, prefs, loaded]);

  useEffect(() => {
    if (!example || !loaded) return;
    const o = example.input as { title?: string; content?: string };
    const note = newNote(Date.now(), o.content ?? '', o.title ?? '');
    setNotes((list) => [note, ...list.filter((n) => n.content || n.title)]);
    setActiveId(note.id);
    // Only once per example click
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [example, loaded]);

  const flash = (text: string) => {
    setMessage(text);
    setTimeout(() => setMessage((m) => (m === text ? null : m)), 3000);
  };

  const update = useCallback(
    (patch: Partial<Note>) => setNotes((list) => list.map((n) => (n.id === active?.id ? { ...n, ...patch, updated: Date.now() } : n))),
    [active?.id]
  );

  const createNote = () => {
    const note = newNote();
    setNotes((list) => [note, ...list]);
    setActiveId(note.id);
    setSidebarOpen(false);
    setTimeout(() => area.current?.focus(), 0);
  };

  const deleteNote = (note: Note) => {
    if ((note.content || note.title) && !window.confirm(`Delete "${displayTitle(note)}"? This cannot be undone.`)) return;
    setNotes((list) => {
      const rest = list.filter((n) => n.id !== note.id);
      const next = rest.length ? rest : [newNote()];
      if (note.id === active?.id) setActiveId(sortNotes(next, prefs.sort)[0].id);
      return next;
    });
  };

  /** Inserts text at the cursor in a way the browser can undo */
  const insert = (text: string) => {
    const el = area.current;
    if (!el) return;
    el.focus();
    if (!document.execCommand('insertText', false, text)) {
      el.setRangeText(text, el.selectionStart, el.selectionEnd, 'end');
      update({ content: el.value });
    }
  };

  const command = (cmd: 'undo' | 'redo' | 'cut' | 'copy' | 'delete') => {
    area.current?.focus();
    if (!document.execCommand(cmd) && (cmd === 'cut' || cmd === 'copy')) flash(`Use ${cmd === 'cut' ? 'Ctrl/⌘ + X' : 'Ctrl/⌘ + C'} - your browser blocked the menu command.`);
  };

  const saveFile = (askName = false) => {
    if (!active) return;
    let name = fileNameFor(active);
    if (askName) {
      const typed = window.prompt('Save as', name);
      if (!typed) return;
      name = /\.[a-z0-9]{1,5}$/i.test(typed) ? typed : `${typed}.txt`;
    }
    download(new Blob([active.content], { type: 'text/plain;charset=utf-8' }), name);
  };

  const exportAll = () => {
    const withText = notes.filter((n) => n.content || n.title);
    if (!withText.length) return flash('There are no notes with text to export.');
    const names = uniqueNames(withText.map((n) => fileNameFor(n)));
    const files = Object.fromEntries(withText.map((n, i) => [names[i], strToU8(n.content)]));
    download(new Blob([new Uint8Array(zipSync(files))], { type: 'application/zip' }), `notes-${new Date().toISOString().slice(0, 10)}.zip`);
  };

  const openFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const added: Note[] = [];
    const skipped: string[] = [];
    for (const f of Array.from(files)) {
      if (f.size > MAX_FILE_BYTES) {
        skipped.push(f.name);
        continue;
      }
      const text = await f.text();
      if (text.includes('\u0000')) {
        skipped.push(f.name);
        continue;
      }
      added.push(newNote(Date.now() + added.length, text, f.name.replace(/\.[^.]+$/, '')));
    }
    if (added.length) {
      setNotes((list) => [...added, ...list.filter((n) => n.content || n.title)]);
      setActiveId(added[0].id);
    }
    if (skipped.length) flash(`Skipped ${skipped.join(', ')} - only text files up to 2 MB can be opened.`);
    if (fileInput.current) fileInput.current.value = '';
  };

  const print = () => {
    if (!active) return;
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0;left:-9999px';
    frame.srcdoc = `<!doctype html><meta charset="utf-8"><title>${escapeHtml(displayTitle(active))}</title><style>body{font:14px/1.5 ${FONTS[prefs.font].stack};margin:2cm}h1{font:600 18px Arial,sans-serif}pre{white-space:pre-wrap;word-wrap:break-word;font:inherit}</style>${active.title ? `<h1>${escapeHtml(active.title)}</h1>` : ''}<pre>${escapeHtml(active.content)}</pre>`;
    frame.onload = () => {
      frame.contentWindow?.print();
      setTimeout(() => frame.remove(), 1000);
    };
    document.body.appendChild(frame);
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await root.current?.requestFullscreen();
    } catch {
      // Not allowed (e.g. iPhone): fall back to filling the window
      setFullscreen((f) => !f);
    }
  };
  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  // ---------- Find & replace ----------
  const matches = useMemo(() => (active && find ? findAll(active.content, find, { matchCase, wholeWord }) : []), [active, find, matchCase, wholeWord]);

  const selectMatch = (index: number) => {
    const el = area.current;
    if (!el || index < 0 || !matches.length) return;
    const start = matches[index];
    el.focus();
    el.setSelectionRange(start, start + find.length);
    // Scroll the match into view: put its line about a third of the way down
    const line = el.value.slice(0, start).split('\n').length - 1;
    const lineHeight = parseFloat(getComputedStyle(el).lineHeight) || prefs.size * 1.5;
    el.scrollTop = Math.max(0, line * lineHeight - el.clientHeight / 3);
    setCurrent(index);
  };

  const findNext = (backwards = false) => {
    const el = area.current;
    if (!el) return;
    const from = backwards ? el.selectionStart : el.selectionEnd;
    selectMatch(nextMatch(matches, from, backwards));
  };

  const replaceOne = () => {
    const el = area.current;
    if (!el || !matches.length) return;
    const selected = el.value.slice(el.selectionStart, el.selectionEnd);
    const isMatch = matches.includes(el.selectionStart) && (matchCase ? selected === find : selected.toLowerCase() === find.toLowerCase());
    if (!isMatch) return findNext();
    insert(replacement);
    // Move on to the next match after the replacement
    setTimeout(() => findNext(), 0);
  };

  const replaceEverything = () => {
    const el = area.current;
    if (!el || !active) return;
    const { text, count } = replaceAll(active.content, find, replacement, { matchCase, wholeWord });
    if (!count) return flash('No matches to replace.');
    el.focus();
    el.select();
    // insertText keeps "Replace all" undoable with Ctrl+Z
    if (!document.execCommand('insertText', false, text)) update({ content: text });
    flash(`Replaced ${count} match${count === 1 ? '' : 'es'}.`);
  };

  const openFind = (replace: boolean) => {
    setPanel('find');
    setShowReplace(replace);
    const el = area.current;
    if (el && el.selectionEnd > el.selectionStart && el.selectionEnd - el.selectionStart < 100) setFind(el.value.slice(el.selectionStart, el.selectionEnd));
    setTimeout(() => findInput.current?.select(), 0);
  };

  // ---------- Keyboard shortcuts ----------
  const onKeyDown = (e: React.KeyboardEvent) => {
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    if (mod && key === 's') {
      e.preventDefault();
      saveFile(e.shiftKey);
    } else if (mod && key === 'o') {
      e.preventDefault();
      fileInput.current?.click();
    } else if (mod && key === 'f') {
      e.preventDefault();
      openFind(false);
    } else if (mod && key === 'h') {
      e.preventDefault();
      openFind(true);
    } else if (mod && key === 'p') {
      e.preventDefault();
      print();
    } else if (e.key === 'F3') {
      e.preventDefault();
      findNext(e.shiftKey);
    } else if (e.key === 'F5') {
      e.preventDefault();
      insert(dateTimeStamp());
    } else if (e.altKey && key === 'n') {
      e.preventDefault();
      createNote();
    } else if (e.key === 'Escape') {
      setMenu(null);
      setPanel(null);
    }
  };

  // Close menus when clicking elsewhere
  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('[data-menubar]')) setMenu(null);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menu]);

  const setPref = <K extends keyof Prefs>(key: K, value: Prefs[K]) => setPrefs((p) => ({ ...p, [key]: value }));

  const menus: { name: string; items: ({ label: string; hint?: string; checked?: boolean; run: () => void } | 'sep')[] }[] = [
    {
      name: 'File',
      items: [
        { label: 'New note', hint: 'Alt+N', run: createNote },
        { label: 'Open…', hint: 'Ctrl+O', run: () => fileInput.current?.click() },
        'sep',
        { label: 'Save to file', hint: 'Ctrl+S', run: () => saveFile() },
        { label: 'Save as…', hint: 'Ctrl+Shift+S', run: () => saveFile(true) },
        { label: 'Export all notes (ZIP)', run: exportAll },
        'sep',
        { label: 'Print…', hint: 'Ctrl+P', run: print },
      ],
    },
    {
      name: 'Edit',
      items: [
        { label: 'Undo', hint: 'Ctrl+Z', run: () => command('undo') },
        { label: 'Redo', hint: 'Ctrl+Y', run: () => command('redo') },
        'sep',
        { label: 'Cut', hint: 'Ctrl+X', run: () => command('cut') },
        { label: 'Copy', hint: 'Ctrl+C', run: () => command('copy') },
        { label: 'Delete', hint: 'Del', run: () => command('delete') },
        { label: 'Select all', hint: 'Ctrl+A', run: () => (area.current?.focus(), area.current?.select()) },
        'sep',
        { label: 'Find…', hint: 'Ctrl+F', run: () => openFind(false) },
        { label: 'Find & replace…', hint: 'Ctrl+H', run: () => openFind(true) },
      ],
    },
    {
      name: 'Insert',
      items: [
        { label: 'Date and time', hint: 'F5', run: () => insert(dateTimeStamp()) },
        { label: 'Special characters…', run: () => setPanel('chars') },
        { label: 'Emojis…', run: () => setPanel('emoji') },
      ],
    },
    {
      name: 'Format',
      items: [
        { label: 'Word wrap', checked: prefs.wrap, run: () => setPref('wrap', !prefs.wrap) },
        { label: 'Font…', run: () => setPanel('font') },
      ],
    },
    {
      name: 'View',
      items: [
        { label: 'Status bar', checked: prefs.statusBar, run: () => setPref('statusBar', !prefs.statusBar) },
        { label: 'Spellcheck', checked: prefs.spellcheck, run: () => setPref('spellcheck', !prefs.spellcheck) },
        { label: fullscreen ? 'Exit full screen' : 'Full screen', run: toggleFullscreen },
      ],
    },
    { name: 'Help', items: [{ label: 'Keyboard shortcuts', run: () => setPanel('shortcuts') }] },
  ];

  const visible = sortNotes(searchNotes(notes, query), prefs.sort);
  const stats = textStats(active?.content ?? '', cursor);

  const sidebar = (
    <aside className={cn('flex min-h-0 flex-col border-input bg-muted/30', 'lg:w-64 lg:border-r', sidebarOpen ? 'border-b' : 'hidden lg:flex')} aria-label="Your notes">
      <div className="space-y-2 p-3">
        <button type="button" onClick={createNote} className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover">
          <Plus className="h-4 w-4" /> New note
        </button>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search notes" className="w-full rounded-md border border-input bg-background py-1.5 pl-8 pr-2 text-sm" aria-label="Search notes" />
        </div>
        <select value={prefs.sort} onChange={(e) => setPref('sort', e.target.value as NoteSort)} className="w-full rounded-md border border-input bg-background px-2 py-1 text-xs" aria-label="Sort notes">
          <option value="updated">Sort: last edited</option>
          <option value="created">Sort: newest first</option>
          <option value="title">Sort: title A-Z</option>
        </select>
      </div>
      <ul className="max-h-72 min-h-0 flex-1 overflow-y-auto lg:max-h-none">
        {visible.map((n) => (
          <li key={n.id}>
            <button
              type="button"
              onClick={() => {
                setActiveId(n.id);
                setSidebarOpen(false);
                setCursor(0);
              }}
              className={cn('group block w-full border-l-2 px-3 py-2 text-left hover:bg-accent', n.id === active?.id ? 'border-primary bg-background' : 'border-transparent')}
            >
              <span className="block truncate text-sm font-medium">{displayTitle(n)}</span>
              <span className="block truncate text-xs text-muted-foreground">{previewOf(n) || 'No additional text'}</span>
              <span className="block text-[11px] text-muted-foreground">{timeAgo(n.updated)}</span>
            </button>
          </li>
        ))}
        {!visible.length && <li className="px-3 py-6 text-center text-sm text-muted-foreground">No notes match &ldquo;{query}&rdquo;</li>}
      </ul>
      <p className="border-t border-input px-3 py-2 text-[11px] text-muted-foreground">
        {notes.length} note{notes.length === 1 ? '' : 's'} · saved in this browser
      </p>
    </aside>
  );

  return (
    <div
      ref={root}
      onKeyDown={onKeyDown}
      className={cn('flex flex-col overflow-hidden rounded-xl border border-input bg-background', fullscreen ? 'fixed inset-0 z-50 rounded-none' : 'h-[75vh] min-h-[520px]')}
    >
      <input ref={fileInput} type="file" accept=".txt,.md,.csv,.log,.json,.html,.css,.js,.ts,.xml,.yml,.yaml,text/*" multiple className="hidden" onChange={(e) => openFiles(e.target.files)} aria-label="Open text files" />

      {/* Menu bar */}
      <div className="flex items-center gap-0.5 border-b border-input bg-muted/40 px-1 py-1 sm:gap-1 sm:px-1.5" data-menubar role="menubar">
        <button type="button" onClick={() => setSidebarOpen((o) => !o)} className="rounded p-1.5 hover:bg-background lg:hidden" aria-label="Show notes" aria-expanded={sidebarOpen}>
          <PanelLeft className="h-4 w-4" />
        </button>
        {menus.map((m) => (
          <div key={m.name} className="relative">
            <button
              type="button"
              role="menuitem"
              aria-haspopup="menu"
              aria-expanded={menu === m.name}
              onClick={() => setMenu((x) => (x === m.name ? null : m.name))}
              onMouseEnter={() => menu && setMenu(m.name)}
              className={cn('rounded px-1.5 py-1 text-sm hover:bg-background sm:px-2', menu === m.name && 'bg-background')}
            >
              {m.name}
            </button>
            {menu === m.name && (
              <div role="menu" className="absolute left-0 top-full z-30 mt-1 min-w-56 rounded-lg border border-input bg-background py-1 shadow-lg">
                {m.items.map((it, i) =>
                  it === 'sep' ? (
                    <div key={i} className="my-1 h-px bg-border" />
                  ) : (
                    <button
                      key={it.label}
                      type="button"
                      role={it.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
                      aria-checked={it.checked}
                      // Keep the text selection for Cut/Copy/Delete
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setMenu(null);
                        it.run();
                      }}
                      className="flex w-full items-center justify-between gap-6 px-3 py-1.5 text-left text-sm hover:bg-accent"
                    >
                      <span className="flex items-center gap-2">
                        <span className="w-3 text-primary">{it.checked ? '✓' : ''}</span>
                        {it.label}
                      </span>
                      {it.hint && <span className="text-xs text-muted-foreground">{it.hint}</span>}
                    </button>
                  )
                )}
              </div>
            )}
          </div>
        ))}
        {/* On phones full screen stays in the View menu, leaving room for the menus */}
        <button type="button" onClick={toggleFullscreen} className="ml-auto hidden rounded p-1.5 hover:bg-background sm:block" aria-label={fullscreen ? 'Exit full screen' : 'Full screen'}>
          {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {sidebar}

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-2 border-b border-input px-3">
            <input
              value={active?.title ?? ''}
              onChange={(e) => update({ title: e.target.value })}
              placeholder={active ? displayTitle({ title: '', content: active.content }) : 'Untitled note'}
              className="min-w-0 flex-1 bg-transparent py-2.5 text-lg font-medium outline-none placeholder:text-muted-foreground/70"
              aria-label="Note title"
            />
            {active && (
              <button type="button" onClick={() => deleteNote(active)} className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive" aria-label="Delete this note">
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>

          {panel && panel !== 'shortcuts' && (
            <div className="border-b border-input bg-muted/30 px-3 py-2 text-sm">
              {panel === 'find' && (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={findInput}
                    value={find}
                    onChange={(e) => {
                      setFind(e.target.value);
                      setCurrent(-1);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        findNext(e.shiftKey);
                      }
                    }}
                    placeholder="Find"
                    className="w-40 rounded-md border border-input bg-background px-2 py-1 sm:w-52"
                    aria-label="Find"
                  />
                  {showReplace && (
                    <input value={replacement} onChange={(e) => setReplacement(e.target.value)} placeholder="Replace with" className="w-40 rounded-md border border-input bg-background px-2 py-1 sm:w-52" aria-label="Replace with" />
                  )}
                  <span className="min-w-16 text-xs tabular-nums text-muted-foreground" aria-live="polite">
                    {find ? (matches.length ? `${current >= 0 ? current + 1 : '–'} of ${matches.length}` : 'No matches') : ''}
                  </span>
                  <button type="button" onClick={() => findNext(true)} disabled={!matches.length} className="rounded border border-input px-2 py-1 hover:bg-background disabled:opacity-50">
                    Previous
                  </button>
                  <button type="button" onClick={() => findNext()} disabled={!matches.length} className="rounded border border-input px-2 py-1 hover:bg-background disabled:opacity-50">
                    Next
                  </button>
                  {showReplace ? (
                    <>
                      <button type="button" onClick={replaceOne} disabled={!matches.length} className="rounded border border-input px-2 py-1 hover:bg-background disabled:opacity-50">
                        Replace
                      </button>
                      <button type="button" onClick={replaceEverything} disabled={!matches.length} className="rounded border border-input px-2 py-1 hover:bg-background disabled:opacity-50">
                        Replace all
                      </button>
                    </>
                  ) : (
                    <button type="button" onClick={() => setShowReplace(true)} className="text-xs text-primary hover:underline">
                      Replace…
                    </button>
                  )}
                  <label className="flex items-center gap-1 text-xs">
                    <input type="checkbox" checked={matchCase} onChange={(e) => setMatchCase(e.target.checked)} /> Match case
                  </label>
                  <label className="flex items-center gap-1 text-xs">
                    <input type="checkbox" checked={wholeWord} onChange={(e) => setWholeWord(e.target.checked)} /> Whole word
                  </label>
                  <button type="button" onClick={() => setPanel(null)} className="ml-auto rounded p-1 hover:bg-background" aria-label="Close find">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}
              {(panel === 'chars' || panel === 'emoji') && (
                <div className="flex items-start gap-3">
                  <div className="flex-1 space-y-1.5">
                    {panel === 'chars' ? (
                      SPECIAL_CHARACTERS.map((g) => (
                        <div key={g.group} className="flex flex-wrap items-center gap-1">
                          <span className="w-32 text-xs text-muted-foreground">{g.group}</span>
                          {[...g.chars].map((c) => (
                            <button key={c} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => insert(c)} className="h-7 w-7 rounded border border-input bg-background hover:border-primary" aria-label={`Insert ${c}`}>
                              {c}
                            </button>
                          ))}
                        </div>
                      ))
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {Array.from(QUICK_EMOJIS.match(/\p{Extended_Pictographic}\uFE0F?/gu) ?? []).map((c) => (
                          <button key={c} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => insert(c)} className="h-8 w-8 rounded text-lg hover:bg-background" aria-label={`Insert ${c}`}>
                            {c}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <button type="button" onClick={() => setPanel(null)} className="rounded p-1 hover:bg-background" aria-label="Close">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}
              {panel === 'font' && (
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-2">
                    Font
                    <select value={prefs.font} onChange={(e) => setPref('font', e.target.value as FontKey)} className="rounded-md border border-input bg-background px-2 py-1">
                      {Object.entries(FONTS).map(([k, f]) => (
                        <option key={k} value={k}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex items-center gap-2">
                    Size
                    <select value={prefs.size} onChange={(e) => setPref('size', Number(e.target.value))} className="rounded-md border border-input bg-background px-2 py-1">
                      {SIZES.map((s) => (
                        <option key={s} value={s}>
                          {s}px
                        </option>
                      ))}
                    </select>
                  </label>
                  <button type="button" onClick={() => setPanel(null)} className="ml-auto rounded p-1 hover:bg-background" aria-label="Close">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          )}

          <textarea
            ref={area}
            value={active?.content ?? ''}
            onChange={(e) => {
              update({ content: e.target.value });
              setCursor(e.target.selectionStart);
            }}
            onSelect={(e) => setCursor(e.currentTarget.selectionStart)}
            spellCheck={prefs.spellcheck}
            wrap={prefs.wrap ? 'soft' : 'off'}
            placeholder="Start typing… Your notes are saved automatically in this browser."
            className={cn('min-h-0 flex-1 resize-none bg-background p-4 leading-relaxed outline-none', !prefs.wrap && 'overflow-x-auto whitespace-pre')}
            style={{ fontFamily: FONTS[prefs.font].stack, fontSize: prefs.size, tabSize: 4 }}
            aria-label="Note text"
          />

          {prefs.statusBar && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-input bg-muted/40 px-3 py-1 text-xs tabular-nums text-muted-foreground">
              <span>
                Ln {stats.line}, Col {stats.column}
              </span>
              <span>{stats.words.toLocaleString()} words</span>
              <span>{stats.characters.toLocaleString()} characters</span>
              <span>{stats.lines.toLocaleString()} lines</span>
              <span className="ml-auto" aria-live="polite">
                {message ?? (saveState === 'error' ? '⚠ Browser storage is full - save your notes to files' : saveState === 'saving' ? 'Saving…' : 'All changes saved')}
              </span>
            </div>
          )}
          {!prefs.statusBar && message && <p className="border-t border-input px-3 py-1 text-xs">{message}</p>}
        </div>
      </div>

      {panel === 'shortcuts' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setPanel(null)}>
          <div role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" className="w-full max-w-md rounded-xl border border-input bg-background p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-semibold">Keyboard shortcuts</h3>
              <button type="button" onClick={() => setPanel(null)} className="rounded p-1 hover:bg-accent" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="divide-y divide-border text-sm">
              {SHORTCUTS.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-1.5">
                  <dt className="font-mono text-xs">{k}</dt>
                  <dd className="text-muted-foreground">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
