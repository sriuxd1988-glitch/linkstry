import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin, writeAuditLog } from '@/lib/auth';
import { planFromRoles } from '@/lib/account';
import { toCsv } from '@/lib/csv';

const EXPORTS = ['users', 'messages', 'tools', 'posts', 'settings'] as const;
type ExportKind = (typeof EXPORTS)[number];

async function build(kind: ExportKind): Promise<{ body: string; type: string; ext: string; count: number }> {
  if (kind === 'users') {
    const users = await prisma.user.findMany({ orderBy: { createdAt: 'asc' }, include: { roles: { include: { role: true } }, accounts: { select: { providerId: true } } } });
    const body = toCsv(users, [
      { header: 'Email', value: (u) => u.email },
      { header: 'Name', value: (u) => u.name },
      { header: 'Plan', value: (u) => planFromRoles(u.roles.map((r) => r.role.name)) },
      { header: 'Status', value: (u) => u.status },
      { header: 'Signs in with', value: (u) => [...(u.passwordHash ? ['password'] : []), ...u.accounts.map((a) => a.providerId)].join(' ') },
      { header: 'Joined', value: (u) => u.createdAt },
    ]);
    return { body, type: 'text/csv', ext: 'csv', count: users.length };
  }
  if (kind === 'messages') {
    const messages = await prisma.contactMessage.findMany({ orderBy: { createdAt: 'asc' } });
    const body = toCsv(messages, [
      { header: 'Received', value: (m) => m.createdAt },
      { header: 'Name', value: (m) => m.name },
      { header: 'Email', value: (m) => m.email },
      { header: 'Topic', value: (m) => m.topic },
      { header: 'Tool', value: (m) => m.toolSlug },
      { header: 'Status', value: (m) => m.status },
      { header: 'Message', value: (m) => m.message },
    ]);
    return { body, type: 'text/csv', ext: 'csv', count: messages.length };
  }
  if (kind === 'tools') {
    const tools = await prisma.tool.findMany({ orderBy: [{ category: { sortOrder: 'asc' } }, { sortOrder: 'asc' }], include: { category: { select: { name: true } } } });
    const body = toCsv(tools, [
      { header: 'Name', value: (t) => t.name },
      { header: 'Address', value: (t) => `/tools/${t.slug}` },
      { header: 'Category', value: (t) => t.category.name },
      { header: 'Status', value: (t) => t.status },
      { header: 'Who can use it', value: (t) => t.access },
      { header: 'Featured', value: (t) => (t.featured ? 'yes' : 'no') },
      { header: 'Runs on', value: (t) => t.mode },
      { header: 'Short description', value: (t) => t.shortDesc },
      { header: 'Edited in admin', value: (t) => t.editedFields.join(' ') },
    ]);
    return { body, type: 'text/csv', ext: 'csv', count: tools.length };
  }
  if (kind === 'posts') {
    const posts = await prisma.blogPost.findMany({ orderBy: [{ kind: 'desc' }, { publishedAt: 'desc' }] });
    const body = toCsv(posts, [
      { header: 'Title', value: (p) => p.title },
      { header: 'Address', value: (p) => `/blog/${p.slug}` },
      { header: 'Type', value: (p) => (p.kind === 'POST' ? 'article' : 'tool guide') },
      { header: 'Category', value: (p) => p.category },
      { header: 'Status', value: (p) => p.status },
      { header: 'Published', value: (p) => p.publishedAt },
      { header: 'Description', value: (p) => p.description },
    ]);
    return { body, type: 'text/csv', ext: 'csv', count: posts.length };
  }
  // A backup of every admin setting (branding, design, header, footer, homepage, plans, system, ads) and the pages
  const [settings, pages] = await Promise.all([prisma.siteSetting.findMany({ orderBy: { key: 'asc' } }), prisma.page.findMany({ orderBy: { slug: 'asc' } })]);
  const body = JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      settings: Object.fromEntries(settings.map((s) => [s.key, s.value])),
      pages: pages.map((p) => ({ slug: p.slug, title: p.title, summary: p.seoDesc, content: p.content, status: p.status, seoTitle: p.seoTitle, robots: p.seoRobots })),
    },
    null,
    2,
  );
  return { body, type: 'application/json', ext: 'json', count: settings.length + pages.length };
}

/** Downloads site data as a CSV (or JSON for settings). Each download is recorded in the audit log. */
export async function GET(request: NextRequest) {
  const admin = await requireAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const kind = request.nextUrl.searchParams.get('type') as ExportKind;
  if (!EXPORTS.includes(kind)) return NextResponse.json({ error: 'Unknown export' }, { status: 400 });

  const { body, type, ext, count } = await build(kind);
  await writeAuditLog(admin.id, 'export', 'data', kind, undefined, { name: kind, rows: count });
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(body, {
    headers: {
      'Content-Type': `${type}; charset=utf-8`,
      'Content-Disposition': `attachment; filename="${kind}-${date}.${ext}"`,
      'Cache-Control': 'no-store',
    },
  });
}
