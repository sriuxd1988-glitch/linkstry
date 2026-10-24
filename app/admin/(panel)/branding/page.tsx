import { getSiteConfig } from '@/lib/site-config-server';
import { BrandingForm } from './BrandingForm';

export default async function AdminBranding() {
  const { branding } = await getSiteConfig();
  return <BrandingForm initial={branding} />;
}
