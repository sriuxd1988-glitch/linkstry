import 'server-only';
import { prisma } from '@/lib/prisma';

/** Pages on this site, offered in the admin link editors' dropdowns */
export async function sitePageSuggestions(): Promise<{ href: string; label: string }[]> {
  const categories = await prisma.toolCategory.findMany({ where: { status: 'ACTIVE' }, orderBy: { sortOrder: 'asc' }, select: { slug: true, name: true } });
  return [
    { href: '/', label: 'Home' },
    { href: '/tools', label: 'All Tools' },
    { href: '/categories', label: 'Categories' },
    { href: '/blog', label: 'Blog' },
    { href: '/about', label: 'About' },
    { href: '/contact', label: 'Contact' },
    { href: '/contact?topic=tool-request', label: 'Suggest a Tool' },
    { href: '/privacy', label: 'Privacy Policy' },
    { href: '/terms', label: 'Terms of Service' },
    { href: '/cookies', label: 'Cookies Policy' },
    { href: '/sitemap', label: 'Sitemap' },
    { href: '/dashboard', label: 'Dashboard' },
    ...categories.map((c) => ({ href: `/categories/${c.slug}`, label: c.name })),
  ];
}
