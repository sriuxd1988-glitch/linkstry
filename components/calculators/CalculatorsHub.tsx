import Link from 'next/link';
import { AccessBadge } from '@/components/tools/AccessBadge';
import { ArrowRight, TrendingUp } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { CALCULATOR_GROUPS } from '@/lib/calculator-groups';
import { GroupIcon } from './GroupIcon';
import { CalculatorSearch } from './CalculatorSearch';

/**
 * The Calculators category page: a hero with search and counts, sub-category tiles,
 * trending calculators (from anonymous page views) and every calculator grouped.
 */
export function CalculatorsHub({ tools, trending }: { tools: ToolDefinition[]; trending: { slug: string; views: number }[] }) {
  const groupOf = (t: ToolDefinition) => (t.processorConfig?.group as string | undefined) ?? 'everyday';
  const groups = CALCULATOR_GROUPS.map((g) => ({ ...g, tools: tools.filter((t) => groupOf(t) === g.slug) })).filter((g) => g.tools.length);
  const bySlug = new Map(tools.map((t) => [t.slug, t]));
  // Trending from real views; topped up with featured calculators while there is little data
  const hot = trending.map((t) => ({ tool: bySlug.get(t.slug), views: t.views })).filter((t) => t.tool) as { tool: ToolDefinition; views: number }[];
  for (const t of tools.filter((x) => x.featured)) if (hot.length < 6 && !hot.some((h) => h.tool.slug === t.slug)) hot.push({ tool: t, views: 0 });
  for (const t of tools) if (hot.length < 6 && !hot.some((h) => h.tool.slug === t.slug)) hot.push({ tool: t, views: 0 });

  return (
    <>
      <section className="relative overflow-hidden border-b border-border">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_60%_at_20%_0%,rgba(99,102,241,0.14),transparent),radial-gradient(50%_50%_at_90%_10%,rgba(14,165,233,0.12),transparent)]" />
        <div className="container relative mx-auto px-4 py-16 text-center sm:py-20">
          <span className="inline-block rounded-full border border-input bg-background/80 px-4 py-1 text-xs font-medium text-muted-foreground shadow-sm">100% free · No sign-up · Instant results</span>
          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-extrabold tracking-tight sm:text-6xl">
            Every calculator you need,{' '}
            <span className="bg-gradient-to-r from-primary to-sky-500 bg-clip-text text-transparent">in one place</span>
            <span className="text-sky-500">.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">Money, loans, tax, health and maths - with real formulas, step-by-step working and instant charts. Results update as you type.</p>
          <div className="mt-8">
            <CalculatorSearch items={tools.map((t) => ({ slug: t.slug, name: t.name, shortDesc: t.shortDesc, group: CALCULATOR_GROUPS.find((g) => g.slug === groupOf(t))?.name ?? '' }))} total={tools.length} />
          </div>
          <dl className="mx-auto mt-8 flex max-w-md justify-center divide-x divide-border">
            {[
              [String(tools.length), 'Calculators'],
              [String(groups.length), 'Categories'],
              ['100%', 'Free forever'],
            ].map(([v, l]) => (
              <div key={l} className="px-6">
                <dd className="text-2xl font-bold">{v}</dd>
                <dt className="text-xs text-muted-foreground">{l}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="container mx-auto space-y-16 px-4 py-14">
        <section aria-labelledby="browse-heading">
          <div className="mb-8 text-center">
            <h2 id="browse-heading" className="text-3xl font-bold">
              Browse by category
            </h2>
            <p className="mt-2 text-muted-foreground">Calculators grouped by what you want to work out.</p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map((g) => (
              <a key={g.slug} href={`#${g.slug}`} className="group flex items-center gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-pop shadow-card">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <GroupIcon name={g.icon} className="h-6 w-6" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold group-hover:text-primary">{g.name}</span>
                  <span className="block truncate text-sm text-muted-foreground">{g.description}</span>
                </span>
                <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-muted px-2 text-xs font-semibold">{g.tools.length}</span>
              </a>
            ))}
          </div>
        </section>

        <section aria-labelledby="trending-heading">
          <div className="mb-8 text-center">
            <h2 id="trending-heading" className="inline-flex items-center gap-2 text-3xl font-bold">
              <TrendingUp className="h-7 w-7 text-primary" /> Trending this week
            </h2>
            <p className="mt-2 text-muted-foreground">The calculators people are using most right now - updated automatically.</p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {hot.slice(0, 6).map(({ tool, views }) => (
              <Link key={tool.slug} href={`/tools/${tool.slug}`} className="group flex flex-col rounded-2xl border border-border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-pop shadow-card">
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">{views > 0 ? `▲ ${views.toLocaleString('en-US')} view${views === 1 ? '' : 's'} this week` : '★ Popular'}</span>
                <span className="mt-2 text-lg font-semibold group-hover:text-primary">
                  {tool.name}
                  <AccessBadge access={tool.access} />
                </span>
                <span className="mt-1 line-clamp-2 flex-1 text-sm text-muted-foreground">{tool.shortDesc}</span>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary">
                  Open calculator <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>
        </section>

        {groups.map((g) => (
          <section key={g.slug} id={g.slug} aria-labelledby={`${g.slug}-heading`} className="scroll-mt-24">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <GroupIcon name={g.icon} className="h-5 w-5" />
              </span>
              <div>
                <h2 id={`${g.slug}-heading`} className="text-2xl font-bold">
                  {g.name}
                </h2>
                <p className="text-sm text-muted-foreground">{g.description}</p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {g.tools.map((t) => (
                <Link key={t.slug} href={`/tools/${t.slug}`} className="group rounded-xl border border-border bg-card p-4 transition-all hover:border-primary/40 hover:shadow-pop shadow-card hover:-translate-y-0.5">
                  <span className="block font-semibold group-hover:text-primary">
                    {t.name}
                    <AccessBadge access={t.access} />
                  </span>
                  <span className="mt-1 line-clamp-2 block text-sm text-muted-foreground">{t.shortDesc}</span>
                </Link>
              ))}
            </div>
          </section>
        ))}

        <section className="rounded-2xl border border-input bg-muted/40 px-6 py-10 text-center">
          <h2 className="text-2xl font-bold">Can&apos;t find the calculator you need?</h2>
          <p className="mx-auto mt-2 max-w-xl text-muted-foreground">Tell us what you want to calculate and we will consider adding it.</p>
          <Link href="/contact?topic=tool-request" className="mt-5 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 font-medium text-primary-foreground hover:bg-primary-hover">
            Suggest a calculator <ArrowRight className="h-4 w-4" />
          </Link>
        </section>
      </div>
    </>
  );
}
