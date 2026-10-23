import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAdmin, writeAuditLog } from '@/lib/auth';
import { SITE_SETTING_KEYS } from '@/lib/site-settings';

const SettingsSchema = z.object(
  Object.fromEntries(SITE_SETTING_KEYS.map((key) => [key, z.string().trim().max(500).optional()]))
);

export async function PUT(request: NextRequest) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const parsed = SettingsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid input' }, { status: 400 });
  }

  for (const [key, value] of Object.entries(parsed.data)) {
    if (value === undefined) continue;
    await prisma.siteSetting.upsert({
      where: { key },
      update: { value },
      create: { key, value, type: 'STRING' },
    });
  }

  await writeAuditLog(admin.id, 'update', 'settings', 'site', undefined, parsed.data);
  return NextResponse.json({ success: true });
}
