import type { ReactNode } from 'react';
import {
  DOWNLOAD_URL,
  ISSUES_URL,
  NAV_LINKS,
  PRODUCT_FACTS,
  RELEASES_URL,
  REPO_URL,
} from '../config/site.ts';
import type { FaqEntry, HowToGuideEntry } from '../seo/routeContent.ts';

interface PageShellProps {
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
    <div className="min-h-screen flex flex-col bg-[#090D16] text-slate-100">
      <header className="border-b border-white/10 bg-[#060910]/90">
        <div className="mx-auto max-w-6xl px-4 py-4 flex flex-wrap items-center justify-between gap-4">
          <a
            href="/"
            className="flex items-center gap-3 text-white font-semibold tracking-tight"
          >
            <picture>
              <source srcSet={PRODUCT_FACTS.logoWebpPath} type="image/webp" />
              <img
                src={PRODUCT_FACTS.logoPath}
                alt="ZeroTrace Uninstaller logo"
                width={36}
                height={36}
                className="rounded-lg"
              />
            </picture>
            <span>{PRODUCT_FACTS.name}</span>
            <span className="text-xs font-mono text-cyan-300 border border-cyan-500/40 bg-cyan-950/50 rounded-full px-2 py-0.5">
              v{PRODUCT_FACTS.version}
            </span>
          </a>

          <nav aria-label="Primary navigation" className="flex flex-wrap items-center gap-4 text-sm">
            {NAV_LINKS.map((link) => {
              const isActive = currentPath === link.path;
              return (
                <a
                  key={link.path}
                  href={link.path}
                  aria-current={isActive ? 'page' : undefined}
                  className={
                    isActive
                      ? 'text-cyan-300 font-medium underline underline-offset-4'
                      : 'text-slate-300 hover:text-white transition-colors'
                  }
                >
                  {link.label}
                </a>
              );
            })}
            <a
              href={DOWNLOAD_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg bg-cyan-500 px-3.5 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 transition-colors"
            >
              Download v{PRODUCT_FACTS.version}
            </a>
          </nav>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 py-12 space-y-10">
        <section className="space-y-4">
          <p className="text-xs font-mono uppercase tracking-wider text-cyan-300">
            {PRODUCT_FACTS.os} • {PRODUCT_FACTS.license} Open Source
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
            {heading}
          </h1>
          <p className="text-base sm:text-lg text-slate-300 max-w-3xl">
            {subtitle}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href={DOWNLOAD_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400 transition-colors"
            >
              Download {PRODUCT_FACTS.packageArchive} ({PRODUCT_FACTS.downloadSize})
            </a>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-white/15 bg-[#111726] px-5 py-2.5 text-sm font-medium text-slate-200 hover:border-cyan-400/50 transition-colors"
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
                  <p className="text-slate-300">{step.text}</p>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        {faqs && faqs.length > 0 ? (
          <section aria-labelledby="faq-heading" className="space-y-4">
            <h2 id="faq-heading" className="text-2xl font-semibold text-white">
              Frequently Asked Questions
            </h2>
            <dl className="space-y-4">
              {faqs.map((faq) => (
                <div
                  key={faq.question}
                  className="rounded-xl border border-white/10 bg-[#111726] p-5 space-y-2"
                >
                  <dt className="font-semibold text-white">{faq.question}</dt>
                  <dd className="text-slate-300">{faq.answer}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}
      </main>

      <footer className="border-t border-white/10 bg-[#060910] py-8">
        <div className="mx-auto max-w-6xl px-4 flex flex-wrap items-center justify-between gap-4 text-sm text-slate-400">
          <p>
            {PRODUCT_FACTS.fullName} v{PRODUCT_FACTS.version} — {PRODUCT_FACTS.license}{' '}
            License • {PRODUCT_FACTS.author}
          </p>
          <div className="flex flex-wrap gap-5">
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="text-slate-300 hover:text-white">
              GitHub
            </a>
            <a href={RELEASES_URL} target="_blank" rel="noopener noreferrer" className="text-slate-300 hover:text-white">
              Releases
            </a>
            <a href={ISSUES_URL} target="_blank" rel="noopener noreferrer" className="text-slate-300 hover:text-white">
              Issues
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
