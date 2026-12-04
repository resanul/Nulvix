import { ArrowRight, CheckCircle2, Shield } from 'lucide-react';
import { ComparisonTable } from '../components/ComparisonTable.tsx';
import { VirusTotalVerifyCard } from '../components/VirusTotalVerifyCard.tsx';
import { getRouteByPath, ROUTES } from '../config/routes.ts';
import { SEO_PAGE_SPECS, type SeoPageSpec } from '../data/seoPages.ts';
import { getRouteFaqs, getRouteHowTo, type HowToGuideEntry } from '../seo/routeContent.ts';
import { PageShell } from './PageShell.tsx';

const HOW_TO_SET = new Set<string>([
  'uninstall-guide',
  'extensions-guide',
  'adobe-cc-guide',
  'onedrive-guide',
  'riot-vanguard-guide',
  'antivirus-guide',
  'file-in-use-guide',
]);

export interface GuideDetailPageProps {
  routeId: SeoPageSpec['routeId'];
}

export function GuideDetailPage({ routeId }: GuideDetailPageProps) {
  const spec = SEO_PAGE_SPECS[routeId];
  const route = ROUTES.find((r) => r.id === routeId) ?? getRouteByPath('/')!;
  const faqs = getRouteFaqs(routeId);
  const howTo: HowToGuideEntry | undefined = HOW_TO_SET.has(routeId)
    ? getRouteHowTo(routeId as Parameters<typeof getRouteHowTo>[0])
    : undefined;

  return (
    <PageShell
      currentPath={route.path}
      heading={spec.heading}
      subtitle={spec.subtitle}
      faqs={faqs}
      howTo={howTo}
    >
      <section
        aria-label="Key overview"
        className="rounded-2xl border border-cyan-500/30 bg-[#111726] p-5 sm:p-6 flex items-start gap-3"
      >
        <Shield className="w-5 h-5 text-cyan-300 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-sm sm:text-base text-slate-200 leading-relaxed">{spec.introNote}</p>
      </section>

      {routeId === 'security' && <VirusTotalVerifyCard />}

      {spec.comparison && (
        <ComparisonTable
          rows={spec.comparison.rows}
          heading={spec.comparison.heading}
          subtitle={spec.comparison.subtitle}
          caption={spec.comparison.caption}
          columns={{ revo: spec.comparison.competitorLabel }}
          showIobit={false}
        />
      )}

      <section aria-labelledby="technical-breakdown-heading" className="space-y-5">
        <div className="space-y-1">
          <h2
            id="technical-breakdown-heading"
            className="text-2xl sm:text-3xl font-bold tracking-tight text-white"
          >
            Technical Breakdown &amp; Windows Verification
          </h2>
          <p className="text-sm sm:text-base text-slate-300">
            Verified paths, process handling, and cleanup protections in Nulvix v1.1.1.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {spec.blocks.map((block) => (
            <article
              key={block.title}
              className="min-w-0 rounded-2xl border border-white/10 bg-[#111726] p-5 sm:p-6 space-y-3 flex flex-col justify-between"
            >
              <div className="space-y-2.5">
                {block.badge && (
                  <span className="inline-block text-xs font-mono text-cyan-300 bg-cyan-950/60 border border-cyan-500/30 rounded-full px-2.5 py-0.5">
                    {block.badge}
                  </span>
                )}
                <h3 className="text-base sm:text-lg font-bold text-white">{block.title}</h3>
                <p
                  className="text-sm text-slate-300 leading-relaxed"
                  style={{ overflowWrap: 'anywhere' }}
                >
                  {block.description}
                </p>
              </div>
              <ul className="space-y-2 pt-2 border-t border-white/10">
                {block.items.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-xs sm:text-sm text-slate-200 min-w-0"
                  >
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span className="min-w-0" style={{ overflowWrap: 'anywhere' }}>
                      {item}
                    </span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="related-resources-heading" className="space-y-4">
        <h2
          id="related-resources-heading"
          className="text-xl sm:text-2xl font-bold tracking-tight text-white"
        >
          Related Nulvix Guides &amp; Comparisons
        </h2>
        <div className="flex flex-wrap gap-3">
          {spec.relatedLinks.map((link) => (
            <a
              key={link.path}
              href={link.path}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#111726] px-4 py-2.5 text-sm font-medium text-cyan-300 hover:border-cyan-400/50 hover:text-cyan-200 transition-colors"
            >
              <span>{link.label}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </a>
          ))}
        </div>
      </section>
    </PageShell>
  );
}
