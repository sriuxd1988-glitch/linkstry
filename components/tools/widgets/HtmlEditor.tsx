'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Play, RotateCcw, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';

type Code = { html: string; css: string; js: string };
type Tab = keyof Code;

const TEMPLATES: Record<string, { label: string; code: Code }> = {
  hello: {
    label: 'Hello world',
    code: {
      html: '<h1>Hello!</h1>\n<p>Edit the HTML, CSS and JavaScript tabs to see changes live.</p>\n<button id="btn">Click me</button>',
      css: 'body {\n  font-family: system-ui, sans-serif;\n  padding: 2rem;\n}\nh1 {\n  color: #4f46e5;\n}',
      js: "document.getElementById('btn').addEventListener('click', () => {\n  console.log('Button clicked at', new Date().toLocaleTimeString());\n});",
    },
  },
  card: {
    label: 'Profile card',
    code: {
      html: '<div class="card">\n  <div class="avatar">JS</div>\n  <h2>Jane Smith</h2>\n  <p>Product designer</p>\n  <a href="#">Follow</a>\n</div>',
      css: 'body { display: grid; place-items: center; min-height: 100vh; margin: 0; background: #f1f5f9; font-family: system-ui, sans-serif; }\n.card { background: white; padding: 2rem; border-radius: 1rem; text-align: center; box-shadow: 0 10px 30px #0001; }\n.avatar { width: 96px; height: 96px; margin: 0 auto; border-radius: 50%; background: #4f46e5; color: white; display: grid; place-items: center; font-size: 2rem; font-weight: 700; }\n.card a { display: inline-block; margin-top: .5rem; padding: .5rem 1.25rem; background: #4f46e5; color: white; border-radius: 999px; text-decoration: none; }',
      js: '',
    },
  },
  flex: {
    label: 'Flexbox layout',
    code: {
      html: '<header>Header</header>\n<main>\n  <nav>Sidebar</nav>\n  <article>Main content</article>\n</main>\n<footer>Footer</footer>',
      css: 'body { margin: 0; font-family: system-ui, sans-serif; display: flex; flex-direction: column; min-height: 100vh; }\nheader, footer { background: #4f46e5; color: white; padding: 1rem; }\nmain { flex: 1; display: flex; gap: 1rem; padding: 1rem; }\nnav { width: 200px; background: #e0e7ff; padding: 1rem; }\narticle { flex: 1; background: #f8fafc; padding: 1rem; }',
      js: '',
    },
  },
  counter: {
    label: 'JavaScript counter',
    code: {
      html: '<h1 id="count">0</h1>\n<button id="minus">−</button>\n<button id="plus">+</button>',
      css: 'body { font-family: system-ui, sans-serif; text-align: center; padding: 3rem; }\nh1 { font-size: 4rem; margin: 0 0 1rem; }\nbutton { font-size: 1.5rem; width: 3rem; height: 3rem; border-radius: 50%; border: 0; background: #4f46e5; color: white; cursor: pointer; }',
      js: "let count = 0;\nconst show = () => {\n  document.getElementById('count').textContent = count;\n  console.log('count =', count);\n};\ndocument.getElementById('plus').onclick = () => { count++; show(); };\ndocument.getElementById('minus').onclick = () => { count--; show(); };",
    },
  },
};

const STORAGE_KEY = 'alltools-html-editor';

// Forwards console output and errors from the sandboxed preview to this page
const CONSOLE_BRIDGE = `<script>(function(){var O=__JS_OFFSET__;function f(a){try{return typeof a==='string'?a:a instanceof Error?a.message:JSON.stringify(a)}catch(e){return String(a)}}function s(l,a){parent.postMessage({__alltoolsConsole:true,level:l,text:Array.prototype.map.call(a,f).join(' ')},'*')}['log','info','warn','error'].forEach(function(l){var o=console[l];console[l]=function(){s(l,arguments);o.apply(console,arguments)}});window.addEventListener('error',function(e){s('error',[e.message+(e.lineno>O?' (JS line '+(e.lineno-O)+')':e.lineno?' (line '+e.lineno+')':'')])});window.addEventListener('unhandledrejection',function(e){s('error',['Unhandled promise rejection: '+f(e.reason)])})})();<\/script>`;

function buildDocument(code: Code, withConsole = true) {
  // </script> inside the user's JS would end the script block early
  const js = code.js.replace(/<\/script/gi, '<\\/script');
  const head = `<!doctype html>\n<html>\n<head>\n<meta charset="utf-8">\n${withConsole ? CONSOLE_BRIDGE + '\n' : ''}<style>\n${code.css}\n</style>\n</head>\n<body>\n${code.html}\n<script>\n`;
  // Lines before the user's JS, so errors can point at the JS tab's own line numbers
  const offset = head.split('\n').length - 1;
  return `${head.replace('__JS_OFFSET__', String(offset))}${js}\n</script>\n</body>\n</html>`;
}

interface LogLine {
  level: string;
  text: string;
}

export default function HtmlEditor() {
  const [code, setCode] = useState<Code>(TEMPLATES.hello.code);
  const [tab, setTab] = useState<Tab>('html');
  const [preview, setPreview] = useState(() => buildDocument(TEMPLATES.hello.code));
  const [autoRun, setAutoRun] = useState(true);
  const [logs, setLogs] = useState<LogLine[]>([]);
  const frameRef = useRef<HTMLIFrameElement>(null);

  // Restore the last session's code (per browser)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setCode({ ...TEMPLATES.hello.code, ...JSON.parse(saved) });
    } catch {
      // storage unavailable - keep the starter code
    }
  }, []);

  const run = (source: Code = code) => {
    setLogs([]);
    // The timestamp comment forces a reload even when the code is unchanged
    setPreview(buildDocument(source) + `\n<!-- run ${Date.now()} -->`);
  };

  // Save, and refresh the live preview while typing (debounced)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(code));
    } catch {
      // ignore
    }
    if (!autoRun) return;
    const id = setTimeout(() => run(code), 500);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, autoRun]);

  // Accept console messages from the preview iframe only
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frameRef.current?.contentWindow || !e.data?.__alltoolsConsole) return;
      setLogs((prev) => [...prev.slice(-199), { level: String(e.data.level), text: String(e.data.text) }]);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const download = () => {
    const url = URL.createObjectURL(new Blob([buildDocument(code, false)], { type: 'text/html' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'index.html';
    a.click();
    URL.revokeObjectURL(url);
  };

  const lineCount = useMemo(() => code[tab].split('\n').length, [code, tab]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">Templates:</span>
        {Object.entries(TEMPLATES).map(([key, t]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              // Only ask when switching would throw away the user's own edits
              const edited = !Object.values(TEMPLATES).some(
                (x) => x.code.html === code.html && x.code.css === code.css && x.code.js === code.js
              );
              if (!edited || confirm(`Replace your current code with the "${t.label}" template?`)) {
                setCode(t.code);
                run(t.code);
              }
            }}
            className="px-2.5 py-1 rounded-full border border-input text-xs hover:bg-accent"
          >
            {t.label}
          </button>
        ))}
        <label className="flex items-center gap-1.5 ml-auto">
          <input type="checkbox" checked={autoRun} onChange={(e) => setAutoRun(e.target.checked)} /> Auto-run
        </label>
        <button onClick={() => run()} className="px-3 py-1 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover flex items-center gap-1">
          <Play className="h-3.5 w-3.5" /> Run
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="flex flex-col border border-input rounded-lg overflow-hidden min-h-[480px]">
          <div className="flex items-center justify-between border-b border-input bg-muted/50 px-2">
            <div role="tablist" className="flex">
              {(['html', 'css', 'js'] as Tab[]).map((t) => (
                <button
                  key={t}
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className={cn('px-4 py-2 text-sm font-medium border-b-2 -mb-px', tab === t ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}
                >
                  {t.toUpperCase()}
                </button>
              ))}
            </div>
            <div className="flex gap-1">
              <button onClick={() => setCode(TEMPLATES.hello.code)} className="p-2 rounded hover:bg-accent" title="Reset to starter code" aria-label="Reset">
                <RotateCcw className="h-4 w-4" />
              </button>
              <button onClick={download} className="p-2 rounded hover:bg-accent" title="Download index.html" aria-label="Download">
                <Download className="h-4 w-4" />
              </button>
            </div>
          </div>
          {/* Gutter and editor share one scroll container so line numbers stay aligned */}
          <div className="flex flex-1 font-mono text-sm overflow-y-auto max-h-[600px]">
            <div aria-hidden className="select-none py-3 px-2 text-right text-muted-foreground bg-muted/30 leading-6">
              {Array.from({ length: lineCount }, (_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
            </div>
            <textarea
              aria-label={`${tab.toUpperCase()} code`}
              value={code[tab]}
              onChange={(e) => setCode((prev) => ({ ...prev, [tab]: e.target.value }))}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  run();
                }
                // Tab inserts two spaces instead of moving focus
                if (e.key === 'Tab' && !e.shiftKey) {
                  e.preventDefault();
                  const el = e.currentTarget;
                  const { selectionStart: start, selectionEnd: end } = el;
                  const value = el.value.slice(0, start) + '  ' + el.value.slice(end);
                  setCode((prev) => ({ ...prev, [tab]: value }));
                  requestAnimationFrame(() => el.setSelectionRange(start + 2, start + 2));
                }
              }}
              spellCheck={false}
              rows={Math.max(lineCount, 18)}
              wrap="off"
              className="flex-1 resize-none p-3 leading-6 bg-background outline-hidden whitespace-pre overflow-x-auto overflow-y-hidden"
            />
          </div>
        </div>
        <div className="flex flex-col gap-2 min-h-[480px]">
          <div className="flex flex-col flex-1 border border-input rounded-lg overflow-hidden">
            <div className="border-b border-input bg-muted/50 px-4 py-2 text-sm font-medium text-muted-foreground">Preview</div>
            {/* Scripts run in an isolated sandbox with no access to this site */}
            <iframe ref={frameRef} title="Preview" sandbox="allow-scripts allow-modals" srcDoc={preview} className="flex-1 w-full bg-white min-h-[300px]" />
          </div>
          <div className="border border-input rounded-lg overflow-hidden">
            <div className="flex items-center justify-between border-b border-input bg-muted/50 px-4 py-1.5 text-sm font-medium text-muted-foreground">
              <span>Console {logs.length > 0 && `(${logs.length})`}</span>
              <button onClick={() => setLogs([])} className="p-1 rounded hover:bg-accent" title="Clear console" aria-label="Clear console">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <div role="log" aria-live="polite" className="h-32 overflow-y-auto font-mono text-xs p-2 space-y-0.5 bg-background">
              {logs.length === 0 ? (
                <p className="text-muted-foreground">console.log output and errors appear here.</p>
              ) : (
                logs.map((l, i) => (
                  <div key={i} className={cn('whitespace-pre-wrap break-words', l.level === 'error' && 'text-red-600', l.level === 'warn' && 'text-amber-600')}>
                    {l.level === 'error' ? '✖ ' : l.level === 'warn' ? '⚠ ' : '› '}
                    {l.text}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Tip: press Ctrl/⌘+Enter to run. Your code is saved in this browser automatically.</p>
    </div>
  );
}
