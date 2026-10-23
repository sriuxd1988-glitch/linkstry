'use client';

import dynamic from 'next/dynamic';
import type { ToolDefinition } from '@/types/tool';
import type { WidgetName } from './names';

/** An example picked from the "Try an example" chips; id changes on every click so the same one can be re-applied */
export interface WidgetExample {
  input: Record<string, unknown>;
  id: number;
}

export interface WidgetProps {
  tool: ToolDefinition;
  example?: WidgetExample;
}

/**
 * Interactive tools, keyed by processorConfig.widget. Each is code-split.
 */
const widgets: Record<WidgetName, React.ComponentType<WidgetProps>> = {
  'color-picker': dynamic(() => import('./ColorPicker')),
  'html-editor': dynamic(() => import('./HtmlEditor')),
  'scientific-calculator': dynamic(() => import('./ScientificCalculator')),
  stopwatch: dynamic(() => import('./Stopwatch')),
  countdown: dynamic(() => import('./Countdown')),
  'world-clock': dynamic(() => import('./WorldClock')),
  calendar: dynamic(() => import('./Calendar')),
  'aim-trainer': dynamic(() => import('./AimTrainer')),
  paste: dynamic(() => import('./PasteShare')),
  'qr-generator': dynamic(() => import('./QrGenerator')),
  'text-compare': dynamic(() => import('./TextCompare')),
  'image-cropper': dynamic(() => import('./ImageCropper')),
  'json-viewer': dynamic(() => import('./JsonViewer')),
  'screen-resolution': dynamic(() => import('./ScreenResolution')),
  pdf: dynamic(() => import('./PdfWorkbench')),
  'video-to-gif': dynamic(() => import('./VideoToGif')),
  'meme-generator': dynamic(() => import('./MemeGenerator')),
  'reverse-image-search': dynamic(() => import('./ReverseImageSearch')),
  'citation-generator': dynamic(() => import('./CitationGenerator')),
  'invisible-character': dynamic(() => import('./InvisibleCharacter')),
  'emoji-picker': dynamic(() => import('./EmojiPicker')),
  'text-editor': dynamic(() => import('./TextEditor')),
  'speed-test': dynamic(() => import('./SpeedTest')),
  'speech-to-text': dynamic(() => import('./SpeechToText')),
  'url-shortener': dynamic(() => import('./UrlShortener')),
  'online-notepad': dynamic(() => import('./OnlineNotepad')),
};

export function ToolWidget({ name, tool, example }: { name: string } & WidgetProps) {
  const Widget = (widgets as Record<string, React.ComponentType<WidgetProps> | undefined>)[name];
  if (!Widget) {
    return <p className="text-destructive">This tool is not available yet.</p>;
  }
  return <Widget tool={tool} example={example} />;
}
