import { getRouteFaqs, getRouteHowTo } from '../seo/routeContent.ts';
import { PageShell } from './PageShell.tsx';

export function UninstallGuidePage() {
  const faqs = getRouteFaqs('uninstall-guide');
  const howTo = getRouteHowTo('uninstall-guide');

  return (
    <PageShell
      currentPath="/how-to-completely-uninstall-programs-windows"
      heading="How to Completely Uninstall Programs on Windows 10 & 11"
      subtitle="Follow this step-by-step workflow to remove Win32 and UWP software cleanly, preview AppData, ProgramData, and Registry leftovers safely, and keep 1-click Quarantine rollback."
      howTo={howTo}
      faqs={faqs}
    >
      <section className="rounded-xl border border-white/10 bg-[#111726] p-6 space-y-4 text-slate-300">
        <h2 className="text-xl font-bold text-white">3-Tier SafetyGuard: Safe, Review, and Protected Rules</h2>
        <p className="leading-relaxed">
          ZeroTrace scans both classic Win32 applications and Windows Store / UWP apps. Leftovers in the file system and registry are filtered using an intelligent 3-tier classification:
        </p>
        <ul className="list-disc list-inside space-y-1.5 pl-2 text-sm">
          <li><strong className="text-emerald-300 font-semibold">Safe:</strong> App-specific directories, logs, caches, and isolated registry keys that can be purged immediately.</li>
          <li><strong className="text-amber-300 font-semibold">Review:</strong> Shared user data or configurations requiring your manual approval before deletion.</li>
          <li><strong className="text-rose-300 font-semibold">Protected:</strong> Critical Windows system directories, drivers, and core registry hives that ZeroTrace prevents you from accidentally touching.</li>
        </ul>
        <p className="leading-relaxed text-sm">
          With the real-time <strong className="text-cyan-300 font-semibold">ETW Install Monitor</strong>, ZeroTrace tracks all modifications during installations. If any file is locked by a stubborn background process, the built-in <strong className="text-cyan-300 font-semibold">Force Unlocker</strong> frees the handle via Windows Restart Manager, while the <strong className="text-cyan-300 font-semibold">Quarantine Vault</strong> allows 1-click Rollback at any time.
        </p>
      </section>
    </PageShell>
  );
}
