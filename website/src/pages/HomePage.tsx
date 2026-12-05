import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  Globe,
  Layers,
  Lock,
  Play,
  RotateCcw,
  Shield,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { ComparisonTable } from '../components/ComparisonTable.tsx';
import { FaqAccordion } from '../components/FaqAccordion.tsx';
import { Layout } from '../components/Layout.tsx';
import { VisitorCounter } from '../components/VisitorCounter.tsx';
import { VirusTotalVerifyCard } from '../components/VirusTotalVerifyCard.tsx';
import { Walkthrough } from '../components/Walkthrough.tsx';
import {
  DOWNLOAD_URL,
  GITHUB_RELEASES_LATEST_URL,
  LINKEDIN_URL,
  PORTABLE_DOWNLOAD_URL,
  PRODUCT_FACTS,
  REPO_URL,
} from '../config/site.ts';
import {
  ARCHITECTURE_CARDS,
  CAPABILITIES_GRID,
  COMPARISON_ROWS,
  QUICKSTART_STEPS,
  SEO_GUIDE_CARDS,
  TIER1_RELEASE_HIGHLIGHTS,
  type ArchitectureCard,
  type CapabilityIconId,
} from '../data/pages.ts';
import { getRouteFaqs } from '../seo/routeContent.ts';

function CapabilityIcon({ iconId }: { iconId: CapabilityIconId }) {
  const cls = 'h-5 w-5 text-cyan-300';
  switch (iconId) {
    case 'layers':
      return <Layers className={cls} aria-hidden="true" />;
    case 'globe':
      return <Globe className={cls} aria-hidden="true" />;
    case 'shield-check':
      return <ShieldCheck className={cls} aria-hidden="true" />;
    case 'activity':
      return <Activity className={cls} aria-hidden="true" />;
    case 'rotate-ccw':
      return <RotateCcw className={cls} aria-hidden="true" />;
    case 'lock':
      return <Lock className={cls} aria-hidden="true" />;
  }
}

function ArchitectureIcon({ iconId }: { iconId: ArchitectureCard['iconId'] }) {
  switch (iconId) {
    case 'cpu':
      return <Cpu className="h-5 w-5 text-cyan-300" aria-hidden="true" />;
    case 'terminal':
      return <Terminal className="h-5 w-5 text-emerald-300" aria-hidden="true" />;
    case 'shield':
      return <Shield className="h-5 w-5 text-cyan-300" aria-hidden="true" />;
  }
}

export function HomePage() {
  const faqs = getRouteFaqs('home');

  return (
    <Layout currentPath="/">
      {/* OLED Cyber Hero Section */}
      <section
        aria-labelledby="hero-heading"
        className="relative rounded-3xl border border-white/10 bg-gradient-to-br from-[#0B111E] via-[#090D16] to-[#0E1728] p-5 sm:p-10 lg:p-12 overflow-hidden glow-cyan"
      >
        <div className="space-y-4 sm:space-y-6 max-w-5xl">
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 text-xs font-mono">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/35 text-cyan-200">
              <Sparkles className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
              <span>v{PRODUCT_FACTS.version} Production Release</span>
            </span>
            <span aria-hidden="true" className="text-slate-400">
              •
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 font-semibold">
              <span>Windows x64 Setup EXE &amp; Portable ZIP ({PRODUCT_FACTS.downloadSize})</span>
            </span>
            <span aria-hidden="true" className="text-slate-400">
              •
            </span>
            <span className="text-slate-300">{PRODUCT_FACTS.license} Open Source</span>
            <span aria-hidden="true" className="text-slate-400">
              •
            </span>
            <VisitorCounter variant="hero" />
          </div>

          <h1
            id="hero-heading"
            className="text-2xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight"
          >
            Nulvix —{' '}
            <span className="text-gradient-cyan">
              Best Windows Uninstaller
            </span>{' '}
            &amp; Clean Residual Cleaner
          </h1>

          <p className="text-sm sm:text-base text-slate-300 max-w-3xl leading-relaxed">
            Rated the <strong>best windows uninstaller</strong> and <strong>free windows uninstaller</strong>: a modern <strong>open-source uninstaller</strong> built as the premier <strong>revo uninstaller alternative</strong> and <strong>iobit uninstaller alternative</strong> for a truly <strong>clean uninstaller without bloat</strong>. Install in one click with <strong className="text-white font-semibold">{PRODUCT_FACTS.packageArchive}</strong> (or extract portable ZIP) and run <code className="font-mono text-cyan-300">{PRODUCT_FACTS.executable}</code> on Windows 10 &amp; 11 with no ads, no telemetry, embedded UI assets, Strong-Name anti-tamper protection, and Obfuscar IL hardening. Created &amp; signed by{' '}
            <a
              href={LINKEDIN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-cyan-300 font-semibold hover:text-cyan-200 underline underline-offset-4"
            >
              {PRODUCT_FACTS.author}
            </a>.
          </p>

          {/* Primary & Secondary CTAs */}
          <div className="flex flex-wrap items-center gap-3.5 pt-1">
            <a
              href={DOWNLOAD_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2.5 rounded-xl bg-cyan-400 bg-gradient-to-r from-cyan-400 to-emerald-400 px-6 py-3.5 text-sm sm:text-base font-bold text-slate-950 shadow-lg shadow-cyan-500/20 hover:opacity-95 transition-opacity"
            >
              <Download className="h-5 w-5" aria-hidden="true" />
              <span>
                Download {PRODUCT_FACTS.packageArchive} ({PRODUCT_FACTS.downloadSize})
              </span>
            </a>
            <a
              href="#walkthrough"
              className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/40 bg-[#111726] px-5 py-3.5 text-sm font-semibold text-cyan-200 hover:bg-[#172033] hover:text-white transition-colors"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>14-Step Interactive Tour</span>
            </a>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#111726] px-5 py-3.5 text-sm font-medium text-slate-200 hover:border-white/30 hover:text-white transition-colors"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              <span>Source Code on GitHub</span>
            </a>
          </div>

          {/* Ground-Truth Spec Strip */}
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 text-xs sm:text-sm text-slate-300">
            <li className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#111726]/80 px-3.5 py-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" aria-hidden="true" />
              <span>Windows 10 1903+ &amp; 11 x64</span>
            </li>
            <li className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#111726]/80 px-3.5 py-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" aria-hidden="true" />
              <span>No Ads &amp; No Telemetry</span>
            </li>
            <li className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#111726]/80 px-3.5 py-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" aria-hidden="true" />
              <span>No Node, npm, or .NET Setup</span>
            </li>
            <li className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#111726]/80 px-3.5 py-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" aria-hidden="true" />
              <span>1-Click Quarantine Rollback</span>
            </li>
          </ul>
        </div>
      </section>

      {/* Interactive 7-Step Product Walkthrough */}
      <Walkthrough />

      {/* 6-Capabilities Overview Grid */}
      <section id="capabilities" aria-labelledby="capabilities-heading" className="space-y-6">
        <div className="space-y-1.5">
          <h2
            id="capabilities-heading"
            className="text-2xl sm:text-3xl font-bold tracking-tight text-white"
          >
            6 Core Capabilities Built for Complete Leftover Cleanup
          </h2>
          <p className="text-sm sm:text-base text-slate-300 max-w-3xl">
            Every capability ships unlocked in Nulvix v{PRODUCT_FACTS.version}—no paid Pro tier, no trial timers, and no third-party kernel drivers.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES_GRID.map((cap) => (
            <article
              key={cap.id}
              className="rounded-2xl border border-white/10 bg-[#111726] p-6 space-y-3 hover:border-cyan-500/40 transition-colors flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 border border-cyan-500/30">
                    <CapabilityIcon iconId={cap.iconId} />
                  </div>
                  <span className="text-xs font-mono text-emerald-300 bg-emerald-950/60 border border-emerald-500/30 rounded-full px-2.5 py-0.5">
                    {cap.badge}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-white">
                  <span className="font-mono text-cyan-300 mr-2">{cap.number}.</span>
                  {cap.title}
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">{cap.description}</p>
              </div>
              <ul className="pt-2 border-t border-white/10 space-y-1.5 text-xs text-slate-300">
                {cap.highlights.map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full bg-cyan-300 shrink-0"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      {/* What's New in v1.1.0 Visual Showcase */}
      <section aria-labelledby="whats-new-heading" className="space-y-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-cyan-300 bg-cyan-950/60 border border-cyan-500/30 rounded-full px-3 py-1">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>New in v{PRODUCT_FACTS.version}</span>
          </div>
          <h2
            id="whats-new-heading"
            className="text-2xl sm:text-3xl font-bold tracking-tight text-white"
          >
            Power-User Hygiene, Ghost Scanner &amp; Win32 Hunter Mode
          </h2>
          <p className="text-sm sm:text-base text-slate-300 max-w-3xl">
            Every v{PRODUCT_FACTS.version} capability ships free under the MIT License — including Startup/Tasks/Context Menu control, Orphaned Leftover scanning, Hunter Mode, and live in-app update progress.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {TIER1_RELEASE_HIGHLIGHTS.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl border border-white/10 bg-[#111726] overflow-hidden flex flex-col justify-between hover:border-cyan-500/40 transition-colors"
            >
              <div className="border-b border-white/10 bg-[#090D16]">
                <picture>
                  <source srcSet={`/images/${item.imageBase}.webp`} type="image/webp" />
                  <img
                    src={`/images/${item.imageBase}.png`}
                    alt={item.alt}
                    width={1280}
                    height={820}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-auto block"
                  />
                </picture>
              </div>
              <div className="p-5 space-y-2">
                <span className="inline-block text-xs font-mono text-cyan-300 bg-cyan-950/60 border border-cyan-500/30 rounded-full px-2.5 py-0.5">
                  {item.badge}
                </span>
                <h3 className="text-lg font-bold text-white">{item.title}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{item.description}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Upcoming Cross-Platform Editions: Linux & Android (Coming Soon — No Downloads Yet) */}
      <section
        id="upcoming-platforms"
        aria-labelledby="upcoming-platforms-heading"
        className="rounded-3xl border border-amber-500/25 bg-[#0D1424] p-5 sm:p-8 space-y-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-2 text-xs font-mono text-amber-200 bg-amber-950/60 border border-amber-500/35 rounded-full px-3 py-1">
              <Sparkles className="w-3.5 h-3.5 shrink-0 text-amber-300" aria-hidden="true" />
              <span>Upcoming Roadmap • Linux &amp; Android (Coming Soon)</span>
            </div>
            <h2
              id="upcoming-platforms-heading"
              className="text-2xl sm:text-3xl font-bold tracking-tight text-white"
            >
              Coming Next: Native Nulvix for Linux &amp; Android Mobile
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Public downloads on this page are currently <strong className="text-white">Windows v{PRODUCT_FACTS.version} only</strong>. Our Linux Desktop + CLI edition and Android Mobile edition are built cleanly around each platform&apos;s native architecture — never forcing Windows workflows onto Linux or Android.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2 text-xs sm:text-sm font-bold text-amber-200">
            <span>Downloads Coming Soon</span>
          </span>
        </div>

        <div className="grid gap-6 lg:grid-cols-2 min-w-0">
          {/* Card 1: Upcoming Linux Edition */}
          <article className="rounded-2xl border border-white/10 bg-[#090D16] overflow-hidden flex flex-col justify-between min-w-0">
            <div>
              <div className="border-b border-white/10 bg-[#070B12]">
                <picture>
                  <source srcSet="/images/15-linux-edition.webp" type="image/webp" />
                  <img
                    src="/images/15-linux-edition.png"
                    alt="Upcoming Nulvix Linux Edition desktop interface managing Apt, Rpm, Flatpak, Snap, and AppImage packages"
                    width={1280}
                    height={820}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-auto block"
                  />
                </picture>
              </div>
              <div className="p-5 sm:p-6 space-y-3 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-mono text-cyan-300 bg-cyan-950/60 border border-cyan-500/30 rounded-full px-2.5 py-0.5">
                    <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Linux (.deb &amp; .rpm + CLI)</span>
                  </span>
                  <span className="text-xs font-mono text-amber-200 bg-amber-950/60 border border-amber-500/35 rounded-full px-2.5 py-0.5">
                    Coming Soon
                  </span>
                </div>
                <h3 className="text-lg font-bold text-white">
                  Nulvix for Debian, Ubuntu, Mint, Rocky &amp; RHEL
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Native <strong className="text-white">Photino.NET (WebKitGTK)</strong> GUI + <code className="font-mono text-cyan-300">nulvix-cli</code> for <strong className="text-white">APT/dpkg</strong>, <strong className="text-white">DNF/RPM</strong>, <strong className="text-white">Flatpak</strong>, <strong className="text-white">Snap</strong>, and <strong className="text-white">AppImage</strong> packages with Polkit <code className="font-mono text-cyan-300">pkexec</code> elevation, <code className="font-mono text-cyan-300">systemd</code> / autostart control, <code className="font-mono text-cyan-300">/proc</code> lock inspection, and XDG residual quarantine.
                </p>
                <div className="rounded-xl border border-white/10 bg-[#111726] p-3 min-w-0">
                  <pre className="font-mono text-xs text-cyan-200 overflow-x-auto whitespace-pre-wrap break-all leading-relaxed">
                    <code>{`nulvix-cli --distro --json\nnulvix-cli --list --source=apt --json\nnulvix-cli --scan-leftovers vlc`}</code>
                  </pre>
                </div>
              </div>
            </div>
          </article>

          {/* Card 2: Upcoming Android Mobile Edition */}
          <article className="rounded-2xl border border-white/10 bg-[#090D16] overflow-hidden flex flex-col justify-between min-w-0">
            <div>
              <div className="border-b border-white/10 bg-[#070B12]">
                <picture>
                  <source srcSet="/images/16-android-edition.webp" type="image/webp" />
                  <img
                    src="/images/16-android-edition.png"
                    alt="Upcoming Nulvix Mobile for Android UI showing Apps storage breakdown with Unused 30d+ filter, Rootless Shizuku OEM Debloater, and SHA-256 Verified APK Vault"
                    width={1280}
                    height={820}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-auto block"
                  />
                </picture>
              </div>
              <div className="p-5 sm:p-6 space-y-3 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-mono text-emerald-300 bg-emerald-950/60 border border-emerald-500/30 rounded-full px-2.5 py-0.5">
                    <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Android Mobile (APK)</span>
                  </span>
                  <span className="text-xs font-mono text-amber-200 bg-amber-950/60 border border-amber-500/35 rounded-full px-2.5 py-0.5">
                    Upcoming Preview
                  </span>
                </div>
                <h3 className="text-lg font-bold text-white">
                  Nulvix Mobile for Android — Rootless Debloat &amp; APK Vault
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Material 3 Dark Cyber OLED app engineered for Android storage and privacy: <code className="font-mono text-emerald-300">StorageStatsManager</code> APK + Data + Cache breakdown, <strong className="text-white">Unused 30d+</strong> &amp; App Inspector auditing, <strong className="text-white">rootless ADB / Shizuku</strong> OEM debloating with batch <code className="font-mono text-emerald-300">.sh</code> export &amp; restore history, scoped-storage-aware duplicate APK / residual cleanup, and searchable <strong className="text-white">APK Vault</strong> rollback.
                </p>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs text-slate-300">
                  <li className="rounded-lg border border-white/10 bg-[#111726] px-3 py-2">
                    Unused 30d+ &amp; App Inspector
                  </li>
                  <li className="rounded-lg border border-white/10 bg-[#111726] px-3 py-2">
                    Shizuku Debloat &amp; .sh Export
                  </li>
                  <li className="rounded-lg border border-white/10 bg-[#111726] px-3 py-2">
                    Duplicate APK &amp; Residual Purge
                  </li>
                  <li className="rounded-lg border border-white/10 bg-[#111726] px-3 py-2">
                    APK Vault, Share &amp; VirusTotal
                  </li>
                </ul>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* Head-to-Head Comparison Matrix Preview */}
      <div className="space-y-4">
        <ComparisonTable rows={COMPARISON_ROWS} />
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <a
            href="/revo-uninstaller-alternative"
            className="inline-flex items-center gap-1.5 font-semibold text-cyan-300 hover:text-cyan-200 underline underline-offset-4"
          >
            <span>Full Revo Uninstaller Alternative Comparison</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
          <a
            href="/iobit-uninstaller-alternative"
            className="inline-flex items-center gap-1.5 font-semibold text-emerald-300 hover:text-emerald-200 underline underline-offset-4"
          >
            <span>Full IObit Uninstaller Alternative Comparison</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Technical Architecture */}
      <section aria-labelledby="architecture-heading" className="space-y-5">
        <div className="space-y-1.5">
          <h2
            id="architecture-heading"
            className="text-2xl sm:text-3xl font-bold tracking-tight text-white"
          >
            Under the Hood: Portable Architecture &amp; Least-Privilege Safety
          </h2>
          <p className="text-sm sm:text-base text-slate-300 max-w-3xl">
            {PRODUCT_FACTS.runtimeRequirement}. {PRODUCT_FACTS.architectureSummary}.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {ARCHITECTURE_CARDS.map((card) => (
            <article
              key={card.id}
              className="rounded-2xl border border-white/10 bg-[#111726] p-6 space-y-2.5"
            >
              <div className="flex items-center gap-2.5">
                <ArchitectureIcon iconId={card.iconId} />
                <h3 className="font-bold text-white text-base">{card.title}</h3>
              </div>
              <p className="text-xs font-mono text-cyan-300">{card.subtitle}</p>
              <p className="text-sm text-slate-300 leading-relaxed">{card.description}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Guides & Alternatives Hub (Contextual Internal Links to all 4 SEO Sub-Pages) */}
      <section aria-labelledby="guides-hub-heading" className="space-y-5">
        <div className="space-y-1.5">
          <h2
            id="guides-hub-heading"
            className="text-2xl sm:text-3xl font-bold tracking-tight text-white"
          >
            Windows Uninstaller Guides &amp; Tool Comparisons
          </h2>
          <p className="text-sm sm:text-base text-slate-300">
            Explore dedicated side-by-side benchmarks and step-by-step cleanup guides for Windows 10 &amp; 11.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {SEO_GUIDE_CARDS.slice(0, 4).map((guide) => (
            <article
              key={guide.path}
              className="rounded-2xl border border-white/10 bg-[#111726] p-5 flex flex-col justify-between gap-4 hover:border-cyan-500/40 transition-colors"
            >
              <div className="space-y-2">
                <span className="inline-block text-xs font-mono text-cyan-300 bg-cyan-950/60 border border-cyan-500/30 rounded-full px-2.5 py-0.5">
                  {guide.badge}
                </span>
                <h3 className="text-lg font-bold text-white">{guide.title}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{guide.description}</p>
              </div>
              <div>
                <a
                  href={guide.path}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-cyan-300 hover:text-cyan-200 underline underline-offset-4"
                >
                  <span>{guide.ctaLabel}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
            </article>
          ))}
        </div>

        <div className="min-w-0 rounded-2xl border border-white/10 bg-[#111726] p-5 space-y-3">
          <h3 className="text-base font-bold text-white">
            More Comparisons, Security Architecture &amp; Removal Guides
          </h3>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 min-w-0">
            {SEO_GUIDE_CARDS.slice(4).map((guide) => (
              <a
                key={guide.path}
                href={guide.path}
                className="min-w-0 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0B111E] px-3.5 py-2.5 text-sm text-slate-200 hover:border-cyan-400/50 hover:text-cyan-300 transition-colors"
              >
                <span className="min-w-0 break-words">{guide.title}</span>
                <ArrowRight className="h-4 w-4 shrink-0 text-cyan-300" aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* 3-Step Quickstart Download Banner */}
      <section
        aria-labelledby="download-card-heading"
        className="rounded-3xl border border-cyan-500/35 bg-gradient-to-br from-[#111726] to-[#0A101D] p-6 sm:p-10 space-y-6 glow-emerald"
      >
        <div className="space-y-2 text-center max-w-2xl mx-auto">
          <h2 id="download-card-heading" className="text-2xl sm:text-3xl font-bold text-white">
            Get Nulvix v{PRODUCT_FACTS.version} — Setup EXE &amp; Portable Windows x64 ZIP
          </h2>
          <p className="text-sm sm:text-base text-slate-300">
            Self-contained for {PRODUCT_FACTS.os}. Run{' '}
            <code className="font-mono text-cyan-300">{PRODUCT_FACTS.packageArchive}</code>{' '}
            ({PRODUCT_FACTS.downloadSize}) or portable ZIP to launch{' '}
            <code className="font-mono text-cyan-300">{PRODUCT_FACTS.executable}</code>—no Node.js, no npm, and no .NET installation required.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
          {QUICKSTART_STEPS.map((item) => (
            <div
              key={item.step}
              className="p-4 rounded-xl bg-[#090D16] border border-white/10 space-y-1"
            >
              <div className="text-xs font-mono font-bold text-cyan-300">{item.step}</div>
              <div className="text-sm font-semibold text-white">{item.title}</div>
              <p className="text-xs sm:text-sm text-slate-300">{item.description}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 pt-1">
          <a
            href={DOWNLOAD_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl text-sm sm:text-base font-bold text-slate-950 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:opacity-95 shadow-lg shadow-cyan-500/20 transition-opacity"
          >
            <Download className="w-5 h-5" aria-hidden="true" />
            <span>
              Download {PRODUCT_FACTS.packageArchive} ({PRODUCT_FACTS.downloadSize})
            </span>
          </a>
          <a
            href={PORTABLE_DOWNLOAD_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl text-sm font-semibold text-cyan-200 bg-[#111726] hover:bg-[#172033] border border-cyan-500/35 transition-colors"
          >
            <Download className="w-4 h-4 text-cyan-300" aria-hidden="true" />
            <span>Portable ZIP</span>
          </a>
          <a
            href={GITHUB_RELEASES_LATEST_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl text-sm font-medium text-slate-200 bg-[#111726] hover:bg-[#172033] border border-white/15 transition-colors"
          >
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
            <span>GitHub Mirror</span>
          </a>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl text-sm font-medium text-slate-200 bg-[#111726] hover:bg-[#172033] border border-white/15 transition-colors"
          >
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
            <span>Source Code on GitHub</span>
          </a>
          <a
            href="#virustotal-verify"
            className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl text-sm font-semibold text-emerald-200 bg-emerald-950/50 hover:bg-emerald-950/80 border border-emerald-500/35 transition-colors"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-300" aria-hidden="true" />
            <span>Verify SHA-256 on VirusTotal</span>
          </a>
        </div>
      </section>

      {/* SHA-256 & VirusTotal Binary Verification */}
      <VirusTotalVerifyCard />

      {/* Accessible FAQ Accordion */}
      <FaqAccordion faqs={faqs} />
    </Layout>
  );
}
