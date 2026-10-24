import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import { PricingCards } from '@/components/site/PricingCards';
import { getSiteConfig } from '@/lib/site-config-server';
import { toolCountsByAccess } from '@/lib/tool-counts';

// Re-render from the database at most once a minute (admin saves refresh it at once)
export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const { plans } = await getSiteConfig();
  if (!plans.pricingPage) return { title: 'Page not found', robots: { index: false } };
  return { title: 'Pricing', description: `${plans.freeName} and ${plans.paidName} plans compared.` };
}

/** The public plans page; shown only when the Plans settings turn it on */
export default async function PricingPage() {
  const [{ plans }, counts] = await Promise.all([getSiteConfig(), toolCountsByAccess()]);
  if (!plans.pricingPage) notFound();
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="container mx-auto flex-1 px-4 py-12 sm:py-16">
        <div className="mx-auto max-w-4xl">
          <div className="mb-10 text-center">
            <h1 className="text-3xl font-bold sm:text-5xl">Simple plans</h1>
            <p className="mt-3 text-lg text-muted-foreground">Start free. Upgrade only if you need the extra tools.</p>
          </div>
          <PricingCards plans={plans} counts={counts} />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
