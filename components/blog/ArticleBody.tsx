import Link from 'next/link';
import { ArrowRight, PlayCircle } from 'lucide-react';
import type { BlogPostView } from '@/lib/blog/articles';
import type { GuideContent } from '@/lib/blog/guide-content';
import styles from '@/app/blog/blog.module.css';

// Which tip and notice a guide shows depends on the kind of tool it covers
const SECURITY_RE = /password|hash|bcrypt|md5|sha|ssl|port|url unshortener|validator|credit card|smtp/i;
const CONVERSION_RE = /converter|to |encode|decode|binary|base64|punycode|quoted printable|rgb|hex|json|xml|csv|markdown/i;

export const isSecurityGuide = (title: string) => SECURITY_RE.test(title);
export const isConversionGuide = (title: string) => CONVERSION_RE.test(title);

export interface GuideSection {
  id: string;
  title: string;
  body: React.ReactNode;
}

/**
 * The guide as an ordered list of sections. The article and its table of contents
 * are both built from this, so they always match.
 */
export function buildSections(article: BlogPostView, content: GuideContent): GuideSection[] {
  const t = article.title;
  const g = content.guide;
  const toolHref = `/tools/${article.toolSlug}`;
  const isSecurity = isSecurityGuide(t);
  const isConversion = isConversionGuide(t);
  const where =
    content.runsOn === 'server'
      ? 'It runs on our server, because it has to contact other systems on the internet for you.'
      : content.runsOn === 'widget'
        ? 'It is interactive and runs entirely in your browser.'
        : 'It runs entirely in your browser, so your input never leaves your device.';
  const examples = g?.examples ?? [];

  const sections: (GuideSection | false)[] = [
    {
      id: 'what-is-it',
      title: `What is ${t}?`,
      body: (
        <>
          {content.longDesc && <p>{content.longDesc}</p>}
          <p>
            {t} is an online utility designed to help you complete a focused task without installing extra software. {where} The exact output depends on the data
            you enter and the options supported by the tool.
          </p>
        </>
      ),
    },
    {
      id: 'when-to-use',
      title: 'When should you use it?',
      body: (
        <ul>
          <li>When you need a quick result for a one-off task.</li>
          <li>When troubleshooting or checking data as part of a larger workflow.</li>
          <li>When you want to understand an output before using it in a project.</li>
        </ul>
      ),
    },
    !!g?.requirements?.length && {
      id: 'what-you-need',
      title: 'What you need',
      body: (
        <ul>
          {g.requirements.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      ),
    },
    !!g?.howItWorks?.length && {
      id: 'how-it-works',
      title: 'How it works',
      body: (
        <ol>
          {g.howItWorks.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      ),
    },
    {
      id: 'how-to-use',
      title: 'How to use the tool',
      body: (
        <>
          <ol>
            <li>
              <strong>Open the tool.</strong> Start with the relevant <Link href={toolHref}>{t.toLowerCase()} page</Link>.
            </li>
            <li>
              <strong>Enter your input.</strong> Paste text, a hostname, a URL, a file, or values as requested by the interface.
            </li>
            <li>
              <strong>Review the options.</strong> Confirm the format, units, or settings before processing.
            </li>
            <li>
              <strong>Run the check or conversion.</strong> Select the action button and wait for the result.
            </li>
            <li>
              <strong>Verify the output.</strong> Check that it matches your intended use before copying, downloading, or sharing it.
            </li>
          </ol>
          <div className={styles.tip}>
            <strong>Practical tip</strong>
            {isConversion
              ? 'Try a small, known example first so you can confirm the output format before processing a larger input.'
              : isSecurity
                ? 'Use the result as one signal, not a complete security audit. Avoid entering secrets or sensitive production data into tools you do not trust.'
                : 'Compare the result with a trusted reference when accuracy matters, and repeat the check if network or input conditions may have changed.'}
          </div>
        </>
      ),
    },
    examples.length > 0 && {
      id: 'examples',
      title: 'Try it with an example',
      body: (
        <>
          <p>Each example opens the tool with the input already filled in, so you can see a real result in one click.</p>
          <ul className={styles.exampleList}>
            {examples.map((ex, i) => (
              <li key={ex.label}>
                <Link href={`${toolHref}?example=${i}`} className={styles.exampleLink}>
                  <PlayCircle size={16} aria-hidden /> {ex.label}
                  <ArrowRight size={14} aria-hidden className={styles.exampleArrow} />
                </Link>
              </li>
            ))}
          </ul>
        </>
      ),
    },
    {
      id: 'example-workflow',
      title: 'Example workflow',
      body: (
        <p>
          Imagine you are working on a website or preparing data for another application. Open the tool, provide a representative sample, run the operation, and
          inspect the output. If the result is unexpected, check the input for spaces, formatting differences, missing values, or unsupported characters and try
          again.
        </p>
      ),
    },
    !!g?.tips?.length && {
      id: 'tips',
      title: 'Tips for better results',
      body: (
        <ul>
          {g.tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      ),
    },
    {
      id: 'troubleshooting',
      title: 'Common issues and troubleshooting',
      body: (
        <ul>
          <li>
            <strong>Unexpected output:</strong> Recheck the input format, spelling, separators, and any required prefix.
          </li>
          <li>
            <strong>Incomplete result:</strong> Confirm that the source is reachable and that the input contains all required information.
          </li>
          <li>
            <strong>Compatibility:</strong> Make sure the resulting format or value is supported by the application where you plan to use it.
          </li>
          <li>
            <strong>Privacy:</strong> Avoid pasting passwords, private keys, personal records, or confidential business data into untrusted services.
          </li>
        </ul>
      ),
    },
    {
      id: 'limitations',
      title: 'Limitations to keep in mind',
      body: (
        <>
          {!!g?.limitations?.length && (
            <ul>
              {g.limitations.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          )}
          <p>
            Online utilities can simplify routine work, but they may depend on browser support, third-party services, current DNS or network conditions, file limits,
            and the quality of your input. A successful result does not necessarily prove that a system is secure, that a mailbox exists, or that a value is suitable
            for every use case.
          </p>
          {isSecurity && (
            <div className={styles.notice}>
              <strong>Security note:</strong> Use authorized systems only. For passwords and sensitive information, prefer trusted local or audited tools and follow
              your organization’s security policies.
            </div>
          )}
        </>
      ),
    },
    !!g?.privacy && {
      id: 'privacy',
      title: 'Your data and privacy',
      body: <p>{g.privacy}</p>,
    },
    {
      id: 'faq',
      title: 'Frequently asked questions',
      body: (
        <>
          {content.faqs.map((f) => (
            <div key={f.q}>
              <h3>{f.q}</h3>
              <p>{f.a}</p>
            </div>
          ))}
          <h3>Is this tool suitable for beginners?</h3>
          <p>Yes. Start with a simple example, review the result, and use the steps above as a checklist. More advanced tasks may require additional technical context.</p>
          <h3>Should I trust the result automatically?</h3>
          <p>
            No single tool can account for every context. Verify important results independently, especially for security, networking, legal, financial, or
            production work.
          </p>
          <h3>Can I use the result in my project?</h3>
          <p>
            Usually, but check the target platform’s requirements and any relevant privacy, licensing, or security considerations before using or sharing the output.
          </p>
        </>
      ),
    },
    {
      id: 'conclusion',
      title: 'Conclusion',
      body: (
        <p>
          {t} can make a common task faster when used with the right input and a quick verification step. Keep these checks in mind, and consult the documentation
          for the software or service involved when you need more detail.
        </p>
      ),
    },
  ];
  return sections.filter((s): s is GuideSection => Boolean(s));
}

export function ArticleBody({ article, sections }: { article: BlogPostView; sections: GuideSection[] }) {
  return (
    <div className={styles.articleContent}>
      {/* The summary itself is in the hero above */}
      <p>This guide explains the basics, shows a practical workflow, and highlights a few things to check before relying on the result.</p>
      {sections.map((s) => (
        <section key={s.id} aria-labelledby={s.id}>
          <h2 id={s.id}>{s.title}</h2>
          {s.body}
        </section>
      ))}
    </div>
  );
}
