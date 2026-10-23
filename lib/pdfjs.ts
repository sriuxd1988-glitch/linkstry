'use client';

import { PDFDocument } from 'pdf-lib';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { PdfError } from './pdf';

/**
 * Browser-only PDF features built on Mozilla's pdf.js: page thumbnails, PDF to images,
 * compression (re-rendering pages as JPEG) and text extraction. Loaded on demand.
 */

let pdfjsPromise: Promise<typeof import('pdfjs-dist')> | null = null;

export function loadPdfjs() {
  pdfjsPromise ??= import('pdfjs-dist').then((pdfjs) => {
    // The worker is bundled with the site, so no third-party script is loaded
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
    return pdfjs;
  });
  return pdfjsPromise;
}

/** Opens a PDF with pdf.js; call close() when done to free the worker's memory */
export async function openWithPdfjs(bytes: Uint8Array): Promise<PDFDocumentProxy & { close: () => Promise<void> }> {
  const pdfjs = await loadPdfjs();
  // pdf.js takes ownership of the buffer, so give it a copy
  const task = pdfjs.getDocument({ data: bytes.slice() });
  try {
    const doc = await task.promise;
    return Object.assign(doc, { close: () => task.destroy() });
  } catch (e) {
    if ((e as Error).name === 'PasswordException') throw new PdfError('This PDF is password-protected. Remove the password first, then try again.');
    throw new PdfError('This file could not be read as a PDF. It may be damaged or not a PDF at all.');
  }
}

/** Draws one page (1-based) onto a canvas at the given scale (1 = 72 dpi) */
export async function renderPage(doc: PDFDocumentProxy, pageNumber: number, scale: number, background = '#ffffff') {
  const page = await doc.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, canvas, viewport }).promise;
  const size = page.getViewport({ scale: 1 });
  page.cleanup();
  return { canvas, widthPt: size.width, heightPt: size.height };
}

/** Small preview images of every page */
export async function thumbnails(bytes: Uint8Array, width = 160, max = 300): Promise<string[]> {
  const doc = await openWithPdfjs(bytes);
  const out: string[] = [];
  for (let i = 1; i <= Math.min(doc.numPages, max); i++) {
    const page = await doc.getPage(i);
    const scale = width / page.getViewport({ scale: 1 }).width;
    const { canvas } = await renderPage(doc, i, scale);
    out.push(canvas.toDataURL('image/jpeg', 0.7));
  }
  await doc.close();
  return out;
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new PdfError('Your browser could not create the image'))), type, quality));

/** Each page as a JPG or PNG image */
export async function pdfToImages(bytes: Uint8Array, opts: { format: 'jpeg' | 'png'; dpi: number; quality: number; pages?: number[]; onProgress?: (done: number, total: number) => void }) {
  const doc = await openWithPdfjs(bytes);
  const list = opts.pages ?? Array.from({ length: doc.numPages }, (_, i) => i);
  const out: { name: string; blob: Blob; width: number; height: number }[] = [];
  for (const [k, i] of list.entries()) {
    const { canvas } = await renderPage(doc, i + 1, opts.dpi / 72);
    out.push({ name: `page-${i + 1}.${opts.format === 'jpeg' ? 'jpg' : 'png'}`, blob: await toBlob(canvas, `image/${opts.format}`, opts.quality), width: canvas.width, height: canvas.height });
    opts.onProgress?.(k + 1, list.length);
  }
  await doc.close();
  return out;
}

/**
 * Shrinks a PDF by re-drawing every page as a JPEG at a lower resolution. Very effective for scans and
 * image-heavy files; text becomes part of the image (no longer selectable).
 */
export async function compressPdf(bytes: Uint8Array, opts: { dpi: number; quality: number; grayscale?: boolean; onProgress?: (done: number, total: number) => void }): Promise<Uint8Array> {
  const doc = await openWithPdfjs(bytes);
  const out = await PDFDocument.create();
  for (let i = 1; i <= doc.numPages; i++) {
    const { canvas, widthPt, heightPt } = await renderPage(doc, i, opts.dpi / 72);
    if (opts.grayscale) {
      const ctx = canvas.getContext('2d')!;
      const px = ctx.getImageData(0, 0, canvas.width, canvas.height);
      for (let p = 0; p < px.data.length; p += 4) {
        const y = 0.2126 * px.data[p] + 0.7152 * px.data[p + 1] + 0.0722 * px.data[p + 2];
        px.data[p] = px.data[p + 1] = px.data[p + 2] = y;
      }
      ctx.putImageData(px, 0, 0);
    }
    const jpg = new Uint8Array(await (await toBlob(canvas, 'image/jpeg', opts.quality)).arrayBuffer());
    const image = await out.embedJpg(jpg);
    const page = out.addPage([widthPt, heightPt]);
    page.drawImage(image, { x: 0, y: 0, width: widthPt, height: heightPt });
    opts.onProgress?.(i, doc.numPages);
  }
  await doc.close();
  return out.save();
}

/** The text of every page, with line breaks where the text moves to a new line */
export async function extractText(bytes: Uint8Array): Promise<string[]> {
  const doc = await openWithPdfjs(bytes);
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    let text = '';
    let lastY: number | null = null;
    for (const item of content.items) {
      if (!('str' in item)) continue;
      const y = item.transform[5];
      if (lastY !== null && Math.abs(y - lastY) > 2 && !text.endsWith('\n')) text += '\n';
      else if (text && !text.endsWith(' ') && !item.str.startsWith(' ') && item.str) text += ' ';
      text += item.str;
      if (item.hasEOL) text += '\n';
      lastY = y;
    }
    pages.push(text.replace(/[ \t]+\n/g, '\n').replace(/\n[ \t]+/g, '\n').replace(/\n{3,}/g, '\n\n').trim());
    page.cleanup();
  }
  await doc.close();
  return pages;
}
