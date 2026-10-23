import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader, type SiteSection } from '@/components/site/SiteHeader';

/**
 * Header/footer wrapper for simple content pages (about, contact, policies)
 */
export function SitePage({ title, intro, active, children }: { title: string; intro?: string; active?: SiteSection; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader active={active} />

      <main className="container mx-auto px-4 py-12 flex-1">
        <div className="max-w-3xl">
          <h1 className="text-4xl font-bold mb-4">{title}</h1>
          {intro && <p className="text-lg text-muted-foreground mb-8">{intro}</p>}
          <div className="space-y-6 text-foreground/90 leading-relaxed [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:mt-10 [&_h2]:mb-3 [&_a]:text-primary [&_a:hover]:underline [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1">
            {children}
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
