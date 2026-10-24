import { notFound } from 'next/navigation';
import { blogCategoryNames, loadPostForEditor } from '@/lib/content-server';
import { BlogEditor } from '../BlogEditor';

export default async function EditBlogPost({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [data, categories] = await Promise.all([loadPostForEditor(id), blogCategoryNames()]);
  if (!data) notFound();
  return <BlogEditor initial={data.edit} meta={data.meta} categories={categories} />;
}
