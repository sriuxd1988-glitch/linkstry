import Link from 'next/link';
import { format } from 'date-fns';
import { ExternalLink, FileText, Lock, PencilLine, Plus } from 'lucide-react';
import { PageHeader } from '@/components/admin/ui';
import { ContentStatusBadge } from '@/components/admin/ContentStatus';
import { prisma } from '@/lib/prisma';

export default async function AdminPages() {
  const pages = await prisma.page.findMany({ orderBy: [{ system: 'desc' }, { title: 'asc' }], select: { id: true, slug: true, title: true, status: true, system: true, updatedAt: true, editedFields: true } });
  return (
    <div className="max-w-5xl">
      <PageHeader title="Pages" description="Privacy, terms, cookies and any page you add, such as a refund policy or FAQ. Pages live at yoursite.com/address; link them from the Header or Footer.">
        <Link href="/admin/pages/new" className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover">
          <Plus className="h-4 w-4" aria-hidden /> New page
        </Link>
      </PageHeader>
      {pages.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center text-muted-foreground">
          <FileText className="mx-auto h-8 w-8" aria-hidden />
          <p className="mt-2">No pages yet. Run the database seed to add privacy, terms and cookies.</p>
        </div>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {pages.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <Link href={`/admin/pages/${p.id}`} className="font-medium hover:text-primary">
                  {p.title}
                </Link>
                <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="font-mono">/{p.slug}</span>
                  {p.system && (
                    <span className="inline-flex items-center gap-1">
                      <Lock className="h-3 w-3" aria-hidden /> built-in
                    </span>
                  )}
                  {p.editedFields.length > 0 && <span>· edited</span>}
                  <span>· updated {format(p.updatedAt, 'd MMM yyyy')}</span>
                </p>
              </div>
              <ContentStatusBadge status={p.status} />
              <div className="flex gap-1">
                <Link href={`/admin/pages/${p.id}`} aria-label={`Edit ${p.title}`} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
                  <PencilLine className="h-4 w-4" />
                </Link>
                {p.status === 'PUBLISHED' && (
                  <a href={`/${p.slug}`} target="_blank" rel="noopener" aria-label={`View ${p.title}`} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
