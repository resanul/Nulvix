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
      <section className="rounded-xl border border-white/10 bg-[#111726] p-5 space-y-2 text-slate-300">
        <h2 className="text-xl font-semibold text-white">Zero Telemetry, Zero Popups, Full Source Visibility</h2>
        <p>
          ZeroTrace runs as a portable standard-user WebView2 desktop app and elevates{' '}
          <code className="font-mono text-cyan-300">ZeroTrace.Helper.exe</code> on demand over a SID-restricted Named Pipe.
        </p>
      </section>
    </PageShell>
  );
}
