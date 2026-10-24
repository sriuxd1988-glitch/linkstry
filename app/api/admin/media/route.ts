import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin, writeAuditLog } from '@/lib/auth';
import { MEDIA_PURPOSES, checkUpload, imageSize, type MediaPurpose } from '@/lib/media';

/** Uploads a logo, favicon or share image. It is not used on the site until the Branding page is saved. */
export async function POST(request: NextRequest) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  const purpose = form?.get('purpose') as MediaPurpose;
  if (!(file instanceof File) || !(purpose in MEDIA_PURPOSES)) {
    return NextResponse.json({ error: 'Choose an image to upload' }, { status: 400 });
  }
  if (file.size > 4 * 1024 * 1024) return NextResponse.json({ error: 'That file is too large' }, { status: 413 });

  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = checkUpload(purpose, bytes);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });

  const size = imageSize(bytes, check.type);
  const media = await prisma.media.create({
    data: { filename: file.name.slice(0, 200), mimeType: check.type, size: bytes.length, width: size?.width, height: size?.height, data: Buffer.from(bytes), purpose },
    select: { id: true, mimeType: true, size: true, width: true, height: true },
  });
  await writeAuditLog(admin.id, 'upload', 'media', media.id, undefined, { ...media, purpose, filename: file.name });
  return NextResponse.json(media, { status: 201 });
}
