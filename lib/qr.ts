/**
 * QR code helpers shared by the QR Code Generator and Decoder: building the text a QR code carries
 * for Wi-Fi, contacts, email and so on, reading it back, and drawing the code as SVG.
 * Pure functions, unit-tested.
 */

export type QrContentType = 'url' | 'text' | 'wifi' | 'email' | 'phone' | 'sms' | 'vcard';
export type QrErrorLevel = 'L' | 'M' | 'Q' | 'H';

export interface QrFields {
  text?: string;
  url?: string;
  ssid?: string;
  password?: string;
  encryption?: 'WPA' | 'WEP' | 'nopass';
  hidden?: boolean;
  email?: string;
  subject?: string;
  body?: string;
  phone?: string;
  message?: string;
  firstName?: string;
  lastName?: string;
  org?: string;
  jobTitle?: string;
  tel?: string;
  contactEmail?: string;
  website?: string;
  address?: string;
}

/** Wi-Fi QR fields escape \ ; , : and " with a backslash */
const wifiEscape = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');
/** vCard text values escape \ ; , and newlines */
const vcardEscape = (s: string) => s.replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');

/** The text to encode for each kind of QR code */
export function buildQrPayload(type: QrContentType, f: QrFields): string {
  switch (type) {
    case 'url': {
      const url = (f.url ?? '').trim();
      // "example.com" -> "https://example.com", so phones open it as a link
      return url && !/^[a-z][a-z0-9+.-]*:/i.test(url) ? `https://${url}` : url;
    }
    case 'wifi': {
      const ssid = f.ssid ?? '';
      if (!ssid) return '';
      const enc = f.encryption ?? 'WPA';
      const parts = [`T:${enc}`, `S:${wifiEscape(ssid)}`];
      if (enc !== 'nopass' && f.password) parts.push(`P:${wifiEscape(f.password)}`);
      if (f.hidden) parts.push('H:true');
      return `WIFI:${parts.join(';')};;`;
    }
    case 'email': {
      const to = (f.email ?? '').trim();
      if (!to) return '';
      const q = new URLSearchParams();
      if (f.subject) q.set('subject', f.subject);
      if (f.body) q.set('body', f.body);
      // URLSearchParams encodes spaces as "+", which mail apps show literally
      const query = q.toString().replace(/\+/g, '%20');
      return `mailto:${to}${query ? `?${query}` : ''}`;
    }
    case 'phone': {
      const n = (f.phone ?? '').replace(/[^\d+]/g, '');
      return n ? `tel:${n}` : '';
    }
    case 'sms': {
      const n = (f.phone ?? '').replace(/[^\d+]/g, '');
      return n ? `SMSTO:${n}:${f.message ?? ''}` : '';
    }
    case 'vcard': {
      const first = (f.firstName ?? '').trim();
      const last = (f.lastName ?? '').trim();
      if (!first && !last && !f.org) return '';
      const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:${vcardEscape(last)};${vcardEscape(first)};;;`, `FN:${vcardEscape([first, last].filter(Boolean).join(' ') || f.org || '')}`];
      if (f.org) lines.push(`ORG:${vcardEscape(f.org)}`);
      if (f.jobTitle) lines.push(`TITLE:${vcardEscape(f.jobTitle)}`);
      if (f.tel) lines.push(`TEL;TYPE=CELL:${f.tel.replace(/[^\d+]/g, '')}`);
      if (f.contactEmail) lines.push(`EMAIL:${f.contactEmail.trim()}`);
      if (f.website) lines.push(`URL:${buildQrPayload('url', { url: f.website })}`);
      if (f.address) lines.push(`ADR;TYPE=WORK:;;${vcardEscape(f.address)};;;;`);
      lines.push('END:VCARD');
      return lines.join('\n');
    }
    default:
      return f.text ?? '';
  }
}

export interface ParsedQr {
  kind: 'URL' | 'Wi-Fi network' | 'Email' | 'Phone number' | 'SMS' | 'Contact (vCard)' | 'Location' | 'Text';
  fields: [string, string][];
}

/** Splits on a separator that is not escaped with a backslash, and removes the escapes */
function splitEscaped(s: string, sep: string): string[] {
  const out: string[] = [];
  let cur = '';
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\' && i + 1 < s.length) cur += s[++i];
    else if (s[i] === sep) {
      out.push(cur);
      cur = '';
    } else cur += s[i];
  }
  out.push(cur);
  return out;
}

/** Works out what a decoded QR code contains, and pulls out the useful fields */
export function parseQrPayload(raw: string): ParsedQr {
  const text = raw.trim();
  if (/^WIFI:/i.test(text)) {
    const fields: Record<string, string> = {};
    for (const part of splitEscaped(text.slice(5), ';')) {
      const i = part.indexOf(':');
      if (i > 0) fields[part.slice(0, i).toUpperCase()] = part.slice(i + 1);
    }
    const security = fields.T ? (fields.T.toLowerCase() === 'nopass' ? 'None (open network)' : fields.T) : 'Not specified';
    return {
      kind: 'Wi-Fi network',
      fields: [
        ['Network name (SSID)', fields.S ?? ''],
        ['Password', fields.P ?? '(none)'],
        ['Security', security],
        ...(fields.H === 'true' ? ([['Hidden network', 'Yes']] as [string, string][]) : []),
      ],
    };
  }
  if (/^BEGIN:VCARD/i.test(text)) {
    const fields: [string, string][] = [];
    const unescape = (v: string) => v.replace(/\\n/gi, '\n').replace(/\\([\\;,])/g, '$1');
    // Folded lines (continuations start with a space) belong to the previous line
    for (const line of text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/)) {
      const i = line.indexOf(':');
      if (i < 0) continue;
      const key = line.slice(0, i).split(';')[0].toUpperCase();
      const value = line.slice(i + 1);
      const label: Record<string, string> = { FN: 'Name', ORG: 'Organisation', TITLE: 'Job title', TEL: 'Phone', EMAIL: 'Email', URL: 'Website', ADR: 'Address', NOTE: 'Note' };
      if (!label[key]) continue;
      const v = key === 'ADR' ? splitEscaped(value, ';').filter(Boolean).join(', ') : unescape(value);
      fields.push([label[key], v]);
    }
    return { kind: 'Contact (vCard)', fields };
  }
  if (/^MATMSG:/i.test(text)) {
    const get = (k: string) => text.match(new RegExp(`${k}:([^;]*)`, 'i'))?.[1] ?? '';
    return { kind: 'Email', fields: [['To', get('TO')], ['Subject', get('SUB')], ['Message', get('BODY')]] };
  }
  if (/^mailto:/i.test(text)) {
    const [to, query = ''] = text.slice(7).split('?');
    const q = new URLSearchParams(query);
    return {
      kind: 'Email',
      fields: [['To', decodeURIComponent(to)], ...(q.get('subject') ? ([['Subject', q.get('subject')!]] as [string, string][]) : []), ...(q.get('body') ? ([['Message', q.get('body')!]] as [string, string][]) : [])],
    };
  }
  if (/^tel:/i.test(text)) return { kind: 'Phone number', fields: [['Number', text.slice(4)]] };
  if (/^(SMSTO|SMS):/i.test(text)) {
    const [, number = '', ...msg] = text.split(':');
    return { kind: 'SMS', fields: [['To', number], ['Message', msg.join(':')]] };
  }
  if (/^geo:/i.test(text)) {
    const [lat = '', lng = ''] = text.slice(4).split('?')[0].split(',');
    return { kind: 'Location', fields: [['Latitude', lat], ['Longitude', lng]] };
  }
  if (/^https?:\/\//i.test(text)) {
    try {
      const u = new URL(text);
      return { kind: 'URL', fields: [['Website', u.hostname], ['Link', text]] };
    } catch {
      // not a valid URL after all
    }
  }
  return { kind: 'Text', fields: [] };
}

/** Draws a QR module matrix as a crisp SVG: one path for all dark modules, plus an optional background */
export function qrToSvg(modules: boolean[][], opts: { margin: number; dark: string; light: string; size?: number }): string {
  const n = modules.length;
  const total = n + opts.margin * 2;
  let path = '';
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!modules[y][x]) continue;
      // Merge runs of dark modules on the same row into one rectangle
      let run = 1;
      while (x + run < n && modules[y][x + run]) run++;
      path += `M${x + opts.margin} ${y + opts.margin}h${run}v1h-${run}z`;
      x += run - 1;
    }
  }
  const size = opts.size ? ` width="${opts.size}" height="${opts.size}"` : '';
  const bg = opts.light === 'transparent' ? '' : `<rect width="100%" height="100%" fill="${opts.light}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}"${size} shape-rendering="crispEdges">${bg}<path fill="${opts.dark}" d="${path}"/></svg>`;
}

/** WCAG contrast ratio between two #rrggbb colours (1 to 21) */
export function contrastRatio(a: string, b: string): number {
  const lum = (hex: string) => {
    const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  };
  const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Relative luminance check: QR readers expect dark modules on a light background */
export function isInverted(dark: string, light: string): boolean {
  const y = (hex: string) => 0.299 * parseInt(hex.slice(1, 3), 16) + 0.587 * parseInt(hex.slice(3, 5), 16) + 0.114 * parseInt(hex.slice(5, 7), 16);
  return y(dark) > y(light);
}
