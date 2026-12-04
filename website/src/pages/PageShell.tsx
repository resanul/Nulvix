import type { ReactNode } from 'react';
import { DOWNLOAD_URL, PRODUCT_FACTS, REPO_URL } from '../config/site.ts';
import type { FaqEntry, HowToGuideEntry } from '../seo/routeContent.ts';
import { FaqAccordion } from '../components/FaqAccordion.tsx';
import { Layout } from '../components/Layout.tsx';

export interface PageShellProps {
  currentPath: string;
  heading: string;
  subtitle: string;
  children?: ReactNode;
  faqs?: readonly FaqEntry[];
  howTo?: HowToGuideEntry;
}

export function PageShell({
  currentPath,
  heading,
  subtitle,
  children,
  faqs,
  howTo,
}: PageShellProps) {
  return (
    <Layout currentPath={currentPath}>
      <section className="space-y-4">
        <p className="text-xs font-mono uppercase tracking-wider text-cyan-300">
          {PRODUCT_FACTS.os} • {PRODUCT_FACTS.license} Open Source
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
          {heading}
        </h1>
        <p className="text-base sm:text-lg text-slate-300 max-w-3xl leading-relaxed">
          {subtitle}
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <a
            href={DOWNLOAD_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg bg-cyan-400 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-300 transition-colors"
          >
            Download {PRODUCT_FACTS.packageArchive} ({PRODUCT_FACTS.downloadSize})
          </a>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg border border-white/15 bg-[#111726] px-5 py-2.5 text-sm font-medium text-slate-200 hover:border-cyan-400/50 hover:text-white transition-colors"
          >
            View Source on GitHub
          </a>
        </div>
      </section>

      {children ? children : null}

      {howTo ? (
        <section aria-labelledby="howto-heading" className="space-y-4">
          <h2 id="howto-heading" className="text-2xl font-semibold text-white">
            {howTo.name}
          </h2>
          <p className="text-slate-300">{howTo.description}</p>
          <ol className="space-y-4">
            {howTo.steps.map((step, index) => (
              <li
                key={step.name}
                className="rounded-xl border border-white/10 bg-[#111726] p-5 space-y-2"
              >
                <h3 className="text-lg font-semibold text-white">
                  Step {index + 1}: {step.name}
                </h3>
                <p className="text-slate-300" style={{ overflowWrap: 'anywhere' }}>
                  {step.text}
                </p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {faqs && faqs.length > 0 ? <FaqAccordion faqs={faqs} /> : null}
    </Layout>
  );
}
