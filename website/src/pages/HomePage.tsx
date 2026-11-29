import { useState } from 'react';
import {
  Layers,
  Monitor,
  Chrome,
  Zap,
  Activity,
  RotateCcw,
  Lock,
  Download,
  Cpu,
  Terminal,
  Shield,
  Sparkles,
  ExternalLink
} from 'lucide-react';
import { DOWNLOAD_URL, PRODUCT_FACTS, REPO_URL } from '../config/site.ts';
import { getRouteFaqs } from '../seo/routeContent.ts';
import { PageShell } from './PageShell.tsx';

interface WalkthroughTab {
  id: string;
  title: string;
  badge: string;
  icon: typeof Layers;
  image: string;
  webp: string;
  desc: string;
}

const WALKTHROUGH_STEPS: WalkthroughTab[] = [
  {
    id: 'programs',
    title: '1. Desktop Programs',
    badge: 'Win32 & MSI',
    icon: Layers,
    image: '/images/01-programs.png',
    webp: '/images/01-programs.webp',
    desc: 'Instant discovery of 32-bit & 64-bit software from ARP registry hives, MSI database, and Winget packages. Features auto-fit and resizable columns.'
  },
  {
    id: 'windows-apps',
    title: '2. Windows Apps',
    badge: 'Store & UWP',
    icon: Monitor,
    image: '/images/02-windows-apps.png',
    webp: '/images/02-windows-apps.webp',
    desc: 'Dedicated partition for modern UWP and MSIX applications. Protects critical OS components while allowing clean removal of Store apps.'
  },
  {
    id: 'browser-extensions',
    title: '3. Browser Extensions',
    badge: 'Multi-Browser',
    icon: Chrome,
    image: '/images/03-browser-extensions.png',
    webp: '/images/03-browser-extensions.webp',
    desc: 'Inspect and batch-uninstall extensions across Google Chrome, Microsoft Edge, Brave, and Mozilla Firefox across multiple user profiles.'
  },
  {
    id: 'residual-cleaner',
    title: '4. Residual Scanner',
    badge: 'SafetyGuard',
    icon: Zap,
    image: '/images/04-residual-cleanup-modal.png',
    webp: '/images/04-residual-cleanup-modal.webp',
    desc: 'Surgical leftover detection across AppData, ProgramData, and Registry with smart 3-tier risk grading (Safe, Review, Protected) and draggable modal.'
  },
  {
    id: 'install-monitor',
    title: '5. Install Monitor',
    badge: 'Kernel ETW',
    icon: Activity,
    image: '/images/05-install-monitor.png',
    webp: '/images/05-install-monitor.webp',
    desc: 'Zero-driver kernel tracing using Event Tracing for Windows (ETW). Logs every file creation, registry write, and service during setup.'
  },
  {
    id: 'quarantine-undo',
    title: '6. Quarantine & Undo',
    badge: '1-Click Rollback',
    icon: RotateCcw,
    image: '/images/06-quarantine-undo.png',
    webp: '/images/06-quarantine-undo.webp',
    desc: 'Every file and registry key deleted during uninstallation is safely quarantined in an isolated vault. Restore uninstalled programs in 1 click.'
  },
  {
    id: 'force-unlocker',
    title: '7. Force Unlocker',
    badge: 'Restart Manager',
    icon: Lock,
    image: '/images/07-force-unlocker.png',
    webp: '/images/07-force-unlocker.webp',
    desc: 'Integrates with Windows Restart Manager (rstrtmgr.dll) to release stubborn process locks, DLL handles, and schedule boot-time deletes.'
  }
];

const COMPARISON_ROWS = [
  {
    feature: 'Price & Licensing',
    zeroTrace: '100% Free & Open-Source (MIT)',
    iobit: 'Freemium ($19.99/yr Pro upsell)',
    revo: 'Commercial ($24.95 Pro)',
    windowsDefault: 'Included with Windows'
  },
  {
    feature: 'Telemetry & Ads',
    zeroTrace: 'Zero Ads, Zero Telemetry',
    iobit: 'Popups, Promotional Ads & Tracking',
    revo: 'Upsell Banners in Free Edition',
    windowsDefault: 'Native Windows Diagnostics'
  },
  {
    feature: 'Client Requirements',
    zeroTrace: 'Standalone Portable EXE (Zero Setup)',
    iobit: 'Heavy Background Services',
    revo: 'Traditional Installer Required',
    windowsDefault: 'Built-in'
  },
  {
    feature: 'Browser Extensions Cleaner',
    zeroTrace: 'Chrome, Edge, Brave, Firefox',
    iobit: 'Chrome & Edge only (Limited)',
    revo: 'Basic Browser Add-ons',
    windowsDefault: 'Not Supported'
  },
  {
    feature: 'Real-Time Kernel ETW Tracking',
    zeroTrace: 'Yes (Zero-Driver ETW Engine)',
    iobit: 'Heuristic Hooking (Prone to errors)',
    revo: 'Snapshot Comparison Only',
    windowsDefault: 'Not Supported'
  },
  {
    feature: 'Safe 1-Click Rollback / Quarantine',
    zeroTrace: 'Yes (Isolated Vault + Restore Point)',
    iobit: 'Backup in Pro only',
    revo: 'Registry backup only',
    windowsDefault: 'None'
  },
  {
    feature: 'Process Unlocker (Restart Manager)',
    zeroTrace: 'Built-in (rstrtmgr.dll integration)',
    iobit: 'Separate tool download',
    revo: 'Hunter mode only',
    windowsDefault: 'None (File In Use Error)'
  }
];

export function HomePage() {
  const faqs = getRouteFaqs('home');
  const [activeStep, setActiveStep] = useState<number>(0);
  const currentStep = WALKTHROUGH_STEPS[activeStep];

  return (
    <PageShell
      currentPath="/"
      heading="ZeroTrace — Free, Open-Source Windows Uninstaller Without Bloat"
      subtitle="Portable Windows 10 & 11 (x64) uninstaller with Win32 & UWP separation, 3-tier SafetyGuard residual cleanup, multi-browser extension removal, live ETW kernel install monitor, Force Unlocker, and 1-click Quarantine rollback."
      faqs={faqs}
    >
      {/* Hero Visual Pill */}
      <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-cyan-300">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20">
          <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
          <span>Production v{PRODUCT_FACTS.version} Live</span>
        </span>
        <span className="text-slate-500">•</span>
        <span className="text-emerald-400 font-semibold">100% Free Portable Executable</span>
      </div>

      {/* Interactive 7-Step Product Tour */}
      <section aria-labelledby="interactive-tour-heading" className="space-y-6 pt-4">
        <div className="space-y-1">
          <h2 id="interactive-tour-heading" className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Interactive Product Tour (7 Core Capabilities)
          </h2>
          <p className="text-sm sm:text-base text-slate-300">
            Click through the steps below to inspect the authentic ZeroTrace application screens captured directly from the live build.
          </p>
        </div>

        {/* Tab Buttons */}
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="ZeroTrace Feature Tour">
          {WALKTHROUGH_STEPS.map((step, idx) => {
            const Icon = step.icon;
            const isSelected = activeStep === idx;
            return (
              <button
                key={step.id}
                role="tab"
                id={`tab-${step.id}`}
                aria-selected={isSelected}
                aria-controls={`panel-${step.id}`}
                onClick={() => setActiveStep(idx)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40 shadow-lg shadow-cyan-500/10'
                    : 'bg-[#111726] text-slate-300 hover:text-white border border-white/5 hover:border-white/15'
                }`}
              >
                <Icon className={`w-4 h-4 ${isSelected ? 'text-cyan-400' : 'text-slate-400'}`} />
                <span>{step.title}</span>
              </button>
            );
          })}
        </div>

        {/* Simulated Windows 11 Window Frame */}
        <div
          role="tabpanel"
          id={`panel-${currentStep.id}`}
          aria-labelledby={`tab-${currentStep.id}`}
          className="rounded-2xl border border-white/10 bg-[#111726] shadow-2xl overflow-hidden"
        >
          {/* Title Bar */}
          <div className="h-10 bg-[#0E1320] border-b border-white/5 px-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-red-500/80 inline-block" />
              <span className="w-3 h-3 rounded-full bg-yellow-500/80 inline-block" />
              <span className="w-3 h-3 rounded-full bg-green-500/80 inline-block" />
              <span className="ml-3 text-xs font-mono text-slate-400">
                ZeroTrace — {currentStep.title}
              </span>
            </div>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded text-cyan-300 bg-cyan-950/60 border border-cyan-500/30">
              {currentStep.badge}
            </span>
          </div>

          {/* Screenshot Display with Picture element */}
          <div className="relative bg-[#090D16]">
            <picture>
              <source srcSet={currentStep.webp} type="image/webp" />
              <img
                src={currentStep.image}
                alt={`ZeroTrace ${currentStep.title} interface`}
                width={1280}
                height={820}
                loading="eager"
                className="w-full h-auto object-cover"
              />
            </picture>

            <div className="p-6 bg-gradient-to-t from-[#0E1320] to-[#111726]/90 border-t border-white/5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  {currentStep.title}
                </h3>
                <p className="text-sm text-slate-300 mt-1 max-w-3xl">
                  {currentStep.desc}
                </p>
              </div>
              <a
                href={DOWNLOAD_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold text-slate-950 bg-cyan-400 hover:bg-cyan-300 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Download Portable EXE</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Head-to-Head Comparison Matrix Table */}
      <section aria-labelledby="comparison-heading" className="space-y-4 pt-6">
        <div className="space-y-1">
          <h2 id="comparison-heading" className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Head-to-Head Comparison: ZeroTrace vs Others
          </h2>
          <p className="text-sm sm:text-base text-slate-300">
            See how ZeroTrace compares to commercial uninstallers and default Windows Add/Remove Programs.
          </p>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-white/10 shadow-2xl bg-[#111726]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#0E1320] text-xs uppercase font-mono tracking-wider border-b border-white/5">
              <tr>
                <th className="py-4 px-6 text-slate-400">Feature</th>
                <th className="py-4 px-6 text-cyan-400 font-bold bg-cyan-500/10 border-x border-cyan-500/20">
                  ZeroTrace v{PRODUCT_FACTS.version}
                </th>
                <th className="py-4 px-6 text-slate-400">IObit Uninstaller</th>
                <th className="py-4 px-6 text-slate-400">Revo Uninstaller</th>
                <th className="py-4 px-6 text-slate-400">Windows Default</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {COMPARISON_ROWS.map((row, i) => (
                <tr key={i} className="hover:bg-slate-800/20 transition-colors">
                  <td className="py-4 px-6 font-medium text-slate-200">{row.feature}</td>
                  <td className="py-4 px-6 font-semibold text-cyan-300 bg-cyan-500/10 border-x border-cyan-500/20">
                    {row.zeroTrace}
                  </td>
                  <td className="py-4 px-6 text-slate-400">{row.iobit}</td>
                  <td className="py-4 px-6 text-slate-400">{row.revo}</td>
                  <td className="py-4 px-6 text-slate-500">{row.windowsDefault}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Technical Architecture */}
      <section aria-labelledby="architecture-heading" className="space-y-4 pt-6">
        <h2 id="architecture-heading" className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Under the Hood: Architecture &amp; Safety
        </h2>
        <div className="grid gap-6 md:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-[#111726] p-5 space-y-2">
            <div className="flex items-center gap-2 text-cyan-400 mb-1">
              <Cpu className="w-5 h-5" />
              <h3 className="font-bold text-white">C# .NET 8 Engine</h3>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              Native Win32 P/Invoke integration, 32/64-bit registry enumeration, and PackageManager queries with memory-safe execution.
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#111726] p-5 space-y-2">
            <div className="flex items-center gap-2 text-emerald-400 mb-1">
              <Terminal className="w-5 h-5" />
              <h3 className="font-bold text-white">Elevated IPC Worker</h3>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              Standard-privilege UI shell. When elevated file or registry deletion is needed, ZeroTrace.Helper.exe executes via a SID-restricted Named Pipe.
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#111726] p-5 space-y-2">
            <div className="flex items-center gap-2 text-cyan-400 mb-1">
              <Shield className="w-5 h-5" />
              <h3 className="font-bold text-white">WebView2 Desktop Host</h3>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              Evergreen Chromium rendering without the memory footprint of Electron. Fast 60 FPS dark-mode UI with zero telemetry.
            </p>
          </div>
        </div>
      </section>

      {/* 1-Click Download Quickstart Banner */}
      <section aria-labelledby="download-card-heading" className="rounded-2xl border border-cyan-500/30 bg-gradient-to-br from-[#111726] to-[#0D121F] p-8 space-y-6">
        <div className="space-y-2 text-center max-w-2xl mx-auto">
          <h2 id="download-card-heading" className="text-2xl sm:text-3xl font-bold text-white">
            Get ZeroTrace v{PRODUCT_FACTS.version} (Standalone Executable)
          </h2>
          <p className="text-sm text-slate-300">
            Self-contained for Windows 10 &amp; 11 (64-bit). No installer, no Node.js, and no .NET runtime installation required.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
          <div className="p-4 rounded-xl bg-slate-900/60 border border-white/5">
            <div className="text-xs font-mono font-bold text-cyan-400 mb-1">STEP 01</div>
            <div className="text-sm font-semibold text-white">Download ZIP</div>
            <div className="text-xs text-slate-400 mt-0.5">Download ZeroTrace-win-x64.zip (~82 MB).</div>
          </div>
          <div className="p-4 rounded-xl bg-slate-900/60 border border-white/5">
            <div className="text-xs font-mono font-bold text-cyan-400 mb-1">STEP 02</div>
            <div className="text-sm font-semibold text-white">Extract Folder</div>
            <div className="text-xs text-slate-400 mt-0.5">Unzip anywhere on your disk or USB drive.</div>
          </div>
          <div className="p-4 rounded-xl bg-slate-900/60 border border-white/5">
            <div className="text-xs font-mono font-bold text-cyan-400 mb-1">STEP 03</div>
            <div className="text-sm font-semibold text-white">Double-Click EXE</div>
            <div className="text-xs text-slate-400 mt-0.5">Run ZeroTrace.exe to start cleaning immediately.</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
          <a
            href={DOWNLOAD_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl text-sm font-bold text-slate-950 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:opacity-95 shadow-lg shadow-cyan-500/20 transition-all cursor-pointer"
          >
            <Download className="w-5 h-5" />
            <span>Download ZeroTrace-win-x64.zip</span>
          </a>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-medium text-slate-300 bg-slate-800/80 hover:bg-slate-700/80 border border-white/10 transition-colors"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Source Code on GitHub</span>
          </a>
        </div>
      </section>
    </PageShell>
  );
}
