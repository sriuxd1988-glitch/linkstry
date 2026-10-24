import { notFound } from 'next/navigation';
import { loadPageForEditor } from '@/lib/content-server';
import { PageEditor } from '../PageEditor';

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const data = await loadPageForEditor((await params).id);
  if (!data) notFound();
  return <PageEditor initial={data.edit} meta={data.meta} />;
}
