'use client';

import Link from 'next/link';
import { Facebook, Github, Instagram, Linkedin, Twitter, Youtube, type LucideIcon } from 'lucide-react';
import { SOCIAL_NETWORKS, copyrightText, type SocialNetwork } from '@/lib/site-config';
import { SiteLogoLink, useSiteConfig } from './SiteConfigProvider';

const SOCIAL_ICONS: Record<SocialNetwork, LucideIcon> = { x: Twitter, facebook: Facebook, instagram: Instagram, linkedin: Linkedin, youtube: Youtube, github: Github };

/** The site-wide footer, shared by every public page. Its columns, text and social links come from the Footer settings. */
export function SiteFooter() {
  const { footer, branding } = useSiteConfig();
  const social = (Object.keys(SOCIAL_NETWORKS) as SocialNetwork[]).filter((k) => footer.social[k]);

  return (
    <footer className="mt-12 border-t border-border bg-muted/30">
      <div className="container mx-auto px-4 py-10">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          <div className="col-span-2 md:col-span-1">
            <SiteLogoLink size="sm" className="inline-flex" />
            <p className="mt-2 max-w-xs text-sm text-muted-foreground">{footer.about || branding.description}</p>
            {social.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-1" aria-label="Follow us">
                {social.map((k) => {
                  const Icon = SOCIAL_ICONS[k];
                  return (
                    <li key={k}>
                      <a href={footer.social[k]} target="_blank" rel="noopener me" className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground" aria-label={SOCIAL_NETWORKS[k]}>
                        <Icon className="h-[18px] w-[18px]" aria-hidden />
                      </a>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          {footer.columns.map((g, i) => (
            <nav key={`${i}-${g.title}`} aria-label={g.title}>
              <h2 className="mb-3 text-sm font-semibold">{g.title}</h2>
              <ul className="space-y-2 text-sm">
                {g.links.map((l, j) => (
                  <li key={`${j}-${l.href}`}>
                    <Link href={l.href} {...(l.newTab ? { target: '_blank', rel: 'noopener' } : {})} className="text-muted-foreground hover:text-foreground">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        {footer.copyright && (
          <div className="mt-8 border-t border-border pt-6 text-center text-sm text-muted-foreground">
            <p>{copyrightText(footer.copyright, branding.siteName)}</p>
          </div>
        )}
      </div>
    </footer>
  );
}
