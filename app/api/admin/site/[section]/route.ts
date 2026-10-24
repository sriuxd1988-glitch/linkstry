import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin, writeAuditLog } from '@/lib/auth';
import { AnnouncementSchema, BrandingSchema, DesignSchema, FooterSchema, HeaderSchema, HomeSchema, PlansSchema, SystemSchema, AdsSchema, firstSiteIssue } from '@/lib/site-config';
import { getSiteConfig, saveSiteSection } from '@/lib/site-config-server';

const SCHEMAS = { branding: BrandingSchema, design: DesignSchema, header: HeaderSchema, announcement: AnnouncementSchema, footer: FooterSchema, home: HomeSchema, plans: PlansSchema, system: SystemSchema, ads: AdsSchema } as const;
type Section = keyof typeof SCHEMAS;

/** Saves one settings section (Branding, Design system, Header, Footer, Homepage...) and publishes it to every page */
export async function PUT(request: NextRequest, { params }: { params: Promise<{ section: string }> }) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const { section } = await params;
  if (!(section in SCHEMAS)) return NextResponse.json({ error: 'Unknown section' }, { status: 404 });

  const parsed = SCHEMAS[section as Section].safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: firstSiteIssue(parsed.error) }, { status: 400 });

  if (section === 'ads') {
    const ids = AdsSchema.parse(parsed.data).units.map((u) => u.image);
    if ((await prisma.media.count({ where: { id: { in: ids } } })) !== new Set(ids).size) return NextResponse.json({ error: 'An ad image is missing. Upload it again.' }, { status: 400 });
  }

  if (section === 'branding') {
    const b = BrandingSchema.parse(parsed.data);
    const ids = [b.logoImage, b.favicon, b.ogImage].filter((id): id is string => !!id);
    const found = await prisma.media.count({ where: { id: { in: ids } } });
    if (found !== new Set(ids).size) return NextResponse.json({ error: 'An uploaded image is missing. Upload it again.' }, { status: 400 });
    if (b.logoType === 'image' && !b.logoImage) return NextResponse.json({ error: 'Upload a logo image, or choose an icon logo' }, { status: 400 });
  }

  const before = (await getSiteConfig())[section as Section];
  await saveSiteSection(section as Section, parsed.data);
  await writeAuditLog(admin.id, 'update', 'site', section, before, parsed.data);

  if (section === 'branding') await removeUnusedMedia();
  if (section === 'ads') {
    // Ad images no longer used by any ad (older than a day, so an upload in another tab survives)
    const keep = AdsSchema.parse(parsed.data).units.map((u) => u.image);
    await prisma.media.deleteMany({ where: { purpose: 'ad-image', id: { notIn: keep }, createdAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } } });
  }
  return NextResponse.json({ success: true, [section]: parsed.data });
}

/**
 * Deletes branding uploads (logo, favicon, share image) the saved branding no longer uses. Older than a day only, so an
 * upload in another tab survives; other uploads, such as blog covers, are never touched here.
 */
async function removeUnusedMedia() {
  const { branding } = await getSiteConfig();
  const keep = [branding.logoImage, branding.favicon, branding.ogImage].filter((id): id is string => !!id);
  await prisma.media.deleteMany({ where: { purpose: { in: ['logo', 'favicon', 'og-image'] }, id: { notIn: keep }, createdAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } } });
}
