import { getSiteConfig } from '@/lib/site-config-server';
import { DesignForm } from './DesignForm';

export default async function AdminDesign() {
  const { design, branding } = await getSiteConfig();
  return <DesignForm initial={design} branding={branding} />;
}
