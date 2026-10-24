import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV !== 'production';
// HTTPS-only headers are sent only when the public site URL is HTTPS, so local `next start` keeps working
const isHttps = (process.env.NEXT_PUBLIC_SITE_URL || '').startsWith('https://');

/**
 * Content Security Policy. Next.js inlines its bootstrap scripts, so scripts need 'unsafe-inline'
 * (nonces would force every page to render dynamically). The outside hosts are the ones tools call
 * from the browser: jsDelivr (Image OCR engine), Have I Been Pwned and Cloudflare DNS.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "media-src 'self' data: blob:",
  `connect-src 'self' blob: data: https://cdn.jsdelivr.net https://api.pwnedpasswords.com https://cloudflare-dns.com https://api.crossref.org${isDev ? ' ws:' : ''}`,
  "worker-src 'self' blob:",
  "frame-src 'self' blob: data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isHttps ? ['upgrade-insecure-requests'] : []),
].join('; ');

/** Embedded calculators (/embed/...) may be shown inside other websites' pages; everything else may not */
const embedCsp = csp.replace("frame-ancestors 'none'", 'frame-ancestors *');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // No tool needs the others; the microphone is for Speech to Text on this site's own pages only.
  // Clipboard access stays allowed by default
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=(), payment=(), usb=(), browsing-topics=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  ...(isHttps ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }] : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'img.youtube.com',
      },
      {
        protocol: 'https',
        hostname: 'i.ytimg.com',
      },
    ],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
  async headers() {
    const framable = securityHeaders.filter((h) => h.key !== 'X-Frame-Options').map((h) => (h.key === 'Content-Security-Policy' ? { ...h, value: embedCsp } : h));
    // Uploaded files (/media/...) get a policy that blocks scripts: an SVG logo must never run code if opened directly
    const media = securityHeaders.map((h) => (h.key === 'Content-Security-Policy' ? { ...h, value: "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox" } : h));
    return [
      { source: '/:path((?!embed/|media/).*)', headers: securityHeaders },
      { source: '/embed/:path*', headers: framable },
      { source: '/media/:path*', headers: media },
    ];
  },
};

export default nextConfig;
