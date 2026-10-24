'use client';

import { useEffect, useState } from 'react';
import type { OAuthProvider, Plan } from '@/lib/account';

export interface Me {
  user: { name: string | null; email: string; plan: Plan } | null;
  providers: Record<OAuthProvider, boolean>;
}

// One request per page load, shared by the header button, tool locks and anything else that asks
let pending: Promise<Me | null> | null = null;

function loadMe() {
  pending ??= fetch('/api/auth/me')
    .then((r) => (r.ok ? (r.json() as Promise<Me>) : null))
    .catch(() => null);
  return pending;
}

/** Who is signed in, looked up in the browser (pages are pre-built). `undefined` while loading. */
export function useMe(): Me | null | undefined {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    loadMe().then((m) => live && setMe(m));
    return () => {
      live = false;
    };
  }, []);
  return me;
}
