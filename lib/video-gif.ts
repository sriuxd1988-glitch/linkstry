/**
 * Planning for Video to GIF: which moments of the clip become frames, and the output size.
 * The browser decodes the video; frames are captured by seeking to each time below.
 */

export const MAX_GIF_SECONDS = 20;
export const MAX_GIF_FRAMES = 300;

export function planFrames(duration: number, start: number, length: number, fps: number) {
  if (!Number.isFinite(duration) || duration <= 0) throw new Error('The video length could not be read');
  const from = Math.min(Math.max(0, start), Math.max(0, duration - 0.05));
  const span = Math.min(Math.max(0.1, length), MAX_GIF_SECONDS, duration - from);
  const count = Math.min(MAX_GIF_FRAMES, Math.max(1, Math.round(span * fps)));
  const step = span / count;
  // GIF delays are stored in hundredths of a second, so round the delay to 10 ms
  const delay = Math.max(20, Math.round((span / count) * 100) * 10);
  return { from, span, delay, times: Array.from({ length: count }, (_, i) => +(from + i * step).toFixed(3)) };
}

/** Output size for a target width, keeping the aspect ratio; GIF dimensions are kept even */
export function gifSize(videoWidth: number, videoHeight: number, targetWidth: number) {
  const width = Math.min(targetWidth || videoWidth, videoWidth);
  const height = Math.max(2, Math.round((videoHeight * width) / videoWidth / 2) * 2);
  return { width: Math.max(2, Math.round(width / 2) * 2), height };
}

export function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
