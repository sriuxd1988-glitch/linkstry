'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Mic, MicOff, Trash2 } from 'lucide-react';
import { appendTranscript, applySpokenPunctuation, SPEECH_ERRORS, SPEECH_LANGUAGES } from '@/lib/speech';
import { cn } from '@/lib/utils';
import type { WidgetProps } from './index';

// The Web Speech API is not in TypeScript's DOM types yet
interface RecognitionResult {
  isFinal: boolean;
  0: { transcript: string };
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<RecognitionResult> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type RecognitionCtor = new () => Recognition;

const STORE_KEY = 'alltools:speech-to-text';
const field = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:border-transparent focus:ring-2 focus:ring-ring';

function getRecognition(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export default function SpeechToText(_props: WidgetProps) {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [lang, setLang] = useState('en-US');
  const [punctuation, setPunctuation] = useState(true);
  const [listening, setListening] = useState(false);
  const [text, setText] = useState('');
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const rec = useRef<Recognition | null>(null);
  // Browsers stop listening after a pause; keep going until the user presses Stop
  const wanted = useRef(false);
  const settings = useRef({ lang, punctuation });
  settings.current = { lang, punctuation };

  useEffect(() => {
    setSupported(Boolean(getRecognition()));
    try {
      setText(localStorage.getItem(STORE_KEY) ?? '');
      const browserLang = navigator.language;
      const match = SPEECH_LANGUAGES.find(([code]) => code === browserLang) ?? SPEECH_LANGUAGES.find(([code]) => code.split('-')[0] === browserLang.split('-')[0]);
      if (match) setLang(match[0]);
    } catch {
      // storage blocked: start empty
    }
    return () => {
      wanted.current = false;
      rec.current?.stop();
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORE_KEY, text);
    } catch {
      // storage blocked: the text just is not kept
    }
  }, [text]);

  const begin = () => {
    const Ctor = getRecognition();
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = settings.current.lang;
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let pending = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) {
          const piece = settings.current.punctuation && settings.current.lang.startsWith('en') ? applySpokenPunctuation(res[0].transcript) : res[0].transcript;
          setText((t) => appendTranscript(t, piece));
        } else pending += res[0].transcript;
      }
      setInterim(pending);
    };
    r.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      wanted.current = false;
      setError(SPEECH_ERRORS[e.error] ?? `Speech recognition stopped (${e.error}). Try again.`);
    };
    r.onend = () => {
      setInterim('');
      if (wanted.current) {
        try {
          r.start();
          return;
        } catch {
          // fall through to stopped
        }
      }
      setListening(false);
    };
    rec.current = r;
    try {
      r.start();
      setListening(true);
    } catch {
      setError('The microphone could not be started. Reload the page and try again.');
    }
  };

  const toggle = () => {
    setError(null);
    if (listening) {
      wanted.current = false;
      rec.current?.stop();
      setListening(false);
      return;
    }
    wanted.current = true;
    begin();
  };

  // Changing the language restarts listening with the new one
  useEffect(() => {
    if (!wanted.current) return;
    rec.current?.stop();
    // onend restarts with the current settings
  }, [lang]);

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  if (supported === false) {
    return (
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200" role="alert">
        <p className="font-semibold">Your browser does not support speech recognition.</p>
        <p className="mt-1">Open this page in Google Chrome, Microsoft Edge or Safari (on Mac, iPhone or iPad). Firefox does not include speech recognition yet.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex-1 space-y-1 text-sm">
          <span className="font-medium">Language you will speak</span>
          <select value={lang} onChange={(e) => setLang(e.target.value)} className={field}>
            {SPEECH_LANGUAGES.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className={cn('flex items-center gap-2 pb-2 text-sm', !lang.startsWith('en') && 'opacity-50')}>
          <input type="checkbox" checked={punctuation} disabled={!lang.startsWith('en')} onChange={(e) => setPunctuation(e.target.checked)} />
          Spoken punctuation (&ldquo;comma&rdquo;, &ldquo;new line&rdquo;)
        </label>
      </div>

      <div className="flex flex-col items-center gap-3 py-2">
        <button
          type="button"
          onClick={toggle}
          disabled={supported === null}
          className={cn(
            'flex h-24 w-24 items-center justify-center rounded-full text-white shadow-lg transition-transform hover:scale-105 disabled:opacity-50',
            listening ? 'animate-pulse bg-red-600' : 'bg-primary'
          )}
          aria-label={listening ? 'Stop listening' : 'Start listening'}
          aria-pressed={listening}
        >
          {listening ? <MicOff className="h-10 w-10" /> : <Mic className="h-10 w-10" />}
        </button>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {listening ? 'Listening… speak clearly, then press to stop' : 'Press the microphone and start speaking'}
        </p>
      </div>

      {error && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="speech-text" className="text-sm font-medium">
            Transcript <span className="font-normal text-muted-foreground">· {words.toLocaleString('en-US')} words · you can edit it</span>
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!text}
              onClick={async () => {
                await navigator.clipboard.writeText(text);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="flex items-center gap-1.5 rounded-lg border border-input px-3 py-1.5 text-sm hover:bg-accent disabled:opacity-50"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              type="button"
              disabled={!text}
              onClick={() => {
                const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
                const a = document.createElement('a');
                a.href = url;
                a.download = 'transcript.txt';
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
              }}
              className="flex items-center gap-1.5 rounded-lg border border-input px-3 py-1.5 text-sm hover:bg-accent disabled:opacity-50"
            >
              <Download className="h-4 w-4" /> .txt
            </button>
            <button
              type="button"
              disabled={!text}
              onClick={() => window.confirm('Delete the whole transcript?') && setText('')}
              className="flex items-center gap-1.5 rounded-lg border border-input px-3 py-1.5 text-sm text-destructive hover:bg-destructive/10 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" /> Clear
            </button>
          </div>
        </div>
        <textarea id="speech-text" value={text} onChange={(e) => setText(e.target.value)} rows={10} className={cn(field, 'text-base leading-relaxed')} placeholder="Your words will appear here." />
        {interim && <p className="rounded-md bg-muted/50 px-3 py-2 text-sm italic text-muted-foreground">{interim}</p>}
      </div>
    </div>
  );
}
