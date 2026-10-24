import Link from 'next/link';
import { AlertTriangle, CheckCircle2, ExternalLink, PencilLine, XCircle } from 'lucide-react';
import { PageHeader } from '@/components/admin/ui';
import { prisma } from '@/lib/prisma';
import { getSiteConfig } from '@/lib/site-config-server';
import { keywordsFor, seoDescription, seoTitle } from '@/lib/seo-keywords';
import { CATEGORY_SEO, fill } from '@/lib/seo-pages';
import { auditPage, seoScore, type SeoIssue } from '@/lib/seo-checker';
import { cn } from '@/lib/utils';

interface Row {
  kind: string;
  name: string;
  fullTitle: string;
  description: string;
  custom: boolean;
  issues: SeoIssue[];
  edit: string;
  view: string;
}

export default async function AdminSeo({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const showAll = (await searchParams).show === 'all';
  const [{ branding }, tools, categories, pages, posts] = await Promise.all([
    getSiteConfig(),
    prisma.tool.findMany({ where: { status: 'PUBLISHED' }, include: { seo: true, category: { select: { slug: true } } }, orderBy: { name: 'asc' } }),
    prisma.toolCategory.findMany({ where: { status: 'ACTIVE' }, include: { _count: { select: { tools: { where: { status: 'PUBLISHED' } } } } }, orderBy: { sortOrder: 'asc' } }),
    prisma.page.findMany({ where: { status: 'PUBLISHED' } }),
    prisma.blogPost.findMany({ where: { status: 'PUBLISHED', kind: 'POST' } }),
  ]);
  const brand = ` | ${branding.siteName}`;

  const rows: Row[] = [
    ...tools.map((t) => {
      const input = { slug: t.slug, name: t.name, shortDesc: t.shortDesc, categorySlug: t.category.slug, mode: t.mode, processorConfig: (t.processorConfig ?? {}) as Record<string, unknown> };
      const title = (t.seo?.title || seoTitle(input)) + brand;
      const description = t.seo?.description || seoDescription(input);
      return {
        kind: 'Tool',
        name: t.name,
        fullTitle: title,
        description,
        custom: !!(t.seo?.title || t.seo?.description),
        issues: auditPage({ fullTitle: title, description, keyword: keywordsFor(input).primary, robots: t.seo?.robots ?? undefined }),
        edit: `/admin/tools/${t.id}`,
        view: `/tools/${t.slug}`,
      };
    }),
    ...categories.map((c) => {
      const seo = CATEGORY_SEO[c.slug];
      const title = (seo?.title ?? `${c.name} – Free Online Tools`) + brand;
      const description = seo ? fill(seo.description, c._count.tools) : c.description || '';
      return { kind: 'Category', name: c.name, fullTitle: title, description, custom: false, issues: auditPage({ fullTitle: title, description }), edit: '/admin/categories', view: `/categories/${c.slug}` };
    }),
    ...pages.map((p) => {
      const title = (p.seoTitle || p.title) + brand;
      const description = p.seoDesc ?? '';
      return { kind: 'Page', name: p.title, fullTitle: title, description, custom: !!p.seoTitle, issues: auditPage({ fullTitle: title, description, robots: p.seoRobots ?? undefined }), edit: `/admin/pages/${p.id}`, view: `/${p.slug}` };
    }),
    ...posts.map((p) => {
      const title = (p.seoTitle || p.title) + brand;
      const description = p.seoDescription || p.description;
      return { kind: 'Article', name: p.title, fullTitle: title, description, custom: !!(p.seoTitle || p.seoDescription), issues: auditPage({ fullTitle: title, description }), edit: `/admin/blog/${p.id}`, view: `/blog/${p.slug}` };
    }),
  ];

  const score = seoScore(rows.map((r) => r.issues));
  const withIssues = rows.filter((r) => r.issues.length);
  const errors = rows.filter((r) => r.issues.some((i) => i.level === 'error')).length;
  const shown = showAll ? rows : withIssues;

  return (
    <div className="max-w-6xl">
      <PageHeader title="SEO" description="How every page looks in search results: titles, descriptions and keywords. Tools get titles and descriptions written for search automatically; anything you set on a tool’s SEO tab takes priority." />

      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-5 sm:col-span-1">
          <p className="text-sm text-muted-foreground">SEO score</p>
          <p className={cn('mt-1 text-4xl font-bold tabular-nums', score >= 90 ? 'text-green-600 dark:text-green-400' : score >= 70 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400')}>{score}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-sm text-muted-foreground">Pages checked</p>
          <p className="mt-1 text-3xl font-bold tabular-nums">{rows.length}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-sm text-muted-foreground">Need attention</p>
          <p className="mt-1 text-3xl font-bold tabular-nums">{withIssues.length}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-sm text-muted-foreground">Serious problems</p>
          <p className="mt-1 text-3xl font-bold tabular-nums">{errors}</p>
        </div>
      </div>

      <nav className="mb-4 flex gap-2" aria-label="Show">
        <Link href="/admin/seo" aria-current={!showAll ? 'page' : undefined} className={cn('rounded-full border px-3 py-1 text-sm', !showAll ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-accent')}>
          Needs attention <span className="opacity-70">{withIssues.length}</span>
        </Link>
        <Link href="/admin/seo?show=all" aria-current={showAll ? 'page' : undefined} className={cn('rounded-full border px-3 py-1 text-sm', showAll ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-accent')}>
          All pages <span className="opacity-70">{rows.length}</span>
        </Link>
      </nav>

      {shown.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-green-600" aria-hidden />
          <p className="mt-2 font-medium">Every page’s title and description is in good shape.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {shown.map((r) => (
            <li key={r.view} className="rounded-xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground">
                    {r.kind}
                    {r.custom ? ' · your own text' : r.kind === 'Tool' ? ' · suggested text' : ''}
                  </p>
                  <p className="truncate text-[17px] text-[#1a0dab] dark:text-[#8ab4f8]" title={r.fullTitle}>
                    {r.fullTitle}
                  </p>
                  <p className="line-clamp-2 text-sm text-muted-foreground">{r.description || <em>No description</em>}</p>
                </div>
                <div className="flex gap-1">
                  <Link href={r.edit} aria-label={`Edit ${r.name}`} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
                    <PencilLine className="h-4 w-4" />
                  </Link>
                  <a href={r.view} target="_blank" rel="noopener" aria-label={`View ${r.name}`} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </div>
              </div>
              {r.issues.length > 0 && (
                <ul className="mt-2 space-y-1 text-sm">
                  {r.issues.map((i) => (
                    <li key={i.text} className={cn('flex items-start gap-1.5', i.level === 'error' ? 'text-red-700 dark:text-red-400' : 'text-amber-700 dark:text-amber-400')}>
                      {i.level === 'error' ? <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />}
                      {i.text}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
