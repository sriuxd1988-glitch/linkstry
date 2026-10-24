import { getSiteConfig } from '@/lib/site-config-server';
import { SystemForm } from './SystemForm';

export default async function AdminSettings() {
  const { system } = await getSiteConfig();
  return <SystemForm initial={system} />;
}
