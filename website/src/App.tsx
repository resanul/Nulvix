import { useState } from 'react';
import {
  Download,
  Github,
  Shield,
  Zap,
  RotateCcw,
  Layers,
  Chrome,
  Activity,
  CheckCircle2,
  ChevronDown,
  Terminal,
  Cpu,
  Lock,
  Sparkles,
  Monitor,
  ExternalLink
} from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<number>(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const showcaseTabs = [
    {
      id: 'programs',
      title: 'Desktop Programs',
      badge: 'Win32 & MSI',
      icon: Layers,
      image: '/images/01-programs.png',
      desc: 'Complete discovery of traditional 32-bit and 64-bit desktop software from ARP registry hives, Windows Installer (MSI), and Winget. Features resizable columns and instant search.'
    },
    {
      id: 'windows-apps',
      title: 'Windows Store Apps',
      badge: 'UWP / MSIX',
      icon: Monitor,
      image: '/images/02-windows-apps.png',
      desc: 'Dedicated partition for modern UWP and MSIX applications. Automatically separates third-party store packages from critical core Windows OS components to prevent system bricking.'
    },
    {
      id: 'browser-extensions',
      title: 'Browser Extensions',
      badge: 'Multi-Browser',
      icon: Chrome,
      image: '/images/03-browser-extensions.png',
      desc: 'Inspect, calculate on-disk footprints, and batch-uninstall extensions across Google Chrome, Microsoft Edge, Brave, and Mozilla Firefox across multiple user profiles.'
    },
    {
      id: 'residual-cleaner',
      title: 'Residual Scanner',
      badge: 'Deep Clean',
      icon: Zap,
      image: '/images/04-residual-cleanup-modal.png',
      desc: 'Surgical leftover detection across AppData, ProgramData, and Registry with smart risk grading (Safe, Review, Protected) and draggable, movable confirmation dialog.'
    },
    {
      id: 'install-monitor',
      title: 'Install Monitor',
      badge: 'Kernel ETW',
      icon: Activity,
      image: '/images/05-install-monitor.png',
      desc: 'Zero-driver kernel tracing using Event Tracing for Windows (ETW). Tracks all file creations, registry writes, and services created during fresh setups for 100% clean removal.'
    },
    {
      id: 'quarantine-undo',
      title: 'Quarantine & Rollback',
      badge: 'Zero-Risk',
      icon: RotateCcw,
      image: '/images/06-quarantine-undo.png',
      desc: 'Every file and registry key deleted during uninstallation is safely quarantined in an isolated vault. Restore any uninstalled program back in 1 click anytime.'
    }
  ];

  const comparisonData = [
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

  const faqs = [
    {
      q: 'Do I need to install Node.js, npm, or any .NET runtime to run ZeroTrace?',
      a: 'No! ZeroTrace is packaged as a completely self-contained, portable Windows application. Everything needed to run the app—including the .NET 8 runtime, WebView2 interop, and UI assets—is bundled right into the executable. Simply unzip and double-click ZeroTrace.exe.'
    },
    {
      q: 'How does ZeroTrace ensure system files are never accidentally deleted?',
      a: 'ZeroTrace incorporates an out-of-process SafetyGuard engine. It validates target filepaths against Windows SystemRoot (C:\\Windows), Program Files dependencies, and Microsoft digital certificate signatures. Items classified as "Protected" cannot be deleted.'
    },
    {
      q: 'What makes the Browser Extension Manager different from in-browser settings?',
      a: 'When an extension is uninstalled through a browser, residual extension directories, IndexedDB databases, and cached blobs often remain on disk. ZeroTrace scans the physical filesystem of Chrome, Edge, Brave, and Firefox across all user profiles, purges on-disk leftovers, and backs them up into quarantine first.'
    },
    {
      q: 'How does the Live Install Monitor work without installing third-party kernel drivers?',
      a: 'ZeroTrace utilizes native Event Tracing for Windows (ETW), Microsoft\'s high-speed kernel logging system. It listens directly to OS process, filesystem, and registry write events in real-time while an installer executes, producing an exact bit-for-bit manifest.'
    },
    {
      q: 'What is the Quarantine & Undo feature?',
      a: 'Before any file, folder, or registry key is erased, ZeroTrace securely copies it into a compressed, timestamped quarantine vault. If you ever change your mind or a legacy program misbehaves, navigate to the Quarantine tab and click "Undo / Restore" to instantly restore everything.'
    },
    {
      q: 'Is ZeroTrace really 100% free with no hidden fees or advertisements?',
      a: 'Yes! ZeroTrace is an open-source project licensed under the MIT License. There are no "Pro" tiers, no feature locks, no background update services, and absolutely zero analytics or telemetry sent over the network.'
    }
  ];

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100 selection:bg-cyan-500/30 selection:text-cyan-200">
      {/* Glow Orbs */}
      <div className="fixed top-0 left-1/4 w-[500px] h-[500px] bg-cyan-500/10 rounded-full blur-[120px] pointer-events-none -z-10" />
      <div className="fixed top-1/3 right-1/4 w-[600px] h-[600px] bg-emerald-500/10 rounded-full blur-[140px] pointer-events-none -z-10" />

      {/* 1. Header / Navbar */}
      <nav className="sticky top-0 z-50 backdrop-blur-xl bg-[#090D16]/80 border-b border-white/5 transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/images/logo.png" alt="ZeroTrace" className="w-9 h-9 rounded-lg shadow-lg shadow-cyan-500/20" />
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-lg tracking-tight text-white">ZeroTrace</span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                v1.0.0
              </span>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-300">
            <a href="#features" className="hover:text-cyan-400 transition-colors">Features</a>
            <a href="#showcase" className="hover:text-cyan-400 transition-colors">Live Tour</a>
            <a href="#comparison" className="hover:text-cyan-400 transition-colors">Comparison</a>
            <a href="#architecture" className="hover:text-cyan-400 transition-colors">Architecture</a>
            <a href="#faq" className="hover:text-cyan-400 transition-colors">FAQ</a>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="https://github.com/resanul/ZeroTrace"
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-700/80 border border-white/10 transition-all"
            >
              <Github className="w-4 h-4" />
              <span>GitHub</span>
            </a>
            <a
              href="https://github.com/resanul/ZeroTrace/releases/latest"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold text-slate-950 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 shadow-md shadow-cyan-500/25 transition-all transform hover:-translate-y-0.5"
            >
              <Download className="w-4 h-4" />
              <span>Download EXE</span>
            </a>
          </div>
        </div>
      </nav>

      {/* 2. Hero Section */}
      <section className="relative pt-20 pb-16 md:pt-28 md:pb-24 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
          {/* Announcement pill */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-gradient-to-r from-cyan-500/10 to-emerald-500/10 border border-cyan-500/20 text-cyan-300 mb-8 backdrop-blur-md">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            <span>ZeroTrace v1.0.0 Production Release</span>
            <span className="text-slate-500">•</span>
            <span className="text-emerald-400 font-semibold">100% Free & Portable</span>
          </div>

          {/* Main Headline */}
          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-white max-w-4xl mx-auto leading-[1.15]">
            The Surgical Windows Uninstaller That Leaves{' '}
            <span className="text-gradient-cyan">Zero Trace</span> Behind.
          </h1>

          <p className="mt-6 text-base sm:text-lg lg:text-xl text-slate-400 max-w-2xl mx-auto leading-relaxed">
            Eliminate bloated, ad-ridden uninstallers. ZeroTrace deep-cleans stubborn Win32 software, Windows Store apps, and browser extensions with kernel-level install tracking and 1-click rollback.
          </p>

          {/* Action Buttons */}
          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
            <a
              href="https://github.com/resanul/ZeroTrace/releases/latest"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-8 py-4 rounded-xl text-sm font-bold text-slate-950 bg-gradient-to-r from-cyan-400 via-teal-400 to-emerald-400 hover:opacity-95 shadow-xl shadow-cyan-500/20 transition-all transform hover:-translate-y-0.5 cursor-pointer"
            >
              <Download className="w-5 h-5" />
              <span>Download Portable EXE (v1.0.0)</span>
            </a>
            <a
              href="https://github.com/resanul/ZeroTrace"
              target="_blank"
              rel="noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-xl text-sm font-semibold text-slate-200 bg-slate-900/90 hover:bg-slate-800/90 border border-white/10 hover:border-white/20 transition-all"
            >
              <Github className="w-5 h-5" />
              <span>Source Code & Specs</span>
            </a>
          </div>

          {/* Micro badges / Guarantee */}
          <div className="mt-12 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>No Node.js or .NET Runtime Setup</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Zero Background Services or Telemetry</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Windows 10 & 11 (64-bit)</span>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Interactive Live Feature Showcase (Tour) */}
      <section id="showcase" className="py-16 md:py-24 bg-[#0B0F19]/80 border-y border-white/5 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-400">Interactive Tour</h2>
            <p className="mt-2 text-3xl sm:text-4xl font-extrabold text-white">
              Explore Every Feature in Real Time
            </p>
            <p className="mt-3 text-slate-400 text-sm sm:text-base">
              Click through the tabs below to inspect the authentic ZeroTrace application screens captured directly from the live build.
            </p>
          </div>

          {/* Tab Navigation Chips */}
          <div className="flex flex-wrap items-center justify-center gap-2 mb-8">
            {showcaseTabs.map((t, idx) => {
              const Icon = t.icon;
              const isActive = activeTab === idx;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(idx)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 shadow-lg shadow-cyan-500/10'
                      : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 border border-white/5 hover:border-white/10'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-cyan-400' : 'text-slate-400'}`} />
                  <span>{t.title}</span>
                </button>
              );
            })}
          </div>

          {/* Window Chrome & Showcase Screen */}
          <div className="rounded-2xl bg-[#111726] border border-white/10 shadow-2xl overflow-hidden">
            {/* Windows 11 simulated window bar */}
            <div className="h-10 bg-[#0E1320] border-b border-white/5 px-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-red-500/80 inline-block" />
                <span className="w-3 h-3 rounded-full bg-yellow-500/80 inline-block" />
                <span className="w-3 h-3 rounded-full bg-green-500/80 inline-block" />
                <span className="ml-3 text-xs font-mono text-slate-400">ZeroTrace — {showcaseTabs[activeTab].title}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] px-2 py-0.5 rounded font-mono text-cyan-400 bg-cyan-500/10 border border-cyan-500/20">
                  {showcaseTabs[activeTab].badge}
                </span>
              </div>
            </div>

            {/* Screen Image with overlay description */}
            <div className="relative group bg-[#090D16]">
              <img
                src={showcaseTabs[activeTab].image}
                alt={showcaseTabs[activeTab].title}
                className="w-full h-auto object-cover transition-all"
              />
              <div className="p-6 bg-gradient-to-t from-[#0E1320] to-[#111726]/90 border-t border-white/5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    {showcaseTabs[activeTab].title}
                  </h3>
                  <p className="text-sm text-slate-300 mt-1 max-w-3xl">
                    {showcaseTabs[activeTab].desc}
                  </p>
                </div>
                <a
                  href="https://github.com/resanul/ZeroTrace/releases/latest"
                  className="shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold text-slate-950 bg-cyan-400 hover:bg-cyan-300 transition-all cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Try It in ZeroTrace</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Core Features Grid */}
      <section id="features" className="py-20 md:py-28 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-400">High-Performance Capabilities</h2>
            <p className="mt-2 text-3xl sm:text-4xl font-extrabold text-white">
              Engineered with Precision & Safety
            </p>
            <p className="mt-3 text-slate-400 text-sm sm:text-base">
              Standard Windows uninstall leaves behind hundreds of registry entries and orphaned files. ZeroTrace executes a thorough, multi-layered sweep.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Card 1 */}
            <div className="p-6 rounded-2xl bg-[#111726]/80 border border-white/5 hover:border-cyan-500/30 transition-all hover:-translate-y-1 group">
              <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 mb-5 group-hover:scale-110 transition-transform">
                <Layers className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-white">Programs vs Store Apps Separation</h3>
              <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                Win32 programs and UWP/MSIX store applications have fundamentally different lifecycles. ZeroTrace separates them with dedicated badges and protect boundaries.
              </p>
            </div>

            {/* Card 2 */}
            <div className="p-6 rounded-2xl bg-[#111726]/80 border border-white/5 hover:border-emerald-500/30 transition-all hover:-translate-y-1 group">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-5 group-hover:scale-110 transition-transform">
                <Zap className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-white">Surgical Residual Heuristics</h3>
              <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                Scans AppData (Local, Roaming, LocalLow), ProgramData, CommonFiles, and Registry with smart confidence scoring and safety boundaries (Safe, Review, Protected).
              </p>
            </div>

            {/* Card 3 */}
            <div className="p-6 rounded-2xl bg-[#111726]/80 border border-white/5 hover:border-cyan-500/30 transition-all hover:-translate-y-1 group">
              <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 mb-5 group-hover:scale-110 transition-transform">
                <Chrome className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-white">Multi-Browser Extension Purger</h3>
              <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                Full support for Chrome, Edge, Brave, and Firefox. Computes on-disk extension size, reads manifest localization, and cleans files cleanly across multiple profiles.
              </p>
            </div>

            {/* Card 4 */}
            <div className="p-6 rounded-2xl bg-[#111726]/80 border border-white/5 hover:border-emerald-500/30 transition-all hover:-translate-y-1 group">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-5 group-hover:scale-110 transition-transform">
                <Activity className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-white">Kernel-Level ETW Install Monitor</h3>
              <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                Uses Event Tracing for Windows (ETW) with zero kernel drivers. Records every file creation, registry modification, and service install for 100% reversible removal.
              </p>
            </div>

            {/* Card 5 */}
            <div className="p-6 rounded-2xl bg-[#111726]/80 border border-white/5 hover:border-cyan-500/30 transition-all hover:-translate-y-1 group">
              <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 mb-5 group-hover:scale-110 transition-transform">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-white">Restart Manager Process Unlocker</h3>
              <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                Integrates with Windows Restart Manager (`rstrtmgr.dll`) to detect locked files, release stubborn DLL handles, and schedule boot-time deletes for locked binaries.
              </p>
            </div>

            {/* Card 6 */}
            <div className="p-6 rounded-2xl bg-[#111726]/80 border border-white/5 hover:border-emerald-500/30 transition-all hover:-translate-y-1 group">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-5 group-hover:scale-110 transition-transform">
                <RotateCcw className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-white">Quarantine & 1-Click Rollback</h3>
              <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                Zero-risk guarantee: all removed items are backed up to a compressed quarantine vault before deletion. Restore any uninstalled app with a single click.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Head-to-Head Comparison Table */}
      <section id="comparison" className="py-20 md:py-28 bg-[#0B0F19]/90 border-y border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-400">Head-to-Head Comparison</h2>
            <p className="mt-2 text-3xl sm:text-4xl font-extrabold text-white">
              Why Users Choose ZeroTrace
            </p>
            <p className="mt-3 text-slate-400 text-sm sm:text-base">
              See how ZeroTrace stands out against commercial competitors and the standard Windows uninstallation applet.
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/10 shadow-2xl bg-[#111726]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#0E1320] text-xs uppercase font-mono tracking-wider border-b border-white/5">
                <tr>
                  <th className="py-4 px-6 text-slate-400">Feature</th>
                  <th className="py-4 px-6 text-cyan-400 font-bold bg-cyan-500/5 border-x border-cyan-500/20">
                    ZeroTrace (v1.0.0)
                  </th>
                  <th className="py-4 px-6 text-slate-400">IObit Uninstaller</th>
                  <th className="py-4 px-6 text-slate-400">Revo Uninstaller</th>
                  <th className="py-4 px-6 text-slate-400">Windows Default</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {comparisonData.map((row, i) => (
                  <tr key={i} className="hover:bg-slate-800/20 transition-colors">
                    <td className="py-4 px-6 font-medium text-slate-200">{row.feature}</td>
                    <td className="py-4 px-6 font-semibold text-cyan-300 bg-cyan-500/5 border-x border-cyan-500/20">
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
        </div>
      </section>

      {/* 6. Technical Architecture */}
      <section id="architecture" className="py-20 md:py-28 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-400">Under the Hood</h2>
            <p className="mt-2 text-3xl sm:text-4xl font-extrabold text-white">
              Native Performance Meets Modern Web UI
            </p>
            <p className="mt-3 text-slate-400 text-sm sm:text-base">
              A decoupled hybrid architecture engineered for zero latency, memory safety, and native Windows OS integration.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="p-6 rounded-2xl bg-[#111726]/80 border border-white/5">
              <div className="flex items-center gap-3 mb-4">
                <Cpu className="w-5 h-5 text-cyan-400" />
                <h3 className="font-bold text-white">C# .NET 8 Core Engine</h3>
              </div>
              <p className="text-sm text-slate-400 leading-relaxed">
                Direct Win32 P/Invoke integration, registry enumeration across 32-bit and 64-bit hives, UWP PackageManager querying, and memory-safe stream operations.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-[#111726]/80 border border-white/5">
              <div className="flex items-center gap-3 mb-4">
                <Terminal className="w-5 h-5 text-emerald-400" />
                <h3 className="font-bold text-white">Elevated Out-of-Process Worker</h3>
              </div>
              <p className="text-sm text-slate-400 leading-relaxed">
                Desktop shell runs in standard user privileges for safety. When privileged file or registry removal is required, an ephemeral elevated helper executes via secure Named Pipes IPC.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-[#111726]/80 border border-white/5">
              <div className="flex items-center gap-3 mb-4">
                <Shield className="w-5 h-5 text-cyan-400" />
                <h3 className="font-bold text-white">Edge WebView2 Runtime</h3>
              </div>
              <p className="text-sm text-slate-400 leading-relaxed">
                Evergreen Chromium rendering engine without the bloat of Electron. Instant 60 FPS dark-mode interface powered by React 19 and Tailwind CSS.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Download & Quick Start Card */}
      <section id="download" className="py-20 md:py-28 bg-gradient-to-b from-[#0B0F19] to-[#090D16] border-t border-white/5 relative">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl p-8 sm:p-12 bg-gradient-to-br from-[#111726] to-[#0D121F] border border-cyan-500/20 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/10 rounded-full blur-[100px] pointer-events-none" />

            <div className="text-center max-w-2xl mx-auto relative z-10">
              <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
                Download ZeroTrace v1.0.0
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-300">
                100% portable for Windows 10 & 11 (64-bit). No installation required.
              </p>

              {/* 3 Simple Steps */}
              <div className="my-8 grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
                <div className="p-4 rounded-xl bg-slate-900/60 border border-white/5">
                  <div className="text-xs font-mono font-bold text-cyan-400 mb-1">STEP 01</div>
                  <div className="text-sm font-semibold text-white">Download ZIP</div>
                  <div className="text-xs text-slate-400 mt-0.5">Grab the latest standalone package (~82 MB).</div>
                </div>
                <div className="p-4 rounded-xl bg-slate-900/60 border border-white/5">
                  <div className="text-xs font-mono font-bold text-cyan-400 mb-1">STEP 02</div>
                  <div className="text-sm font-semibold text-white">Extract Folder</div>
                  <div className="text-xs text-slate-400 mt-0.5">Unzip anywhere (Desktop, USB, or Downloads).</div>
                </div>
                <div className="p-4 rounded-xl bg-slate-900/60 border border-white/5">
                  <div className="text-xs font-mono font-bold text-cyan-400 mb-1">STEP 03</div>
                  <div className="text-sm font-semibold text-white">Launch ZeroTrace</div>
                  <div className="text-xs text-slate-400 mt-0.5">Double-click ZeroTrace.exe to start.</div>
                </div>
              </div>

              {/* Download Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <a
                  href="https://github.com/resanul/ZeroTrace/releases/latest"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-8 py-4 rounded-xl text-sm font-bold text-slate-950 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:opacity-95 shadow-lg shadow-cyan-500/25 transition-all transform hover:-translate-y-0.5 cursor-pointer"
                >
                  <Download className="w-5 h-5" />
                  <span>Download ZeroTrace (Portable ZIP)</span>
                </a>
                <a
                  href="https://github.com/resanul/ZeroTrace/releases"
                  target="_blank"
                  rel="noreferrer"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl text-sm font-semibold text-slate-300 bg-slate-800/80 hover:bg-slate-700/80 border border-white/10 transition-all"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>All GitHub Releases</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Frequently Asked Questions */}
      <section id="faq" className="py-20 md:py-28 relative">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-400">FAQ</h2>
            <p className="mt-2 text-3xl sm:text-4xl font-extrabold text-white">
              Frequently Asked Questions
            </p>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={idx}
                  className="rounded-2xl bg-[#111726]/80 border border-white/5 overflow-hidden transition-all"
                >
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full py-5 px-6 flex items-center justify-between text-left text-sm sm:text-base font-semibold text-white hover:text-cyan-300 transition-colors cursor-pointer"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`w-5 h-5 text-slate-400 transition-transform duration-200 shrink-0 ml-4 ${
                        isOpen ? 'rotate-180 text-cyan-400' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm text-slate-300 leading-relaxed border-t border-white/5 pt-3">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 9. Footer */}
      <footer className="border-t border-white/5 py-12 bg-[#060910] text-slate-400 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <img src="/images/logo.png" alt="ZeroTrace Logo" className="w-7 h-7 rounded-md" />
            <span className="font-bold text-white text-sm">ZeroTrace</span>
            <span className="text-slate-500">•</span>
            <span>MIT License</span>
          </div>

          <div className="flex items-center gap-6">
            <a href="https://github.com/resanul/ZeroTrace" target="_blank" rel="noreferrer" className="hover:text-cyan-400 transition-colors">
              GitHub Repository
            </a>
            <a href="https://github.com/resanul/ZeroTrace/releases" target="_blank" rel="noreferrer" className="hover:text-cyan-400 transition-colors">
              Release Notes
            </a>
            <a href="https://github.com/resanul/ZeroTrace/issues" target="_blank" rel="noreferrer" className="hover:text-cyan-400 transition-colors">
              Report Issue
            </a>
          </div>

          <div className="text-slate-500">
            Crafted for a cleaner, faster Windows experience.
          </div>
        </div>
      </footer>
    </div>
  );
}
