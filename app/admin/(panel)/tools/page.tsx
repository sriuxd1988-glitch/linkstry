import { prisma } from '@/lib/prisma';
import { ToolsTable, type ToolRow } from './ToolsTable';

export default async function AdminTools({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = '' } = await searchParams;
  const [tools, categories] = await Promise.all([
    prisma.tool.findMany({
      select: { id: true, slug: true, name: true, status: true, access: true, featured: true, mode: true, updatedAt: true, editedFields: true, category: { select: { id: true, name: true } } },
      orderBy: [{ category: { sortOrder: 'asc' } }, { sortOrder: 'asc' }, { name: 'asc' }],
    }),
    prisma.toolCategory.findMany({ select: { id: true, name: true }, orderBy: { sortOrder: 'asc' } }),
  ]);
  const rows: ToolRow[] = tools.map((t) => ({ ...t, updatedAt: t.updatedAt.toISOString(), edited: t.editedFields.length > 0 }));
  return <ToolsTable tools={rows} categories={categories} initialQuery={q.slice(0, 100)} />;
}
