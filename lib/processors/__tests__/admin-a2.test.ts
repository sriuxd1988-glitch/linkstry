import { describe, expect, it } from 'vitest';
import {
  AnnouncementSchema,
  DEFAULT_ANNOUNCEMENT,
  DEFAULT_FOOTER,
  DEFAULT_HEADER,
  DEFAULT_HOME,
  FooterSchema,
  HeaderSchema,
  HomeSchema,
  announcementLive,
  copyrightText,
  fromLocalInput,
  toLocalInput,
  linkHref,
  mergeSection,
} from '@/lib/site-config';

const ok = (href: string) => linkHref.safeParse(href).success;

describe('menu links', () => {
  it('accepts site pages, web addresses and email links', () => {
    for (const h of ['/', '/tools', '/contact?topic=tool-request', '/categories/calculators#top', 'https://example.com/a?b=1', 'http://example.com', 'mailto:hello@example.com']) expect(ok(h), h).toBe(true);
  });

  it('refuses scripts and look-alike addresses', () => {
    for (const h of ['javascript:alert(1)', 'JAVASCRIPT:alert(1)', 'data:text/html,hi', '//evil.example', '/\\evil.example', 'tools', 'https://exa mple.com', '']) expect(ok(h), h).toBe(false);
  });

  it('limits the header to 8 links, each with a label', () => {
    const link = { label: 'A', href: '/a', newTab: false };
    expect(HeaderSchema.safeParse({ ...DEFAULT_HEADER, links: Array(8).fill(link) }).success).toBe(true);
    expect(HeaderSchema.safeParse({ ...DEFAULT_HEADER, links: Array(9).fill(link) }).success).toBe(false);
    expect(HeaderSchema.safeParse({ ...DEFAULT_HEADER, links: [{ ...link, label: ' ' }] }).success).toBe(false);
  });
});

describe('announcement bar', () => {
  const base = { ...DEFAULT_ANNOUNCEMENT, enabled: true, text: 'New calculators' };

  it('shows only when on, with text, inside its schedule', () => {
    const now = new Date('2026-10-24T12:00:00Z');
    expect(announcementLive(base, now)).toBe(true);
    expect(announcementLive({ ...base, enabled: false }, now)).toBe(false);
    expect(announcementLive({ ...base, text: '' }, now)).toBe(false);
    expect(announcementLive({ ...base, startsAt: '2026-10-25T09:00:00.000Z' }, now)).toBe(false);
    expect(announcementLive({ ...base, endsAt: '2026-10-24T11:59:00.000Z' }, now)).toBe(false);
    expect(announcementLive({ ...base, startsAt: '2026-10-24T09:00:00.000Z', endsAt: '2026-10-24T18:00:00.000Z' }, now)).toBe(true);
  });

  it('stores schedule times as exact moments and shows them in local time', () => {
    const iso = fromLocalInput('2026-10-24T09:30');
    expect(iso).toMatch(/Z$/);
    expect(new Date(iso).getHours()).toBe(9);
    expect(toLocalInput(iso)).toBe('2026-10-24T09:30');
    expect(fromLocalInput('')).toBe('');
    expect(AnnouncementSchema.safeParse({ ...base, startsAt: '2026-10-24T09:30' }).success).toBe(false);
  });

  it('checks the message, link and dates', () => {
    expect(AnnouncementSchema.safeParse(base).success).toBe(true);
    expect(AnnouncementSchema.safeParse({ ...base, text: '' }).success).toBe(false);
    expect(AnnouncementSchema.safeParse({ ...base, enabled: false, text: '' }).success).toBe(true);
    expect(AnnouncementSchema.safeParse({ ...base, linkLabel: 'Read more', linkHref: '' }).success).toBe(false);
    expect(AnnouncementSchema.safeParse({ ...base, startsAt: '2026-10-25T09:00:00.000Z', endsAt: '2026-10-24T09:00:00.000Z' }).success).toBe(false);
  });

  it('falls back to the defaults when stored settings break a rule', () => {
    expect(mergeSection(AnnouncementSchema, DEFAULT_ANNOUNCEMENT, { enabled: true, text: '' })).toEqual(DEFAULT_ANNOUNCEMENT);
    expect(mergeSection(AnnouncementSchema, DEFAULT_ANNOUNCEMENT, { ...base, style: 'neon' })).toEqual({ ...base, style: 'brand' });
  });
});

describe('footer', () => {
  it('fills in the copyright line', () => {
    expect(copyrightText(DEFAULT_FOOTER.copyright, 'ToolNest', 2027)).toBe('© 2027 ToolNest. All rights reserved.');
    expect(copyrightText('{siteName} {year} - {siteName}', 'A', 2026)).toBe('A 2026 - A');
  });

  it('only accepts https social links and up to 4 columns', () => {
    expect(FooterSchema.safeParse(DEFAULT_FOOTER).success).toBe(true);
    expect(FooterSchema.safeParse({ ...DEFAULT_FOOTER, social: { ...DEFAULT_FOOTER.social, x: 'http://x.com/me' } }).success).toBe(false);
    expect(FooterSchema.safeParse({ ...DEFAULT_FOOTER, columns: Array(5).fill(DEFAULT_FOOTER.columns[0]) }).success).toBe(false);
  });
});

describe('homepage', () => {
  it('keeps every section exactly once', () => {
    expect(HomeSchema.safeParse(DEFAULT_HOME).success).toBe(true);
    const dup = [...DEFAULT_HOME.sections.slice(0, 3), DEFAULT_HOME.sections[0]];
    expect(HomeSchema.safeParse({ ...DEFAULT_HOME, sections: dup }).success).toBe(false);
    expect(HomeSchema.safeParse({ ...DEFAULT_HOME, sections: DEFAULT_HOME.sections.slice(1) }).success).toBe(false);
  });

  it('needs a link for a button with text', () => {
    expect(HomeSchema.safeParse({ ...DEFAULT_HOME, primaryButton: { label: 'Go', href: '' } }).success).toBe(false);
    expect(HomeSchema.safeParse({ ...DEFAULT_HOME, secondaryButton: { label: '', href: '' } }).success).toBe(true);
    expect(HomeSchema.safeParse({ ...DEFAULT_HOME, featuredCount: 20 }).success).toBe(false);
  });
});
