'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { evaluate, formatNumber, AngleMode } from '@/lib/calc';
import { cn } from '@/lib/utils';
import { Check, Copy } from 'lucide-react';

const KEYS: { label: string; insert?: string; kind?: 'fn' | 'op' | 'eq' | 'clear' | 'back' }[][] = [
  [{ label: 'sin', insert: 'sin(', kind: 'fn' }, { label: 'cos', insert: 'cos(', kind: 'fn' }, { label: 'tan', insert: 'tan(', kind: 'fn' }, { label: 'AC', kind: 'clear' }, { label: '⌫', kind: 'back' }],
  [{ label: 'asin', insert: 'asin(', kind: 'fn' }, { label: 'acos', insert: 'acos(', kind: 'fn' }, { label: 'atan', insert: 'atan(', kind: 'fn' }, { label: '(', kind: 'op' }, { label: ')', kind: 'op' }],
  [{ label: 'ln', insert: 'ln(', kind: 'fn' }, { label: 'log', insert: 'log(', kind: 'fn' }, { label: '√', insert: 'sqrt(', kind: 'fn' }, { label: 'xʸ', insert: '^', kind: 'op' }, { label: '÷', insert: '/', kind: 'op' }],
  [{ label: 'π', insert: 'π', kind: 'fn' }, { label: '7' }, { label: '8' }, { label: '9' }, { label: '×', insert: '*', kind: 'op' }],
  [{ label: 'e', kind: 'fn' }, { label: '4' }, { label: '5' }, { label: '6' }, { label: '−', insert: '-', kind: 'op' }],
  [{ label: 'n!', insert: '!', kind: 'fn' }, { label: '1' }, { label: '2' }, { label: '3' }, { label: '+', kind: 'op' }],
  [{ label: 'Ans', insert: 'Ans', kind: 'fn' }, { label: '%', kind: 'op' }, { label: '0' }, { label: '.' }, { label: '=', kind: 'eq' }],
];

export default function ScientificCalculator() {
  const [expr, setExpr] = useState('');
  const [result, setResult] = useState<string>('0');
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<AngleMode>('deg');
  const [ans, setAns] = useState(0);
  const [history, setHistory] = useState<{ expr: string; result: string }[]>([]);
  const [copied, setCopied] = useState(false);
  // Latest expression, so a fast Enter right after typing doesn't read a stale value
  const exprRef = useRef(expr);
  exprRef.current = expr;

  const calculate = useCallback(() => {
    const expr = exprRef.current;
    if (!expr.trim()) return;
    try {
      const value = evaluate(expr, mode, ans);
      const formatted = formatNumber(value);
      setResult(formatted);
      setAns(value);
      setError(null);
      setHistory((h) => [{ expr, result: formatted }, ...h].slice(0, 20));
      setExpr('');
    } catch (e) {
      setError((e as Error).message);
    }
  }, [mode, ans]);

  const press = useCallback(
    (key: (typeof KEYS)[number][number]) => {
      setError(null);
      if (key.kind === 'clear') setExpr('');
      else if (key.kind === 'back') setExpr((s) => s.slice(0, -1));
      else if (key.kind === 'eq') calculate();
      else setExpr((s) => s + (key.insert ?? key.label));
    },
    [calculate]
  );

  // Keyboard support when focus isn't in another input
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        calculate();
      } else if (e.key === 'Backspace') setExpr((exprRef.current = exprRef.current.slice(0, -1)));
      else if (e.key === 'Escape') setExpr((exprRef.current = ''));
      else if (/^[\d.+\-*/^%()!]$/.test(e.key)) setExpr((exprRef.current += e.key));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [calculate]);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
      <div className="border border-input rounded-xl p-4 space-y-3 bg-card">
        <div className="rounded-lg bg-muted/50 border border-input p-3 text-right">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <div role="radiogroup" aria-label="Angle unit" className="flex gap-1">
              {(['deg', 'rad'] as AngleMode[]).map((m) => (
                <button
                  key={m}
                  role="radio"
                  aria-checked={mode === m}
                  onClick={() => setMode(m)}
                  className={cn('px-2 py-0.5 rounded', mode === m ? 'bg-primary text-primary-foreground' : 'hover:bg-accent')}
                >
                  {m.toUpperCase()}
                </button>
              ))}
            </div>
            <span className="flex items-center gap-2">
              Ans = {formatNumber(ans)}
              <button
                onClick={() => {
                  navigator.clipboard.writeText(result);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1200);
                }}
                className="p-1 rounded hover:bg-accent"
                aria-label="Copy result"
                title="Copy result"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </span>
          </div>
          <input
            aria-label="Expression"
            value={expr}
            onChange={(e) => setExpr(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && calculate()}
            placeholder="0"
            className="mt-2 w-full bg-transparent text-right font-mono text-lg outline-hidden"
          />
          <output aria-live="polite" className={cn('block font-mono text-3xl font-semibold truncate', error && 'text-destructive text-base')}>
            {error ?? result}
          </output>
        </div>
        <div className="grid grid-cols-5 gap-2">
          {KEYS.flat().map((key) => (
            <button
              key={key.label}
              onClick={() => press(key)}
              className={cn(
                'h-11 rounded-lg text-sm font-medium transition-colors border border-input',
                key.kind === 'eq' && 'bg-primary text-primary-foreground border-primary hover:bg-primary-hover',
                key.kind === 'clear' && 'text-destructive hover:bg-destructive/10',
                (key.kind === 'op' || key.kind === 'back') && 'bg-muted hover:bg-muted/70',
                key.kind === 'fn' && 'text-muted-foreground hover:bg-accent',
                !key.kind && 'bg-background hover:bg-accent text-base'
              )}
            >
              {key.label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-medium text-muted-foreground">History</h3>
          {history.length > 0 && (
            <button onClick={() => setHistory([])} className="text-xs text-muted-foreground hover:text-foreground">
              Clear
            </button>
          )}
        </div>
        {history.length === 0 ? (
          <p className="text-sm text-muted-foreground">Calculations will appear here. You can also type with your keyboard.</p>
        ) : (
          <ul className="space-y-1">
            {history.map((h, i) => (
              <li key={i}>
                <button
                  onClick={() => setExpr(h.expr)}
                  className="w-full text-right px-3 py-2 rounded-lg hover:bg-accent font-mono text-sm"
                  title="Reuse this expression"
                >
                  <span className="text-muted-foreground">{h.expr} =</span> {h.result}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
