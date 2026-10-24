import { Box, Calculator, CheckCircle, Command, Hammer, Hexagon, Layers, Rocket, Sparkles, Star, Wrench, Zap, type LucideIcon } from 'lucide-react';
import { mediaUrl, type Branding, type LogoIcon } from '@/lib/site-config';
import { cn } from '@/lib/utils';

export const LOGO_ICON_COMPONENTS: Record<LogoIcon, LucideIcon> = {
  'check-circle': CheckCircle,
  wrench: Wrench,
  sparkles: Sparkles,
  zap: Zap,
  box: Box,
  layers: Layers,
  hammer: Hammer,
  calculator: Calculator,
  rocket: Rocket,
  star: Star,
  hexagon: Hexagon,
  command: Command,
};

type LogoProps = Pick<Branding, 'siteName' | 'logoType' | 'logoIcon' | 'logoImage' | 'logoShowName'>;

/** The site logo from the Branding settings: an icon or an uploaded image, with or without the site name */
export function BrandLogo({ branding, size = 'md', className }: { branding: LogoProps; size?: 'sm' | 'md'; className?: string }) {
  const Icon = LOGO_ICON_COMPONENTS[branding.logoIcon] ?? CheckCircle;
  const image = branding.logoType === 'image' && branding.logoImage;
  const showName = !image || branding.logoShowName;
  return (
    <span className={cn('flex items-center gap-1.5 font-bold text-primary sm:gap-2', size === 'md' ? 'text-xl sm:text-2xl' : 'text-lg', className)}>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- uploaded logos are served as-is from /media
        <img src={mediaUrl(branding.logoImage!)} alt={showName ? '' : branding.siteName} className={size === 'md' ? 'h-7 w-auto max-w-[160px] sm:h-8' : 'h-6 w-auto max-w-[120px]'} />
      ) : (
        <Icon className={size === 'md' ? 'h-5 w-5 sm:h-6 sm:w-6' : 'h-5 w-5'} aria-hidden />
      )}
      {showName && <span>{branding.siteName}</span>}
    </span>
  );
}
