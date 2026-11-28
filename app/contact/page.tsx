import type { Metadata } from 'next';
import Link from 'next/link';
import { BookOpen, Clock, Mail, ShieldCheck, Wrench } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { getSiteConfig } from '@/lib/site-config-server';
import { CONTACT_TOPICS, type ContactTopic } from '@/lib/contact';
import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteFooter } from '@/components/site/SiteFooter';
import { ContactForm } from '@/components/site/ContactForm';

export const metadata: Metadata = {
  title: 'Contact Us',
  description: 'Report a bug, suggest a new tool or send feedback to the Linkstry team.',
  alternates: { canonical: '/contact' },
};

// Reads the contact email from settings and the topic/tool from the link
export const dynamic = 'force-dynamic';

const FAQS = [
  {
    q: 'Is Linkstry really free?',
    a: 'Yes. Every tool is free to use, with no account, no sign-up and no usage limits beyond basic abuse protection.',
  },
  {
    q: 'Can you add a tool I need?',
    a: 'Very likely. Choose "Suggest a new tool" above and describe what it should do. Requests that several people ask for are built first.',
  },
  {
    q: 'A tool gave me a wrong result. What should I include?',
    a: 'The tool name, the exact input you used, what you expected and what you got. The "Report a problem" link on every tool page fills in the tool for you.',
  },
  {
    q: 'Do you see the data I put into the tools?',
    a: 'No for most tools: they run entirely in your browser. Network tools (DNS, SSL, headers and similar) only send the hostname or address you enter to our server, so it can run the lookup.',
  },
];

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ topic?: string; tool?: string }> }) {
  const [
    {
      branding: { contactEmail },
    },
    tools,
    params,
  ] = await Promise.all([
    getSiteConfig(),
    prisma.tool.findMany({
      where: { status: 'PUBLISHED', category: { status: 'ACTIVE' } },
      select: { slug: true, name: true, category: { select: { name: true, sortOrder: true } } },
      orderBy: [{ category: { sortOrder: 'asc' } }, { name: 'asc' }],
    }).catch(() => []),
    searchParams,
  ]);
  const toolOptions = tools.map((t) => ({ slug: t.slug, name: t.name, category: t.category.name }));
  const initialTopic = CONTACT_TOPICS.find((t) => t.value === params.topic)?.value as ContactTopic | undefined;
  const initialTool = toolOptions.some((t) => t.slug === params.tool) ? params.tool : undefined;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="flex-1">
        <section className="border-b border-border bg-linear-to-b from-primary/5 to-transparent">
          <div className="container mx-auto px-4 py-12 sm:py-16 text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">Contact us</p>
            <h1 className="mt-2 text-3xl sm:text-5xl font-bold tracking-tight">We&apos;d love to hear from you</h1>
            <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
              Found a bug, missing a tool, or have an idea to make one better? Send us a message. Every one is read by a person.
            </p>
          </div>
        </section>

        <div className="container mx-auto px-4 py-10 sm:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <section className="lg:col-span-2 rounded-2xl border border-input bg-card p-5 sm:p-8 shadow-sm" aria-labelledby="form-title">
              <h2 id="form-title" className="text-xl font-semibold">Send a message</h2>
              <p className="mt-1 mb-6 text-sm text-muted-foreground">All fields are required unless marked optional.</p>
              <ContactForm tools={toolOptions} initialTopic={initialTopic} initialTool={initialTool} />
            </section>

            <aside className="space-y-4">
              <InfoCard icon={Mail} title="Prefer email?">
                Write to us directly at{' '}
                <a href={`mailto:${contactEmail || 'contact@linkstry.com'}`} className="font-medium text-primary hover:underline break-all">
                  {contactEmail || 'contact@linkstry.com'}
                </a>
                .
              </InfoCard>
              <InfoCard icon={Clock} title="What happens next">
                We read every message. Bug reports are checked first, and tool ideas go on the list for upcoming releases. If you asked a
                question, we reply by email.
              </InfoCard>
              <InfoCard icon={BookOpen} title="Looking for help with a tool?">
                Each tool has a step-by-step guide with examples and FAQs. <Link href="/blog" className="font-medium text-primary hover:underline">Browse the guides</Link>.
              </InfoCard>
              <InfoCard icon={Wrench} title="Reporting a bug?">
                Include the tool name, the input you used and what went wrong. Use the &quot;Report a problem&quot; link on any{' '}
                <Link href="/tools" className="font-medium text-primary hover:underline">tool page</Link> to fill in the tool for you.
              </InfoCard>
              <InfoCard icon={ShieldCheck} title="Your privacy">
                We only use your name and email to reply, and never share them. See the{' '}
                <Link href="/privacy" className="font-medium text-primary hover:underline">privacy policy</Link>.
              </InfoCard>
            </aside>
          </div>

          <section className="mx-auto mt-16 max-w-3xl" aria-labelledby="faq-title">
            <h2 id="faq-title" className="text-2xl font-bold text-center">Common questions</h2>
            <div className="mt-6 divide-y divide-border rounded-xl border border-input">
              {FAQS.map((f) => (
                <details key={f.q} className="group p-5 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                    {f.q}
                    <span className="text-muted-foreground transition-transform group-open:rotate-45 text-xl leading-none" aria-hidden>
                      +
                    </span>
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
                </details>
              ))}
            </div>
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

function InfoCard({ icon: Icon, title, children }: { icon: typeof Mail; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 rounded-xl border border-input p-4">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon className="h-5 w-5" aria-hidden />
      </div>
      <div>
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{children}</p>
      </div>
    </div>
  );
}
