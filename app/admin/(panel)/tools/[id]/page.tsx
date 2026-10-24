import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { loadToolForEditor } from '@/lib/tool-editor-server';
import { ToolEditor } from './ToolEditor';

export default async function AdminToolEdit({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [data, categories] = await Promise.all([loadToolForEditor(id), prisma.toolCategory.findMany({ select: { id: true, name: true }, orderBy: { sortOrder: 'asc' } })]);
  if (!data) notFound();
  return <ToolEditor initial={data.edit} meta={data.meta} categories={categories} />;
}
