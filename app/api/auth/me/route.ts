import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/user-auth';
import { isConfigured } from '@/lib/oauth';

/** The signed-in user (or null) and which social sign-ins are switched on, for the header button and popup */
export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json(
    {
      user: user && { name: user.name, email: user.email, plan: user.plan },
      providers: { google: isConfigured('google'), facebook: isConfigured('facebook') },
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
