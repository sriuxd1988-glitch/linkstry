/**
 * Checks for images uploaded in the admin panel. The type comes from the file's first bytes, not its name,
 * so a renamed file cannot pass as an image.
 */

export const MEDIA_PURPOSES = {
  logo: { label: 'Logo', maxBytes: 1024 * 1024, types: ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'image/gif'] },
  favicon: { label: 'Favicon', maxBytes: 256 * 1024, types: ['image/png', 'image/svg+xml', 'image/x-icon'] },
  'og-image': { label: 'Share image', maxBytes: 2 * 1024 * 1024, types: ['image/png', 'image/jpeg'] },
  'blog-image': { label: 'Cover image', maxBytes: 3 * 1024 * 1024, types: ['image/png', 'image/jpeg', 'image/webp'] },
  'ad-image': { label: 'Ad image', maxBytes: 1024 * 1024, types: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] },
} as const;
export type MediaPurpose = keyof typeof MEDIA_PURPOSES;

const startsWith = (b: Uint8Array, sig: number[], offset = 0) => sig.every((v, i) => b[offset + i] === v);

/** The image type from the file's bytes, or null when it is not a supported image */
export function sniffImage(bytes: Uint8Array): string | null {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith(bytes, [0x47, 0x49, 0x46, 0x38])) return 'image/gif';
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  if (startsWith(bytes, [0x00, 0x00, 0x01, 0x00])) return 'image/x-icon';
  const head = new TextDecoder().decode(bytes.slice(0, 1024)).replace(/^﻿/, '').trimStart().toLowerCase();
  if ((head.startsWith('<svg') || head.startsWith('<?xml')) && head.includes('<svg')) return 'image/svg+xml';
  return null;
}

/** Width and height for PNG, GIF and JPEG files; null for other types */
export function imageSize(bytes: Uint8Array, type: string): { width: number; height: number } | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (type === 'image/png' && bytes.length >= 24) return { width: view.getUint32(16), height: view.getUint32(20) };
  if (type === 'image/gif' && bytes.length >= 10) return { width: view.getUint16(6, true), height: view.getUint16(8, true) };
  if (type === 'image/jpeg') {
    let i = 2;
    while (i + 9 < bytes.length) {
      if (bytes[i] !== 0xff) return null;
      const marker = bytes[i + 1];
      const len = view.getUint16(i + 2);
      // Start-of-frame markers hold the size (C0-CF, except C4 DHT, C8 and CC DAC)
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { height: view.getUint16(i + 5), width: view.getUint16(i + 7) };
      i += 2 + len;
    }
  }
  return null;
}

/** The checked image type, or why the upload is refused */
export function checkUpload(purpose: MediaPurpose, bytes: Uint8Array): { ok: true; type: string } | { ok: false; error: string } {
  const rule = MEDIA_PURPOSES[purpose];
  const type = sniffImage(bytes);
  const allowed = rule.types.map((t) => t.split('/')[1].replace('svg+xml', 'SVG').replace('x-icon', 'ICO').replace('jpeg', 'JPG').toUpperCase()).join(', ');
  if (!type || !(rule.types as readonly string[]).includes(type)) return { ok: false, error: `${rule.label} must be one of: ${allowed}` };
  if (bytes.length > rule.maxBytes) return { ok: false, error: `${rule.label} must be under ${Math.round(rule.maxBytes / 1024)} KB` };
  return { ok: true, type };
}
