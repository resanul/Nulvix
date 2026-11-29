import { getRouteFaqs } from '../seo/routeContent.ts';
import { PageShell } from './PageShell.tsx';

export function RevoAlternativePage() {
  const faqs = getRouteFaqs('revo-alternative');

  return (
    <PageShell
      currentPath="/revo-uninstaller-alternative"
      heading="Free, Open-Source Revo Uninstaller Alternative"
      subtitle="ZeroTrace gives you real-time ETW install monitoring, Windows Store UWP app removal, multi-browser extension management, and Force Unlocker in a portable MIT-licensed Windows x64 ZIP—with zero paid tiers or upsell banners."
      faqs={faqs}
    >
      <section className="rounded-xl border border-white/10 bg-[#111726] p-5 space-y-2 text-slate-300">
        <h2 className="text-xl font-semibold text-white">Why Switch from Revo to ZeroTrace?</h2>
        <p>
          Extract <code className="font-mono text-cyan-300">ZeroTrace-win-x64.zip</code> and launch{' '}
          <code className="font-mono text-cyan-300">ZeroTrace.exe</code> without installing background services or paying for Pro upgrades.
        </p>
      </section>
    </PageShell>
  );
}
