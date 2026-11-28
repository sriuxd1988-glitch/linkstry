import { z } from 'zod';

/**
 * Site-wide settings edited in the admin panel (Branding, Design system), stored as JSON rows in site_settings.
 * Client-safe: types, defaults and validation only. The server reads them with getSiteConfig() in site-config-server.ts.
 */

export const LOGO_ICONS = ['check-circle', 'wrench', 'sparkles', 'zap', 'box', 'layers', 'hammer', 'calculator', 'rocket', 'star', 'hexagon', 'command'] as const;
export type LogoIcon = (typeof LOGO_ICONS)[number];

export const FONTS = {
  inter: 'Inter',
  'inter-tight': 'Inter Tight',
  roboto: 'Roboto',
  'open-sans': 'Open Sans',
  poppins: 'Poppins',
  montserrat: 'Montserrat',
  nunito: 'Nunito',
  'dm-sans': 'DM Sans',
  'plus-jakarta': 'Plus Jakarta Sans',
  'space-grotesk': 'Space Grotesk',
  'ibm-plex': 'IBM Plex Sans',
  lora: 'Lora (serif)',
} as const;
export type FontKey = keyof typeof FONTS;
/** The CSS variable lib/fonts.ts gives each font, e.g. "--font-inter" */
export const fontVar = (key: FontKey) => `--font-${key}`;
const fontKeys = Object.keys(FONTS) as [FontKey, ...FontKey[]];

export const NEUTRALS = ['cool', 'slate', 'gray', 'zinc', 'neutral', 'stone'] as const;
export type Neutral = (typeof NEUTRALS)[number];

export const RADII = { none: 'Square', sm: 'Subtle', md: 'Default', lg: 'Rounded', xl: 'Extra rounded' } as const;
export type Radius = keyof typeof RADII;

const mediaId = z.string().regex(/^[a-z0-9]{10,40}$/i).nullable();
const hex = z.string().regex(/^#[0-9a-f]{6}$/i, 'Use a colour like #864FFE');

export const BrandingSchema = z.object({
  siteName: z.string().trim().min(1, 'Enter a site name').max(40),
  tagline: z.string().trim().max(120),
  description: z.string().trim().max(300),
  logoType: z.enum(['icon', 'image']),
  logoIcon: z.enum(LOGO_ICONS),
  logoImage: mediaId,
  logoShowName: z.boolean(),
  favicon: mediaId,
  ogImage: mediaId,
  contactEmail: z.union([z.literal(''), z.string().trim().email('Enter a valid contact email').max(254)]),
});
export type Branding = z.infer<typeof BrandingSchema>;

export const DesignSchema = z.object({
  primary: hex,
  neutral: z.enum(NEUTRALS),
  radius: z.enum(Object.keys(RADII) as [Radius, ...Radius[]]),
  font: z.enum(fontKeys),
  headingFont: z.enum(fontKeys),
  defaultTheme: z.enum(['system', 'light', 'dark']),
  themeToggle: z.boolean(),
});
export type Design = z.infer<typeof DesignSchema>;

export const DEFAULT_BRANDING: Branding = {
  siteName: 'Linkstry',
  tagline: 'Free Online Tools, Calculators & Converters',
  description: 'Free online tools: EMI, SIP, GST and BMI calculators, image compressor, PDF merger, JSON formatter and unit converters. Private and instant, no sign-up.',
  logoType: 'icon',
  logoIcon: 'check-circle',
  logoImage: null,
  logoShowName: true,
  favicon: null,
  ogImage: null,
  contactEmail: '',
};

export const DEFAULT_DESIGN: Design = {
  primary: '#864FFE',
  neutral: 'cool',
  radius: 'md',
  font: 'inter',
  headingFont: 'inter-tight',
  defaultTheme: 'dark',
  themeToggle: true,
};

// ---------- Header, footer, announcement bar and homepage (Batch A2) ----------

/** A page on this site ("/tools"), a full web address, or an email link. Blocks javascript: and other schemes. */
export const linkHref = z
  .string()
  .trim()
  .min(1, 'Enter a link')
  .max(500)
  .refine((h) => /^\/(?![\/\\])/.test(h) || /^https?:\/\/[^\s]+$/i.test(h) || /^mailto:[^\s@]+@[^\s@]+$/i.test(h), 'Links must start with / (a page on this site), https:// or mailto:');

export const NavLinkSchema = z.object({
  label: z.string().trim().min(1, 'Every link needs a label').max(40),
  href: linkHref,
  newTab: z.boolean(),
});
export type NavLink = z.infer<typeof NavLinkSchema>;

export const HeaderSchema = z.object({
  links: z.array(NavLinkSchema).max(8, 'Use at most 8 header links'),
  showSearch: z.boolean(),
  showLogin: z.boolean(),
});
export type HeaderSettings = z.infer<typeof HeaderSchema>;

export const ANNOUNCEMENT_STYLES = { brand: 'Brand colour', info: 'Blue', success: 'Green', warning: 'Amber', dark: 'Dark' } as const;
export type AnnouncementStyle = keyof typeof ANNOUNCEMENT_STYLES;

/** An exact moment, stored in UTC ("2026-10-24T03:30:00.000Z"); the admin enters it in their own time zone */
const isoDate = z.union([z.literal(''), z.string().datetime({ message: 'Use a valid date and time' })]);

export const AnnouncementSchema = z
  .object({
    enabled: z.boolean(),
    text: z.string().trim().max(160),
    linkLabel: z.string().trim().max(30),
    linkHref: z.union([z.literal(''), linkHref]),
    style: z.enum(Object.keys(ANNOUNCEMENT_STYLES) as [AnnouncementStyle, ...AnnouncementStyle[]]),
    dismissible: z.boolean(),
    startsAt: isoDate,
    endsAt: isoDate,
  })
  .refine((a) => !a.enabled || a.text.length > 0, { message: 'Write the announcement text, or turn the bar off', path: ['text'] })
  .refine((a) => !a.linkLabel || a.linkHref, { message: 'Add the link address, or remove the link text', path: ['linkHref'] })
  .refine((a) => !a.startsAt || !a.endsAt || new Date(a.startsAt) < new Date(a.endsAt), { message: 'The end must be after the start', path: ['endsAt'] });
export type Announcement = z.infer<typeof AnnouncementSchema>;

export const SOCIAL_NETWORKS = { x: 'X (Twitter)', facebook: 'Facebook', instagram: 'Instagram', linkedin: 'LinkedIn', youtube: 'YouTube', github: 'GitHub' } as const;
export type SocialNetwork = keyof typeof SOCIAL_NETWORKS;

const socialUrl = z.union([z.literal(''), z.string().trim().max(300).regex(/^https:\/\/[^\s]+$/i, 'Social links must start with https://')]);

export const FooterColumnSchema = z.object({
  title: z.string().trim().min(1, 'Every column needs a title').max(40),
  links: z.array(NavLinkSchema).max(10, 'Use at most 10 links per column'),
});

export const FooterSchema = z.object({
  about: z.string().trim().max(300),
  columns: z.array(FooterColumnSchema).max(4, 'Use at most 4 columns'),
  social: z.object(Object.fromEntries(Object.keys(SOCIAL_NETWORKS).map((k) => [k, socialUrl])) as Record<SocialNetwork, typeof socialUrl>),
  copyright: z.string().trim().max(200),
});
export type FooterSettings = z.infer<typeof FooterSchema>;

export const HOME_SECTIONS = {
  recent: 'Your recent and favourite tools',
  featured: 'Featured tools',
  categories: 'Browse by category',
  allTools: 'All tool categories',
} as const;
export type HomeSectionId = keyof typeof HOME_SECTIONS;

const HomeSectionSchema = z.object({
  id: z.enum(Object.keys(HOME_SECTIONS) as [HomeSectionId, ...HomeSectionId[]]),
  enabled: z.boolean(),
  title: z.string().trim().max(60),
});

const optionalButton = z.object({ label: z.string().trim().max(30), href: z.union([z.literal(''), linkHref]) }).refine((b) => !b.label || b.href, { message: 'Add the button link, or clear its label', path: ['href'] });

export const HomeSchema = z.object({
  heroTitle: z.string().trim().min(1, 'Enter a headline').max(80),
  heroHighlight: z.string().trim().max(80),
  heroText: z.string().trim().max(300),
  showPopular: z.boolean(),
  primaryButton: optionalButton,
  secondaryButton: optionalButton,
  featuredCount: z.number().int().min(3).max(12),
  sections: z
    .array(HomeSectionSchema)
    .length(Object.keys(HOME_SECTIONS).length)
    .refine((list) => new Set(list.map((s) => s.id)).size === list.length, 'Each section can appear once'),
});
export type HomeSettings = z.infer<typeof HomeSchema>;

const link = (label: string, href: string): NavLink => ({ label, href, newTab: false });

export const DEFAULT_HEADER: HeaderSettings = {
  links: [link('About', '/about'), link('Categories', '/categories'), link('All Tools', '/tools'), link('Pricing', '/pricing'), link('Blog', '/blog'), link('Contact', '/contact')],
  showSearch: true,
  showLogin: true,
};

export const DEFAULT_ANNOUNCEMENT: Announcement = { enabled: false, text: '', linkLabel: '', linkHref: '', style: 'brand', dismissible: true, startsAt: '', endsAt: '' };

export const DEFAULT_FOOTER: FooterSettings = {
  about: '',
  columns: [
    { title: 'Tools', links: [link('All Tools', '/tools'), link('Categories', '/categories'), link('Guides', '/blog'), link('Sitemap', '/sitemap')] },
    { title: 'Company', links: [link('About Us', '/about'), link('Pricing', '/pricing'), link('Contact', '/contact'), link('Suggest a Tool', '/contact?topic=tool-request')] },
    { title: 'Legal', links: [link('Privacy Policy', '/privacy'), link('Terms of Service', '/terms'), link('Cookies Policy', '/cookies')] },
  ],
  social: { x: '', facebook: '', instagram: '', linkedin: '', youtube: '', github: '' },
  copyright: '© {year} {siteName}. All rights reserved.',
};

export const DEFAULT_HOME: HomeSettings = {
  heroTitle: 'Free Online Tools & Utilities',
  heroHighlight: 'To Make Life Easier',
  heroText: '{count} free tools for developers, designers, SEO specialists, and everyday users. No registration, no ads, no tracking. Just useful tools that work.',
  showPopular: true,
  primaryButton: { label: 'Browse All Tools', href: '/tools' },
  secondaryButton: { label: 'View Categories', href: '/categories' },
  featuredCount: 6,
  sections: [
    { id: 'recent', enabled: true, title: '' },
    { id: 'featured', enabled: true, title: 'Featured Tools' },
    { id: 'categories', enabled: true, title: 'Browse by Category' },
    { id: 'allTools', enabled: true, title: 'All Tool Categories' },
  ],
};

/** Fills {year} and {siteName} in the footer copyright line */
export const copyrightText = (template: string, siteName: string, year = new Date().getFullYear()) => template.replaceAll('{year}', String(year)).replaceAll('{siteName}', siteName);

/** Whether the announcement should show at this moment */
export function announcementLive(a: Announcement, now = new Date()) {
  if (!a.enabled || !a.text) return false;
  if (a.startsAt && now < new Date(a.startsAt)) return false;
  if (a.endsAt && now >= new Date(a.endsAt)) return false;
  return true;
}

/** UTC time -> the value a datetime-local input shows, in this browser's time zone */
export function toLocalInput(iso: string) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** A datetime-local input value (this browser's time zone) -> UTC time */
export const fromLocalInput = (value: string) => (value ? new Date(value).toISOString() : '');

// ---------- Plans (Batch A4) ----------

const feature = z.string().trim().min(1, 'Remove empty plan features').max(120);

export const PlansSchema = z
  .object({
    freeName: z.string().trim().min(1, 'Name the free plan').max(30),
    freeDescription: z.string().trim().max(200),
    freeFeatures: z.array(feature).max(10),
    paidName: z.string().trim().min(1, 'Name the paid plan').max(30),
    paidPrice: z.string().trim().max(40),
    paidDescription: z.string().trim().max(200),
    paidFeatures: z.array(feature).max(10),
    /** Off: the paid plan shows as "coming soon" and nobody is asked to buy */
    paidAvailable: z.boolean(),
    buttonLabel: z.string().trim().max(30),
    buttonHref: z.union([z.literal(''), linkHref]),
    pricingPage: z.boolean(),
  })
  .refine((p) => !p.paidAvailable || (p.buttonLabel && p.buttonHref), { message: 'Add the button text and link people use to get the paid plan', path: ['buttonHref'] });
export type PlanSettings = z.infer<typeof PlansSchema>;

export const DEFAULT_PLANS: PlanSettings = {
  freeName: 'Free',
  freeDescription: 'Every free tool, with no limits and no ads.',
  freeFeatures: ['All tools open to everyone', 'Tools that need a free account', 'Save favourite tools'],
  paidName: 'Pro',
  paidPrice: '',
  paidDescription: 'More powerful tools for people who use them every day.',
  paidFeatures: ['Everything in Free', 'Tools on the paid plan', 'Priority support'],
  paidAvailable: false,
  buttonLabel: 'Get Pro',
  buttonHref: '/contact',
  pricingPage: true,
};

// ---------- System and ads (Batch A6) ----------

export const SystemSchema = z.object({
  /** On: visitors see a maintenance page; admins still see and use the site */
  maintenance: z.boolean(),
  maintenanceTitle: z.string().trim().min(1, 'Enter a maintenance heading').max(80),
  maintenanceMessage: z.string().trim().max(400),
  /** Off: nobody new can sign up (by email, Google or Facebook); existing accounts still log in */
  signupsOpen: z.boolean(),
  /** Off: robots.txt and every page ask search engines not to list the site */
  searchVisible: z.boolean(),
  googleVerification: z.string().trim().max(100).regex(/^[A-Za-z0-9_-]*$/, 'Paste only the code from Google’s meta tag (letters, numbers, - and _)'),
  bingVerification: z.string().trim().max(100).regex(/^[A-Za-z0-9]*$/, 'Paste only the code from Bing’s meta tag (letters and numbers)'),
});
export type SystemSettings = z.infer<typeof SystemSchema>;

export const DEFAULT_SYSTEM: SystemSettings = {
  maintenance: false,
  maintenanceTitle: 'We’ll be back soon',
  maintenanceMessage: 'We’re making some improvements. Please check back in a little while.',
  signupsOpen: true,
  searchVisible: true,
  googleVerification: '',
  bingVerification: '',
};

export const AD_PLACEMENTS = {
  'home-middle': 'Homepage, below the headline',
  'tool-top': 'Tool pages, above the tool',
  'tool-bottom': 'Tool pages, below the guide',
  'blog-bottom': 'Blog posts, at the end',
} as const;
export type AdPlacement = keyof typeof AD_PLACEMENTS;

export const AdUnitSchema = z.object({
  id: z.string().regex(/^[a-z0-9]{6,24}$/),
  name: z.string().trim().min(1, 'Name every ad').max(60),
  placement: z.enum(Object.keys(AD_PLACEMENTS) as [AdPlacement, ...AdPlacement[]]),
  image: z.string().regex(/^[a-z0-9]{10,40}$/i, 'Upload an image for every ad'),
  href: linkHref,
  alt: z.string().trim().min(1, 'Describe every ad image (for screen readers)').max(150),
  active: z.boolean(),
});
export type AdUnit = z.infer<typeof AdUnitSchema>;

export const AdsSchema = z.object({
  enabled: z.boolean(),
  /** Paid accounts (and admins) never see ads */
  hideForPaid: z.boolean(),
  units: z.array(AdUnitSchema).max(20, 'Use at most 20 ads'),
});
export type AdSettings = z.infer<typeof AdsSchema>;

export const DEFAULT_ADS: AdSettings = { enabled: false, hideForPaid: true, units: [] };

export interface SiteConfig {
  system: SystemSettings;
  ads: AdSettings;
  plans: PlanSettings;
  branding: Branding;
  design: Design;
  header: HeaderSettings;
  announcement: Announcement;
  footer: FooterSettings;
  home: HomeSettings;
}

export const DEFAULT_CONFIG: SiteConfig = {
  system: DEFAULT_SYSTEM,
  ads: DEFAULT_ADS,
  plans: DEFAULT_PLANS,
  branding: DEFAULT_BRANDING,
  design: DEFAULT_DESIGN,
  header: DEFAULT_HEADER,
  announcement: DEFAULT_ANNOUNCEMENT,
  footer: DEFAULT_FOOTER,
  home: DEFAULT_HOME,
};

/** The parts of the settings every page's browser code needs (the homepage settings stay on the server) */
export type PublicSiteConfig = Omit<SiteConfig, 'home'>;

/** The object schema inside any .refine() wrappers */
function objectShape(schema: z.ZodTypeAny): z.ZodRawShape {
  let s = schema;
  while (s instanceof z.ZodEffects) s = s.innerType();
  return (s as z.ZodObject<z.ZodRawShape>).shape;
}

/**
 * Merges a stored value over the defaults, dropping any field that no longer validates (for example after a
 * setting is renamed). If the result breaks a rule that spans fields, the defaults are used.
 */
export function mergeSection<T extends object>(schema: z.ZodTypeAny, defaults: T, stored: unknown): T {
  if (!stored || typeof stored !== 'object') return defaults;
  const shape = objectShape(schema);
  const out = { ...defaults } as Record<string, unknown>;
  for (const [key, value] of Object.entries(stored as Record<string, unknown>)) {
    const field = shape[key];
    if (field && field.safeParse(value).success) out[key] = field.parse(value);
  }
  return schema.safeParse(out).success ? (out as T) : defaults;
}

export const mediaUrl = (id: string) => `/media/${id}`;

/** The first validation problem, worded for the admin */
export function firstSiteIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return 'Check the form and try again';
  return issue.code === 'invalid_enum_value' || issue.code === 'invalid_type' ? `Choose a valid value for ${issue.path.join('.')}` : issue.message;
}
