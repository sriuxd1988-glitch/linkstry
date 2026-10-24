'use client';

// Last-resort error page, used only if the root layout itself fails, so it has to bring its own <html> and styles
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: 'system-ui, sans-serif', color: '#0f172a', background: '#fff' }}>
        <main style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 16, textAlign: 'center' }}>
          <h1 style={{ fontSize: 32, margin: 0 }}>Something went wrong</h1>
          <p style={{ color: '#64748b', maxWidth: 440 }}>The site couldn&apos;t load just now. Please try again in a moment.</p>
          <div style={{ display: 'flex', gap: 12, marginTop: 16 }}>
            <button
              type="button"
              onClick={reset}
              style={{ background: '#4F46E5', color: '#fff', border: 0, borderRadius: 8, padding: '10px 20px', fontSize: 16, fontWeight: 600, cursor: 'pointer' }}
            >
              Try again
            </button>
            {/* A full page load, since the app itself is what failed */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: '10px 20px', color: '#0f172a', textDecoration: 'none', fontWeight: 600 }}>
              Homepage
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
