import { getSiteSettings } from '@/lib/site-settings';
import { SettingsForm } from './SettingsForm';

export default async function AdminSettings() {
  const settings = await getSiteSettings();
  return <SettingsForm initial={settings} />;
}
