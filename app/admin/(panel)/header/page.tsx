import { getSiteConfig } from '@/lib/site-config-server';
import { sitePageSuggestions } from '@/lib/site-pages';
import { HeaderForm } from './HeaderForm';

export default async function AdminHeader() {
  const [{ header, announcement }, suggestions] = await Promise.all([getSiteConfig(), sitePageSuggestions()]);
  return <HeaderForm header={header} announcement={announcement} suggestions={suggestions} />;
}
