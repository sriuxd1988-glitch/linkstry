import { blogCategoryNames } from '@/lib/content-server';
import { BlogEditor } from '../BlogEditor';

export default async function NewBlogPost() {
  return <BlogEditor initial={null} meta={null} categories={await blogCategoryNames()} />;
}
