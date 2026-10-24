import { prisma } from '@/lib/prisma';
import { CategoriesManager } from './CategoriesManager';

export default async function AdminCategories() {
  const categories = await prisma.toolCategory.findMany({
    orderBy: { sortOrder: 'asc' },
    select: { id: true, name: true, slug: true, description: true, status: true, _count: { select: { tools: { where: { status: 'PUBLISHED' } } } } },
  });
  return (
    <CategoriesManager
      initial={categories.map((c) => ({ id: c.id, name: c.name, description: c.description ?? '', status: c.status }))}
      info={Object.fromEntries(categories.map((c) => [c.id, { slug: c.slug, tools: c._count.tools }]))}
    />
  );
}
