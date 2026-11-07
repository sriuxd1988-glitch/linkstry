'use client';

import { useEffect, useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import { reverseSearchLinks, validateImageUrl } from '@/lib/reverse-image';
import type { WidgetProps } from './index';

export default function ReverseImageSearch({ example }: WidgetProps) {
  const [url, setUrl] = useState('');
  const [submitted, setSubmitted] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<'loading' | 'ok' | 'failed'>('loading');

  const submit = (value = url) => {
    const check = validateImageUrl(value);
    if (!check.ok) {
      setError(check.error);
      setSubmitted(null);
      return;
    }
    setError(null);
    setPreview('loading');
    setSubmitted(check.url);
  };

  useEffect(() => {
    if (typeof example?.input.url !== 'string') return;
    setUrl(example.input.url);
    submit(example.input.url);
    // submit only reads its argument here
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [example]);

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <input
          type="url"
          inputMode="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com/photo.jpg"
          className="flex-1 rounded-lg border border-input bg-background px-3 py-2.5 text-sm focus:border-transparent focus:ring-2 focus:ring-ring"
          aria-label="Image URL"
        />
        <button type="submit" className="flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 font-medium text-primary-foreground hover:bg-primary-hover">
          <Search className="h-4 w-4" /> Search
        </button>
      </form>
      {error && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      {submitted && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <figure className="space-y-2">
            <div className="flex min-h-40 items-center justify-center overflow-hidden rounded-lg border border-input bg-muted/40">
              {/* eslint-disable-next-line @next/next/no-img-element -- remote image of any size, shown as-is */}
              <img
                src={submitted}
                alt="The image you are searching for"
                referrerPolicy="no-referrer"
                className={preview === 'failed' ? 'hidden' : 'max-h-72 max-w-full object-contain'}
                onLoad={() => setPreview('ok')}
                onError={() => setPreview('failed')}
              />
              {preview === 'failed' && <p className="p-4 text-center text-sm text-muted-foreground">The preview could not load (the site may block it), but the search engines may still be able to fetch the image.</p>}
            </div>
            <figcaption className="break-all text-xs text-muted-foreground">{submitted}</figcaption>
          </figure>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Open the image in each search engine. Each opens in a new tab and shows matching and similar pictures.</p>
            <ul className="space-y-2">
              {reverseSearchLinks(submitted).map((engine) => (
                <li key={engine.name}>
                  <a
                    href={engine.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-3 rounded-lg border border-input px-4 py-3 hover:border-primary hover:bg-accent"
                  >
                    <span>
                      <span className="block font-medium">{engine.name}</span>
                      <span className="block text-xs text-muted-foreground">{engine.bestFor}</span>
                    </span>
                    <ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </a>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground">Searching a photo on your device? Open Google Lens or Bing and drag the file into their search box - it is not uploaded through this site.</p>
          </div>
        </div>
      )}
    </div>
  );
}
