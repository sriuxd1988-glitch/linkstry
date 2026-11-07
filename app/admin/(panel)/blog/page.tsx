import Link from 'next/link';
import { format } from 'date-fns';
import type { Prisma } from '@prisma/client';
import { ChevronLeft, ChevronRight, ExternalLink, FileText, PencilLine, Plus, Search, X } from 'lucide-react';
import { PageHeader, inputClass } from '@/components/admin/ui';
import { ContentStatusBadge } from '@/components/admin/ContentStatus';
import { STATUS_OPTIONS, type ContentStatus } from '@/lib/content-editor';
import { blogCategoryNames } from '@/lib/content-server';
import { prisma } from '@/lib/prisma';
import { cn } from '@/lib/utils';

const PER_PAGE = 30;

export default async function AdminBlog({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await searchParams;
  const q = (p.q ?? '').trim().slice(0, 100);
  const kind = p.kind === 'POST' || p.kind === 'GUIDE' ? p.kind : undefined;
  const status = p.status && p.status in STATUS_OPTIONS ? (p.status as ContentStatus) : undefined;
  const category = p.category?.slice(0, 40) || undefined;
  const page = Math.max(1, Number.parseInt(p.page ?? '1', 10) || 1);

  const where: Prisma.BlogPostWhereInput = {
    ...(q ? { OR: [{ title: { contains: q, mode: 'insensitive' } }, { slug: { contains: q.toLowerCase() } }] } : {}),
    ...(kind ? { kind } : {}),
    ...(status ? { status } : {}),
    ...(category ? { category } : {}),
  };
  const [posts, total, counts, categories] = await Promise.all([
    prisma.blogPost.findMany({
      where,
      orderBy: [{ kind: 'desc' }, { publishedAt: 'desc' }, { sortOrder: 'asc' }],
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      select: { id: true, slug: true, kind: true, title: true, category: true, status: true, publishedAt: true, updatedAt: true, editedFields: true },
    }),
    prisma.blogPost.count({ where }),
    prisma.blogPost.groupBy({ by: ['kind'], _count: { _all: true } }),
    blogCategoryNames(),
  ]);
  const count = (k?: 'POST' | 'GUIDE') => (k ? (counts.find((c) => c.kind === k)?._count._all ?? 0) : counts.reduce((n, c) => n + c._count._all, 0));
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const now = new Date();
  const href = (o: Record<string, string | number | undefined>) => {
    const next = { q, kind, status, category, page, ...o };
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) if (v && !(k === 'page' && v === 1)) sp.set(k, String(v));
    return `/admin/blog${sp.size ? `?${sp}` : ''}`;
  };
  const filtered = !!(q || kind || status || category);

  return (
    <div className="max-w-6xl">
      <PageHeader title="Blog" description="Your articles and the guide written for every tool. Write new articles, edit guides’ titles, covers and intros, or hide posts.">
        <Link href="/admin/blog/new" className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover">
          <Plus className="h-4 w-4" aria-hidden /> New article
        </Link>
      </PageHeader>

      <nav className="mb-4 flex flex-wrap gap-2" aria-label="Filter by type">
        {([undefined, 'POST', 'GUIDE'] as const).map((k) => (
          <Link
            key={k ?? 'all'}
            href={href({ kind: k, page: 1 })}
            aria-current={kind === k ? 'page' : undefined}
            className={cn('rounded-full border px-3 py-1 text-sm', kind === k ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-accent')}
          >
            {k === 'POST' ? 'Articles' : k === 'GUIDE' ? 'Tool guides' : 'All'} <span className="opacity-70">{count(k)}</span>
          </Link>
        ))}
      </nav>

      <form action="/admin/blog" className="mb-4 flex flex-wrap items-center gap-2">
        {kind && <input type="hidden" name="kind" value={kind} />}
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input name="q" defaultValue={q} placeholder="Search titles" aria-label="Search posts" className={cn(inputClass, 'pl-9')} />
        </div>
        <select name="category" defaultValue={category ?? ''} aria-label="Filter by category" className={cn(inputClass, 'w-auto')}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select name="status" defaultValue={status ?? ''} aria-label="Filter by status" className={cn(inputClass, 'w-auto')}>
          <option value="">Any status</option>
          {Object.entries(STATUS_OPTIONS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover">
          Search
        </button>
        {filtered && (
          <Link href="/admin/blog" className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground">
            <X className="h-4 w-4" aria-hidden /> Clear
          </Link>
        )}
      </form>

      {posts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center text-muted-foreground">
          <FileText className="mx-auto h-8 w-8" aria-hidden />
          <p className="mt-2">{filtered ? 'No posts match.' : 'No posts yet.'}</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Title</th>
                <th className="px-4 py-2.5 font-medium">Type</th>
                <th className="px-4 py-2.5 font-medium">Category</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Updated</th>
                <th className="px-4 py-2.5">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {posts.map((post) => {
                const scheduled = post.status === 'PUBLISHED' && post.publishedAt > now;
                return (
                  <tr key={post.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <Link href={`/admin/blog/${post.id}`} className="font-medium hover:text-primary">
                        {post.title}
                      </Link>
                      <p className="font-mono text-xs text-muted-foreground">
                        /blog/{post.slug}
                        {post.editedFields.length > 0 && <span className="ml-2 font-sans">· edited</span>}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{post.kind === 'POST' ? 'Article' : 'Tool guide'}</td>
                    <td className="px-4 py-3 text-muted-foreground">{post.category}</td>
                    <td className="px-4 py-3">
                      <ContentStatusBadge status={post.status} scheduled={scheduled} />
                      {scheduled && <p className="mt-0.5 text-xs text-muted-foreground">{format(post.publishedAt, 'd MMM yyyy, HH:mm')}</p>}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{format(post.updatedAt, 'd MMM yyyy')}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Link href={`/admin/blog/${post.id}`} aria-label={`Edit ${post.title}`} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
                          <PencilLine className="h-4 w-4" />
                        </Link>
                        {post.status === 'PUBLISHED' && !scheduled && (
                          <a href={`/blog/${post.slug}`} target="_blank" rel="noopener" aria-label={`View ${post.title}`} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        <span>
          {total} {total === 1 ? 'post' : 'posts'}
          {pages > 1 && ` · page ${page} of ${pages}`}
        </span>
        {pages > 1 && (
          <span className="flex gap-2">
            {page > 1 && (
              <Link href={href({ page: page - 1 })} className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 hover:bg-accent">
                <ChevronLeft className="h-4 w-4" aria-hidden /> Previous
              </Link>
            )}
            {page < pages && (
              <Link href={href({ page: page + 1 })} className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 hover:bg-accent">
                Next <ChevronRight className="h-4 w-4" aria-hidden />
              </Link>
            )}
          </span>
        )}
      </div>
    </div>
  );
}
