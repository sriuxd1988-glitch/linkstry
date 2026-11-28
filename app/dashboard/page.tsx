import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import { MemberDashboard, type DashboardTab } from '@/components/dashboard/MemberDashboard';
import { getSiteConfig } from '@/lib/site-config-server';
import { getCurrentUser } from '@/lib/user-auth';
import { loadToolBySlug } from '@/lib/tool-registry';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Member Dashboard',
  description: 'Your personal member dashboard: tools access, saved utilities, and subscription status.',
  robots: { index: false, follow: false },
};

interface DashboardPageProps {
  searchParams?: Promise<{ tab?: string; view?: string; tool?: string }>;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const params = await searchParams;
  const [user, { plans }] = await Promise.all([getCurrentUser(), getSiteConfig()]);

  if (!user) {
    redirect('/login?next=/dashboard');
  }

  // Administrators have their own dedicated management dashboard at /admin/dashboard
  if (user.plan === 'admin' && params?.view !== 'user') {
    redirect('/admin/dashboard');
  }

  // Fetch featured tools, top categories, and all tools for the member hub
  const [featuredToolsRaw, categoriesRaw, allToolsRaw] = await Promise.all([
    prisma.tool.findMany({
      where: { status: 'PUBLISHED', featured: true },
      take: 6,
      select: {
        id: true,
        name: true,
        slug: true,
        shortDesc: true,
        category: { select: { name: true, slug: true } },
      },
      orderBy: { sortOrder: 'asc' },
    }),
    prisma.toolCategory.findMany({
      where: { status: 'ACTIVE' },
      select: {
        id: true,
        name: true,
        slug: true,
        _count: { select: { tools: true } },
      },
      orderBy: { sortOrder: 'asc' },
    }),
    prisma.tool.findMany({
      where: { status: 'PUBLISHED' },
      select: {
        id: true,
        name: true,
        slug: true,
        shortDesc: true,
        processorConfig: true,
        category: { select: { name: true, slug: true } },
      },
      orderBy: { name: 'asc' },
    }),
  ]);

  const featuredTools = featuredToolsRaw.map((t) => ({
    id: t.id,
    name: t.name,
    slug: t.slug,
    shortDesc: t.shortDesc,
    categoryName: t.category?.name,
    categorySlug: t.category?.slug,
  }));

  const categories = categoriesRaw.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    toolCount: c._count.tools,
  }));

  const allTools = allToolsRaw.map((t) => {
    const pConfig = t.processorConfig as { group?: string } | null;
    return {
      id: t.id,
      name: t.name,
      slug: t.slug,
      shortDesc: t.shortDesc,
      categoryName: t.category?.name,
      categorySlug: t.category?.slug,
      group: pConfig?.group,
    };
  });

  const serializedUser = {
    id: user.id,
    email: user.email,
    name: user.name,
    image: user.image,
    plan: user.plan,
    createdAt: user.createdAt.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }),
    methods: user.methods,
  };

  const initialTab = (params?.tab as DashboardTab) || (params?.tool ? 'tools' : 'overview');
  const initialToolSlug = params?.tool || null;
  const initialTool = initialToolSlug ? await loadToolBySlug(initialToolSlug) : null;
  const isAdminPreview = user.plan === 'admin' && params?.view === 'user';

  return (
    <div className="flex min-h-screen flex-col bg-[#F9FAFC] dark:bg-background text-foreground transition-colors">
      <SiteHeader />
      <div className="flex-1">
        <MemberDashboard
          user={serializedUser}
          plans={plans}
          featuredTools={featuredTools}
          categories={categories}
          allTools={allTools}
          initialTab={initialTab}
          initialToolSlug={initialToolSlug}
          initialTool={initialTool}
          isAdminPreview={isAdminPreview}
        />
      </div>
      <SiteFooter />
    </div>
  );
}
