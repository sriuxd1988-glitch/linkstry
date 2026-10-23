import { degrees, PDFDocument, rgb, StandardFonts } from 'pdf-lib';

/**
 * PDF editing for the PDF tools, built on pdf-lib. Runs in the browser (and in Node for tests);
 * files never leave the device. Rendering (PDF to image, compression, text) uses pdf.js in lib/pdfjs.ts.
 */

export class PdfError extends Error {}

/** Opens a PDF, with friendly errors for protected or damaged files */
export async function openPdf(bytes: Uint8Array | ArrayBuffer): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(bytes, { updateMetadata: false });
  } catch (e) {
    const msg = (e as Error).message ?? '';
    if (/encrypt/i.test(msg)) throw new PdfError('This PDF is password-protected. Remove the password first, then try again.');
    throw new PdfError('This file could not be read as a PDF. It may be damaged or not a PDF at all.');
  }
}

/** "1-3, 5, 8-" -> [0, 1, 2, 4, 7, 8, ...] (0-based, in the order written, without duplicates) */
export function parsePageRanges(spec: string, total: number): number[] {
  const out: number[] = [];
  const seen = new Set<number>();
  const parts = spec.split(/[,;\s]+/).filter(Boolean);
  if (!parts.length) throw new PdfError('Enter the pages, for example 1-3, 5, 8-');
  for (const part of parts) {
    const m = part.match(/^(\d*)\s*[-–]\s*(\d*)$|^(\d+)$/);
    if (!m) throw new PdfError(`"${part}" is not a page or range - use numbers like 2 or 4-7`);
    const from = m[3] ? Number(m[3]) : m[1] ? Number(m[1]) : 1;
    const to = m[3] ? Number(m[3]) : m[2] ? Number(m[2]) : total;
    if (from < 1 || to < 1) throw new PdfError('Pages start at 1');
    if (from > total || to > total) throw new PdfError(`This PDF has ${total} page${total === 1 ? '' : 's'} - "${part}" is out of range`);
    const step = from <= to ? 1 : -1;
    for (let p = from; step > 0 ? p <= to : p >= to; p += step) {
      if (!seen.has(p - 1)) {
        seen.add(p - 1);
        out.push(p - 1);
      }
    }
  }
  return out;
}

/** Copies the chosen pages (0-based, in order) of one document into a new one */
async function pick(doc: PDFDocument, indices: number[]): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  const pages = await out.copyPages(doc, indices);
  pages.forEach((p) => out.addPage(p));
  return out.save();
}

export async function mergePdfs(files: Uint8Array[]): Promise<Uint8Array> {
  if (files.length < 2) throw new PdfError('Add at least two PDFs to merge');
  const out = await PDFDocument.create();
  for (const bytes of files) {
    const doc = await openPdf(bytes);
    const pages = await out.copyPages(doc, doc.getPageIndices());
    pages.forEach((p) => out.addPage(p));
  }
  return out.save();
}

export type SplitMode = 'each' | 'every' | 'ranges' | 'extract';

/** Splits a PDF: one file per page, every N pages, one file per range, or the chosen pages as one file */
export async function splitPdf(bytes: Uint8Array, mode: SplitMode, opts: { every?: number; ranges?: string } = {}): Promise<{ name: string; bytes: Uint8Array; pages: string }[]> {
  const doc = await openPdf(bytes);
  const total = doc.getPageCount();
  const label = (idx: number[]) => (idx.length === 1 ? `${idx[0] + 1}` : `${idx[0] + 1}-${idx[idx.length - 1] + 1}`);
  let groups: number[][];
  if (mode === 'each') groups = doc.getPageIndices().map((i) => [i]);
  else if (mode === 'every') {
    const n = Math.max(1, Math.floor(opts.every ?? 1));
    groups = [];
    for (let i = 0; i < total; i += n) groups.push(Array.from({ length: Math.min(n, total - i) }, (_, k) => i + k));
  } else if (mode === 'extract') groups = [parsePageRanges(opts.ranges ?? '', total)];
  else groups = (opts.ranges ?? '').split(/[,;]+/).filter((r) => r.trim()).map((r) => parsePageRanges(r, total));
  if (!groups.length) throw new PdfError('Enter at least one page range');
  if (groups.length > 500) throw new PdfError('That would create more than 500 files - choose larger groups');
  return Promise.all(groups.map(async (g) => ({ name: `pages-${label(g)}.pdf`, pages: label(g), bytes: await pick(doc, g) })));
}

/** Rotates pages by 90, 180 or 270 degrees, adding to their current rotation */
export async function rotatePdf(bytes: Uint8Array, angle: number, pages?: number[]): Promise<Uint8Array> {
  const doc = await openPdf(bytes);
  const targets = pages ?? doc.getPageIndices();
  for (const i of targets) {
    const page = doc.getPage(i);
    page.setRotation(degrees((((page.getRotation().angle + angle) % 360) + 360) % 360));
  }
  return doc.save();
}

/** A new PDF with the pages in the given order (pages left out are removed) */
export async function reorderPdf(bytes: Uint8Array, order: number[], rotations: Record<number, number> = {}): Promise<Uint8Array> {
  const doc = await openPdf(bytes);
  if (!order.length) throw new PdfError('Keep at least one page');
  const out = await PDFDocument.create();
  const pages = await out.copyPages(doc, order);
  pages.forEach((p, k) => {
    const extra = rotations[order[k]] ?? 0;
    if (extra) p.setRotation(degrees((((p.getRotation().angle + extra) % 360) + 360) % 360));
    out.addPage(p);
  });
  return out.save();
}

export async function removePages(bytes: Uint8Array, remove: number[]): Promise<Uint8Array> {
  const doc = await openPdf(bytes);
  const drop = new Set(remove);
  const keep = doc.getPageIndices().filter((i) => !drop.has(i));
  if (!keep.length) throw new PdfError('You cannot remove every page');
  return pick(doc, keep);
}

export type Position = 'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-center' | 'top-right' | 'top-left';

/** Stamps page numbers like "Page 3 of 10" */
export async function addPageNumbers(
  bytes: Uint8Array,
  opts: { position: Position; format: string; start: number; size: number; skipFirst: boolean }
): Promise<Uint8Array> {
  const doc = await openPdf(bytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const counted = opts.skipFirst ? pages.length - 1 : pages.length;
  pages.forEach((page, i) => {
    if (opts.skipFirst && i === 0) return;
    const n = opts.start + i - (opts.skipFirst ? 1 : 0);
    const label = opts.format.replace(/\{n\}/g, String(n)).replace(/\{total\}/g, String(counted + opts.start - 1));
    const { width, height } = page.getSize();
    const w = font.widthOfTextAtSize(label, opts.size);
    const margin = 28;
    const x = opts.position.endsWith('left') ? margin : opts.position.endsWith('right') ? width - margin - w : (width - w) / 2;
    const y = opts.position.startsWith('top') ? height - margin - opts.size : margin;
    page.drawText(label, { x, y, size: opts.size, font, color: rgb(0.2, 0.2, 0.2) });
  });
  return doc.save();
}

const hex = (h: string) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);

/** Writes a diagonal (or straight) text watermark across every page */
export async function watermarkPdf(bytes: Uint8Array, opts: { text: string; size: number; opacity: number; color: string; angle: number }): Promise<Uint8Array> {
  if (!opts.text.trim()) throw new PdfError('Enter the watermark text');
  const doc = await openPdf(bytes);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    const w = font.widthOfTextAtSize(opts.text, opts.size);
    const rad = (opts.angle * Math.PI) / 180;
    // Centre the text's middle on the page centre, accounting for rotation
    const x = width / 2 - (w / 2) * Math.cos(rad) + (opts.size / 3) * Math.sin(rad);
    const y = height / 2 - (w / 2) * Math.sin(rad) - (opts.size / 3) * Math.cos(rad);
    page.drawText(opts.text, { x, y, size: opts.size, font, color: hex(opts.color), opacity: opts.opacity, rotate: degrees(opts.angle) });
  }
  return doc.save();
}

export const PAGE_SIZES = { a4: [595.28, 841.89], letter: [612, 792], legal: [612, 1008], a3: [841.89, 1190.55], a5: [419.53, 595.28] } as const;
export type PageSize = keyof typeof PAGE_SIZES | 'fit';

/** One image per page; "fit" makes each page the size of its image */
export async function imagesToPdf(
  images: { bytes: Uint8Array; type: 'png' | 'jpg' }[],
  opts: { pageSize: PageSize; orientation: 'auto' | 'portrait' | 'landscape'; margin: number }
): Promise<Uint8Array> {
  if (!images.length) throw new PdfError('Add at least one image');
  const doc = await PDFDocument.create();
  for (const img of images) {
    const embedded = img.type === 'png' ? await doc.embedPng(img.bytes) : await doc.embedJpg(img.bytes);
    const { width: iw, height: ih } = embedded;
    let pw: number, ph: number;
    if (opts.pageSize === 'fit') {
      pw = iw + opts.margin * 2;
      ph = ih + opts.margin * 2;
    } else {
      const [a, b] = PAGE_SIZES[opts.pageSize];
      const landscape = opts.orientation === 'landscape' || (opts.orientation === 'auto' && iw > ih);
      [pw, ph] = landscape ? [b, a] : [a, b];
    }
    const page = doc.addPage([pw, ph]);
    const scale = Math.min((pw - opts.margin * 2) / iw, (ph - opts.margin * 2) / ih, opts.pageSize === 'fit' ? 1 : Infinity);
    const w = iw * scale;
    const h = ih * scale;
    page.drawImage(embedded, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
  }
  return doc.save();
}

/** Basic facts about a PDF */
export async function pdfInfo(bytes: Uint8Array) {
  const doc = await openPdf(bytes);
  const first = doc.getPage(0).getSize();
  return { pages: doc.getPageCount(), title: doc.getTitle(), width: first.width, height: first.height };
}
