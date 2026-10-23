/**
 * Names of interactive widgets (processorConfig.widget). Kept separate from the
 * React components so the catalog test can check them without rendering anything.
 */
export const widgetNames = [
  'color-picker',
  'html-editor',
  'scientific-calculator',
  'stopwatch',
  'countdown',
  'world-clock',
  'calendar',
  'aim-trainer',
  'paste',
  'qr-generator',
  'text-compare',
  'image-cropper',
  'json-viewer',
  'screen-resolution',
  'pdf',
  'video-to-gif',
  'meme-generator',
  'reverse-image-search',
  'citation-generator',
  'invisible-character',
  'emoji-picker',
  'text-editor',
  'speed-test',
  'speech-to-text',
  'url-shortener',
  'online-notepad',
] as const;

export type WidgetName = (typeof widgetNames)[number];
