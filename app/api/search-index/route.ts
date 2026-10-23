import { NextResponse } from 'next/server';
import { buildSearchItems } from '@/lib/search-index';

// The header search downloads this the first time it is used; rebuilt at most every 5 minutes
export const revalidate = 300;

export async function GET() {
  return NextResponse.json(await buildSearchItems());
}
