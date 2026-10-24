import 'server-only';
import { revalidatePath, revalidateTag } from 'next/cache';
import { invalidateCache } from '@/lib/tool-registry';

/**
 * Makes tool and category changes from the admin panel live straight away: clears the in-memory tool cache and
 * every pre-built page (tool pages, category pages, the homepage, search and the sitemap all list tools).
 */
export function publishToolChange() {
  invalidateCache();
  revalidatePath('/', 'layout');
}

/** Adds fields to a record's list of admin-edited fields (which the catalog seed then leaves alone) */
export const markEdited = (current: string[], fields: string[]) => [...new Set([...current, ...fields])];

/** Makes blog or page changes live straight away: clears their cache and every pre-built page */
export function publishContentChange(tag: 'blog' | 'pages') {
  revalidateTag(tag);
  revalidatePath('/', 'layout');
}
