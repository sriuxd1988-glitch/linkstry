import { prisma } from '@/lib/prisma';
import { getSiteConfig } from '@/lib/site-config-server';
import { sitePageSuggestions } from '@/lib/site-pages';
import { HomepageForm } from './HomepageForm';

export default async function AdminHomepage() {
  const [{ home }, suggestions, toolCount, featuredCount] = await Promise.all([
    getSiteConfig(),
    sitePageSuggestions(),
    prisma.tool.count({ where: { status: 'PUBLISHED' } }),
    prisma.tool.count({ where: { status: 'PUBLISHED', featured: true } }),
  ]);
  return <HomepageForm initial={home} suggestions={suggestions} toolCount={toolCount} featuredAvailable={featuredCount} />;
}
