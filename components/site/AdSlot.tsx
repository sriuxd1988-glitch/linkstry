'use client';

import { useEffect, useState } from 'react';
import { mediaUrl, type AdPlacement, type AdUnit } from '@/lib/site-config';
import { cn } from '@/lib/utils';
import { useSiteConfig } from './SiteConfigProvider';
import { useMe } from './useMe';

/**
 * A banner ad from the Ads settings, for one place on the page. When several ads share a place, one is picked at
 * random on each visit. Paid accounts and admins don't see ads when "Hide ads for paid accounts" is on.
 * Chosen after the page loads, so pre-built pages stay the same for everyone.
 */
export function AdSlot({ placement, className }: { placement: AdPlacement; className?: string }) {
  const { ads } = useSiteConfig();
  const me = useMe();
  const [ad, setAd] = useState<AdUnit | null>(null);

  const candidates = ads.enabled ? ads.units.filter((u) => u.active && u.placement === placement) : [];
  const key = candidates.map((c) => c.id).join(',');
  useEffect(() => {
    setAd(candidates.length ? candidates[Math.floor(Math.random() * candidates.length)] : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-pick only when the set of ads changes
  }, [key]);

  // Wait for the sign-in check when paid accounts are ad-free, so they never see a flash of an ad
  if (!ad || (ads.hideForPaid && (me === undefined || me?.user?.plan === 'paid' || me?.user?.plan === 'admin'))) return null;

  const external = /^(https?:|mailto:)/i.test(ad.href);
  return (
    <aside className={cn('my-6', className)} aria-label="Advertisement">
      <p className="mb-1 text-[11px] uppercase tracking-wider text-muted-foreground">Advertisement</p>
      <a href={ad.href} {...(external ? { target: '_blank', rel: 'sponsored noopener' } : { rel: 'sponsored' })} className="block overflow-hidden rounded-xl border border-border">
        {/* eslint-disable-next-line @next/next/no-img-element -- uploaded ad image, served as it is */}
        <img src={mediaUrl(ad.image)} alt={ad.alt} className="mx-auto h-auto max-h-64 w-full object-contain" loading="lazy" />
      </a>
    </aside>
  );
}
