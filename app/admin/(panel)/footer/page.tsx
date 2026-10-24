import { getSiteConfig } from '@/lib/site-config-server';
import { sitePageSuggestions } from '@/lib/site-pages';
import { FooterForm } from './FooterForm';

export default async function AdminFooter() {
  const [{ footer }, suggestions] = await Promise.all([getSiteConfig(), sitePageSuggestions()]);
  return <FooterForm initial={footer} suggestions={suggestions} />;
}
