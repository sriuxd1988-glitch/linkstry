import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';

export async function GET(request: NextRequest) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const categories = await prisma.toolCategory.findMany({
    include: { _count: { select: { tools: true } } },
    orderBy: { sortOrder: 'asc' },
  });
  return NextResponse.json({ categories });
}
