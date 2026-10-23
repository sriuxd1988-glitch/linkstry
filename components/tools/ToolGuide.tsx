import { CheckCircle2, Info, ListOrdered, Lock, Server, Lightbulb, AlertTriangle, Sigma, BookOpenCheck, BookA } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';

/**
 * Explains a tool under its UI: how it works, what it needs, tips, limits,
 * privacy and FAQs. Rendered on the server from the tool's guide data.
 */
export function ToolGuide({ tool }: { tool: ToolDefinition }) {
  const guide = tool.guide;
  const faqs = tool.faqs ?? [];
  if (!guide && !faqs.length) return null;

  const runsOnServer = tool.mode !== 'CLIENT';
  const formula = guide?.formula ?? [];
  const worked = guide?.workedExamples ?? [];
  const definitions = guide?.definitions ?? [];
  // Calculators get an "On this page" menu, like a reference article
  const toc = [
    formula.length && { id: 'formula', label: 'Formula' },
    worked.length && { id: 'worked-examples', label: 'Worked examples' },
    guide && { id: 'how-it-works', label: 'How it works' },
    definitions.length && { id: 'definitions', label: 'Definitions' },
    faqs.length && { id: 'faqs', label: 'FAQs' },
  ].filter(Boolean) as { id: string; label: string }[];

  return (
    <section className="mt-12 border-t border-border pt-8 space-y-8" aria-labelledby="tool-guide-heading">
      <h2 id="tool-guide-heading" className="text-2xl font-bold">
        About {tool.name}
      </h2>

      {formula.length > 0 && (
        <nav aria-label="On this page" className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">On this page</span>
          {toc.map((t) => (
            <a key={t.id} href={`#${t.id}`} className="rounded-full border border-input px-3 py-1 hover:border-primary hover:text-primary">
              {t.label}
            </a>
          ))}
        </nav>
      )}

      {formula.length > 0 && (
        <div id="formula" className="scroll-mt-24 space-y-3">
          <h3 className="flex items-center gap-2 text-xl font-semibold">
            <Sigma className="h-5 w-5 text-primary" /> Formula
          </h3>
          {formula.map((f, i) => (
            <div key={i} className="rounded-xl border border-input bg-muted/30 p-5">
              <p className="overflow-x-auto rounded-lg bg-background px-4 py-3 text-center font-mono text-base font-semibold text-primary">{f.expression}</p>
              {f.where && f.where.length > 0 && (
                <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                  {f.where.map(([sym, meaning]) => (
                    <div key={sym} className="flex gap-2">
                      <dt className="min-w-8 font-mono font-semibold">{sym}</dt>
                      <dd className="text-muted-foreground">{meaning}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {f.note && <p className="mt-3 text-sm text-muted-foreground">{f.note}</p>}
            </div>
          ))}
        </div>
      )}

      {worked.length > 0 && (
        <div id="worked-examples" className="scroll-mt-24 space-y-3">
          <h3 className="flex items-center gap-2 text-xl font-semibold">
            <BookOpenCheck className="h-5 w-5 text-primary" /> Worked examples
          </h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {worked.map((w) => (
              <div key={w.title} className="rounded-xl border border-input p-4">
                <p className="font-semibold">{w.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{w.text}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {guide && (
        <div id="how-it-works" className="grid scroll-mt-24 grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-input p-5">
            <h3 className="flex items-center gap-2 font-semibold mb-3">
              <ListOrdered className="h-5 w-5 text-primary" /> How it works
            </h3>
            <ol className="space-y-2 text-sm text-muted-foreground list-decimal pl-5 marker:text-primary marker:font-medium">
              {guide.howItWorks.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>

          <div className="rounded-xl border border-input p-5">
            <h3 className="flex items-center gap-2 font-semibold mb-3">
              <CheckCircle2 className="h-5 w-5 text-primary" /> What you need
            </h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {guide.requirements.map((req, i) => (
                <li key={i} className="flex gap-2">
                  <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-green-600" />
                  <span>{req}</span>
                </li>
              ))}
            </ul>
          </div>

          {guide.tips && guide.tips.length > 0 && (
            <div className="rounded-xl border border-input p-5">
              <h3 className="flex items-center gap-2 font-semibold mb-3">
                <Lightbulb className="h-5 w-5 text-primary" /> Tips
              </h3>
              <ul className="space-y-2 text-sm text-muted-foreground list-disc pl-5">
                {guide.tips.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </div>
          )}

          {guide.limitations && guide.limitations.length > 0 && (
            <div className="rounded-xl border border-input p-5">
              <h3 className="flex items-center gap-2 font-semibold mb-3">
                <AlertTriangle className="h-5 w-5 text-amber-500" /> Limitations
              </h3>
              <ul className="space-y-2 text-sm text-muted-foreground list-disc pl-5">
                {guide.limitations.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="md:col-span-2 flex gap-3 rounded-xl bg-muted/50 border border-input p-4 text-sm">
            {runsOnServer ? <Server className="h-5 w-5 shrink-0 text-primary" /> : <Lock className="h-5 w-5 shrink-0 text-green-600" />}
            <p>
              <span className="font-medium">{runsOnServer ? 'Runs on our server. ' : 'Runs in your browser. '}</span>
              <span className="text-muted-foreground">
                {guide.privacy ??
                  (runsOnServer
                    ? 'What you enter is sent to our server to run the check and is not stored.'
                    : 'Nothing you enter is uploaded - all processing happens on your device.')}
              </span>
            </p>
          </div>
        </div>
      )}

      {definitions.length > 0 && (
        <div id="definitions" className="scroll-mt-24">
          <h3 className="mb-3 flex items-center gap-2 text-xl font-semibold">
            <BookA className="h-5 w-5 text-primary" /> Definitions
          </h3>
          <dl className="divide-y divide-border rounded-xl border border-input">
            {definitions.map(([term, meaning]) => (
              <div key={term} className="grid grid-cols-1 gap-1 px-4 py-3 text-sm sm:grid-cols-[200px_1fr]">
                <dt className="font-semibold">{term}</dt>
                <dd className="text-muted-foreground">{meaning}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {faqs.length > 0 && (
        <div id="faqs" className="scroll-mt-24">
          <h3 className="flex items-center gap-2 text-xl font-semibold mb-4">
            <Info className="h-5 w-5 text-primary" /> Frequently asked questions
          </h3>
          <div className="space-y-2">
            {faqs.map((faq) => (
              <details key={faq.id} className="group rounded-lg border border-input p-4 open:bg-muted/30">
                <summary className="cursor-pointer font-medium list-none flex items-center justify-between gap-4">
                  {faq.question}
                  <span className="text-muted-foreground transition-transform group-open:rotate-45 text-xl leading-none">+</span>
                </summary>
                <p className="mt-3 text-sm text-muted-foreground leading-relaxed">{faq.answer}</p>
              </details>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
