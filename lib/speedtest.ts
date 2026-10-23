/**
 * Internet Speed Test maths: ping statistics, megabits per second and what a speed is good for.
 */

export function median(values: number[]): number {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Average change between consecutive pings - how steady the connection is */
export function jitter(values: number[]): number {
  if (values.length < 2) return 0;
  let sum = 0;
  for (let i = 1; i < values.length; i++) sum += Math.abs(values[i] - values[i - 1]);
  return sum / (values.length - 1);
}

/** Bytes over milliseconds as megabits per second (1 Mbps = 1,000,000 bits per second) */
export const mbps = (bytes: number, ms: number) => (ms > 0 ? (bytes * 8) / (ms * 1000) : 0);

export function formatMbps(v: number): string {
  return v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2);
}

/** What a download speed comfortably supports */
export function speedVerdict(downMbps: number): string {
  if (downMbps >= 100) return 'Very fast: several 4K streams, large downloads and gaming at once.';
  if (downMbps >= 25) return 'Fast: 4K streaming, video calls and gaming for a household.';
  if (downMbps >= 10) return 'Good: HD streaming and video calls for one or two people.';
  if (downMbps >= 3) return 'Basic: browsing, music and standard-definition video.';
  return 'Slow: web pages and email may feel sluggish; video will buffer.';
}

export function pingVerdict(ms: number): string {
  if (ms < 30) return 'Excellent for gaming and calls';
  if (ms < 80) return 'Good for calls and most games';
  if (ms < 150) return 'Fine for browsing; noticeable in fast games';
  return 'High - calls and games may lag';
}

/** Next request size: grow until one request takes about a second, within limits */
export function nextChunk(current: number, lastMs: number, max: number): number {
  if (lastMs < 400) return Math.min(current * 4, max);
  if (lastMs < 900) return Math.min(current * 2, max);
  return current;
}
