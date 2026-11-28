import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  Code,
  FileText,
  Gamepad2,
  Globe,
  Heart,
  Image as ImageIcon,
  LayoutGrid,
  Lightbulb,
  Link as LinkIcon,
  Lock,
  MonitorSmartphone,
  Network,
  Palette,
  Scale,
  Search,
  Server,
  Shield,
  Smile,
  Sparkles,
  Terminal,
  Type,
  UserX,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { loadCategories } from '@/lib/tool-registry';
import { loadPosts } from '@/lib/blog/posts';
import { getSiteConfig } from '@/lib/site-config-server';
import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteFooter } from '@/components/site/SiteFooter';

// Counts come from the database, refreshed at most once a minute
export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const { siteName } = (await getSiteConfig()).branding;
  return {
    title: 'About Us',
    description: `${siteName} is a free collection of fast, private online tools for developers, designers, marketers and everyday users. No sign-up, and most tools run entirely in your browser.`,
    alternates: { canonical: '/about' },
  };
}

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  'network-dns-ip': Globe,
  'encoding-text-unicode': Type,
  'image-tools': ImageIcon,
  'code-data-converters': Code,
  'seo-web-generators': Search,
  'developer-security': Terminal,
  'security-hashing': Shield,
  'unit-converters': Scale,
  'url-domains': LinkIcon,
  'fun-utilities': Gamepad2,
  calculators: Calculator,
  'pdf-tools': FileText,
};

const AUDIENCES: { icon: LucideIcon; title: string; text: string; tools: string[] }[] = [
  {
    icon: Code,
    title: 'Developers',
    text: 'Format and validate data, decode tokens, generate IDs and hashes, and debug the network without installing anything.',
    tools: ['json-beautifier-validator', 'hash-generator', 'uuid-generator', 'dns-lookup'],
  },
  {
    icon: Palette,
    title: 'Designers',
    text: 'Compress and resize images for the web, pick and convert colours, and prepare assets in seconds.',
    tools: ['image-compressor', 'image-resizer', 'wheel-color-picker', 'image-to-base64'],
  },
  {
    icon: Search,
    title: 'SEO & site owners',
    text: 'Generate meta tags, social cards, robots.txt and redirects, and check how your site is served.',
    tools: ['seo-tags-generator', 'twitter-card-generator', 'robots-txt-generator', 'ssl-checker'],
  },
  {
    icon: Smile,
    title: 'Everyone else',
    text: 'Count words, convert units, work out ages and BMI, or create a strong password when you need one.',
    tools: ['word-count', 'length-converter', 'age-calculator', 'random-password-generator'],
  },
];

const PRINCIPLES: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Heart, title: 'Free, for real', text: 'No trials, no premium tier hiding the useful features, and no limits beyond basic abuse protection.' },
  { icon: Lock, title: 'Private by default', text: 'If a tool can run in your browser, it does. What you paste, type or upload stays on your device.' },
  { icon: UserX, title: 'No sign-up', text: 'Open a tool and use it. There are no accounts, so there is nothing to log into or forget.' },
  { icon: Zap, title: 'Fast and focused', text: 'One clear job per tool, results as you type where possible, and nothing in the way.' },
  { icon: BookOpen, title: 'Explained, not just built', text: 'Every tool says what it needs, how it works and when to use it, with examples you can run in one click.' },
  { icon: MonitorSmartphone, title: 'Works everywhere', text: 'The same tools on a phone, tablet or desktop, with keyboard and screen reader support.' },
];

// The site name comes from the Branding settings
const faqs = (siteName: string) => [
  {
    q: `Who runs ${siteName}?`,
    a: `${siteName} is a small, independent project. We build and maintain every tool ourselves and add new ones based on what people ask for.`,
  },
  {
    q: 'How do you keep it free?',
    a: 'The tools are cheap to run because most of them work in your browser rather than on our servers. That keeps the site free without selling your data.',
  },
  {
    q: 'Can I use the results commercially?',
    a: 'Yes. Anything you create with the tools (formatted code, images, generated text) is yours to use however you like.',
  },
  {
    q: 'How accurate are the tools?',
    a: 'Each tool is covered by automated tests with known inputs and outputs. If you ever get a wrong result, please report it and we will fix it quickly.',
  },
];

export default async function AboutPage() {
  const [categories, tools, posts, { branding }] = await Promise.all([
    loadCategories(),
    prisma.tool.findMany({ where: { status: 'PUBLISHED' }, select: { slug: true, name: true, mode: true } }).catch(() => []),
    loadPosts(),
    getSiteConfig(),
  ]);
  const siteName = branding.siteName;
  const guideCount = posts.length;
  const toolBySlug = new Map(tools.map((t) => [t.slug, t]));
  const browserShare = tools.length ? Math.round((tools.filter((t) => t.mode === 'CLIENT').length / tools.length) * 100) : 0;

  const stats = [
    { value: tools.length.toLocaleString(), label: 'free tools' },
    { value: categories.length.toLocaleString(), label: 'categories' },
    { value: guideCount.toLocaleString(), label: 'step-by-step guides' },
    { value: `${browserShare}%`, label: 'run in your browser' },
  ];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader active="about" />

      <main className="flex-1">
        {/* Hero */}
        <section className="border-b border-border bg-linear-to-b from-primary/5 to-transparent">
          <div className="container mx-auto px-4 py-14 sm:py-20 text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">About {siteName}</p>
            <h1 className="mx-auto mt-3 max-w-3xl text-3xl sm:text-5xl font-bold tracking-tight">
              Everyday tools that respect your time <span className="text-primary">and your data</span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">
              {siteName} brings encoders, formatters, converters, generators, image editors and network lookups together in one place.
              Free, fast, and private by design.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link href="/tools" className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground hover:bg-primary-hover">
                Browse all tools <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/blog" className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg border border-input bg-background px-6 py-3 font-semibold hover:bg-accent">
                <BookOpen className="h-4 w-4" /> Read the guides
              </Link>
            </div>

            <dl className="mx-auto mt-12 grid max-w-4xl grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
              {stats.map((s) => (
                <div key={s.label} className="rounded-xl border border-input bg-background p-4 sm:p-5">
                  <dt className="sr-only">{s.label}</dt>
                  <dd className="text-3xl sm:text-4xl font-bold text-primary">{s.value}</dd>
                  <dd className="mt-1 text-sm text-muted-foreground">{s.label}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Story */}
        <section className="container mx-auto px-4 py-16">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
            <div>
              <h2 className="text-3xl font-bold">Why we built {siteName}</h2>
              <div className="mt-5 space-y-4 leading-relaxed text-foreground/90">
                <p>
                  Small jobs shouldn&apos;t need big software. Decoding a Base64 string, compressing a photo, checking a DNS record or
                  converting a CSV usually means searching, landing on a page full of ads, and wondering what happens to the data you just
                  pasted in.
                </p>
                <p>
                  We wanted one place where every one of those jobs is quick and trustworthy. So every tool on {siteName} follows the same
                  rules: it does one thing well, it explains itself, and it keeps your data on your device whenever it can.
                </p>
                <p>
                  Tools are added category by category, and each one ships with examples, a short guide and answers to common questions,
                  so you never have to guess what an option does.
                </p>
              </div>
            </div>
            <div className="rounded-2xl border border-input bg-muted/30 p-6 sm:p-8">
              <Sparkles className="h-8 w-8 text-primary" aria-hidden />
              <p className="mt-4 text-xl font-semibold leading-snug">Our mission</p>
              <p className="mt-2 text-lg leading-relaxed text-muted-foreground">
                To make the small, everyday tasks of working on a computer simple, free and private, for everyone from seasoned developers to
                someone converting a recipe from cups to grams.
              </p>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="bg-muted/30 border-y border-border">
          <div className="container mx-auto px-4 py-16">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold">How the tools work</h2>
              <p className="mt-3 text-muted-foreground">Knowing where your data goes matters. Here is exactly what happens when you use a tool.</p>
            </div>
            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
              <HowCard icon={MonitorSmartphone} title="Runs in your browser" badge={`${browserShare}% of tools`}>
                Text, code, image and calculator tools run as JavaScript on your own device. Your input is never uploaded, and they keep working
                even if your connection drops.
              </HowCard>
              <HowCard icon={Server} title="Lookups on our server" badge="Network tools only">
                DNS, SSL, HTTP header and similar checks have to be made from a server. They receive only the hostname or address you enter, and
                results are not stored.
              </HowCard>
              <HowCard icon={LayoutGrid} title="One familiar layout" badge="Every tool">
                Input on one side, result on the other, with examples, copy and download buttons in the same place. Learn one tool and you
                know them all.
              </HowCard>
            </div>
          </div>
        </section>

        {/* Categories */}
        <section className="container mx-auto px-4 py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-bold">What you&apos;ll find</h2>
              <p className="mt-2 text-muted-foreground">{tools.length} tools across {categories.length} categories, and growing.</p>
            </div>
            <Link href="/categories" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
              All categories <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
            {categories.map((c) => {
              const Icon = CATEGORY_ICONS[c.slug] ?? Network;
              return (
                <Link
                  key={c.id}
                  href={`/categories/${c.slug}`}
                  className="group rounded-xl border border-border p-4 sm:p-5 transition-all hover:border-primary/50 hover:shadow-pop bg-card shadow-card hover:-translate-y-0.5"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary transition-transform group-hover:scale-110">
                    <Icon className="h-5 w-5" aria-hidden />
                  </div>
                  <h3 className="mt-3 font-semibold group-hover:text-primary">{c.name}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{c.toolCount} tools</p>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Audiences */}
        <section className="bg-muted/30 border-y border-border">
          <div className="container mx-auto px-4 py-16">
            <h2 className="text-3xl font-bold text-center">Who it&apos;s for</h2>
            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-5">
              {AUDIENCES.map((a) => {
                const picks = a.tools.map((slug) => toolBySlug.get(slug)).filter((t) => !!t);
                return (
                  <div key={a.title} className="rounded-xl border border-input bg-background p-6">
                    <div className="flex items-center gap-3">
                      <a.icon className="h-6 w-6 text-primary" aria-hidden />
                      <h3 className="text-lg font-semibold">{a.title}</h3>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{a.text}</p>
                    {picks.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {picks.map((t) => (
                          <Link key={t.slug} href={`/tools/${t.slug}`} className="rounded-full border border-input px-3 py-1 text-xs font-medium hover:border-primary/50 hover:text-primary">
                            {t.name}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Principles */}
        <section className="container mx-auto px-4 py-16">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold">What we stand for</h2>
            <p className="mt-3 text-muted-foreground">The promises every tool on {siteName} keeps.</p>
          </div>
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-8">
            {PRINCIPLES.map((p) => (
              <div key={p.title} className="flex gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <p.icon className="h-5 w-5" aria-hidden />
                </div>
                <div>
                  <h3 className="font-semibold">{p.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{p.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="container mx-auto px-4 pb-16">
          <div className="mx-auto max-w-3xl">
            <h2 className="text-2xl font-bold text-center">Questions about us</h2>
            <div className="mt-6 divide-y divide-border rounded-xl border border-input">
              {faqs(siteName).map((f) => (
                <details key={f.q} className="group p-5 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                    {f.q}
                    <span className="text-xl leading-none text-muted-foreground transition-transform group-open:rotate-45" aria-hidden>
                      +
                    </span>
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="container mx-auto px-4 pb-4">
          <div className="rounded-2xl bg-primary px-6 py-10 sm:px-12 sm:py-12 text-primary-foreground">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="flex gap-4">
                <Lightbulb className="h-8 w-8 shrink-0" aria-hidden />
                <div>
                  <h2 className="text-2xl font-bold">Missing a tool you need?</h2>
                  <p className="mt-2 max-w-xl opacity-90">
                    Most new tools start as a request from someone like you. Tell us what would save you time and we&apos;ll add it to the list.
                  </p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 shrink-0">
                <Link href="/contact?topic=tool-request" className="inline-flex items-center justify-center gap-2 rounded-lg bg-background px-5 py-3 font-semibold text-foreground hover:bg-background/90">
                  Suggest a tool
                </Link>
                <Link href="/contact" className="inline-flex items-center justify-center gap-2 rounded-lg border border-primary-foreground/40 px-5 py-3 font-semibold hover:bg-primary-foreground/10">
                  Contact us
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function HowCard({ icon: Icon, title, badge, children }: { icon: LucideIcon; title: string; badge: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-input bg-background p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="h-6 w-6" aria-hidden />
        </div>
        <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">{badge}</span>
      </div>
      <h3 className="mt-4 text-lg font-semibold">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{children}</p>
    </div>
  );
}
