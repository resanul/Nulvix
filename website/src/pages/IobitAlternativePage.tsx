import { DOWNLOAD_URL, PRODUCT_FACTS } from '../config/site.ts';
import { getRouteFaqs } from '../seo/routeContent.ts';
import { PageShell } from './PageShell.tsx';

export function IobitAlternativePage() {
  const faqs = getRouteFaqs('iobit-alternative');

  return (
    <PageShell
      currentPath="/iobit-uninstaller-alternative"
      heading="Clean IObit Uninstaller Alternative Without Ads or Bloat"
      subtitle="ZeroTrace removes stubborn desktop apps, Windows Store packages, and browser extensions without promotional popups, bundleware, telemetry, or persistent background services."
      faqs={faqs}
    >
      <section className="rounded-xl border border-white/10 bg-[#111726] p-6 space-y-4 text-slate-300">
        <h2 className="text-xl font-bold text-white">Zero Bloat, Zero Kernel Drivers (.sys), 100% Free MIT Open Source</h2>
        <p className="leading-relaxed">
          Unlike commercial tools that install always-on background service daemons and low-level kernel driver (.sys) files, ZeroTrace operates purely in user mode with zero persistent drivers and zero telemetry. It never installs adware, promo notifications, or upsell bundles.
        </p>
        <p className="leading-relaxed">
          ZeroTrace runs as a portable standard-user WebView2 desktop app and elevates{' '}
          <code className="font-mono text-cyan-300">ZeroTrace.Helper.exe</code> on demand over a SID-restricted Named Pipe. Released under the permissive <strong className="text-white font-semibold">{PRODUCT_FACTS.license} License</strong> by {PRODUCT_FACTS.author}.
        </p>
        <div className="pt-2">
          <a
            href={DOWNLOAD_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-300 transition-colors"
          >
            Download {PRODUCT_FACTS.packageArchive}
          </a>
        </div>
      </section>
    </PageShell>
  );
}
