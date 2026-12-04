import { useEffect, useState, type ReactNode } from 'react';
import { Download, Menu, X } from 'lucide-react';
import {
  DOWNLOAD_URL,
  ISSUES_URL,
  LINKEDIN_URL,
  NAV_LINKS,
  PRODUCT_FACTS,
  RELEASES_URL,
  REPO_URL,
} from '../config/site.ts';
import { VisitorCounter } from './VisitorCounter.tsx';

export interface LayoutProps {
  currentPath: string;
  children: ReactNode;
}

export function Layout({ currentPath, children }: LayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [currentPath]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  return (
    <div className="relative min-h-screen flex flex-col bg-[#060910] text-slate-100">
      {/* Subtle OLED Cyber Grid Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 cyber-grid opacity-80"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[420px] bg-gradient-to-b from-cyan-500/8 via-emerald-500/4 to-transparent"
      />

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-cyan-400 focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-slate-950"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#060910]/95 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 py-3.5 flex items-center justify-between gap-4">
          <a
            href="/"
            className="flex items-center gap-3 text-white font-semibold tracking-tight shrink-0"
          >
            <picture>
              <source srcSet={PRODUCT_FACTS.logoWebpPath} type="image/webp" />
              <img
                src={PRODUCT_FACTS.logoPath}
                alt="Nulvix Uninstaller logo"
                width={36}
                height={36}
                decoding="async"
                className="rounded-lg"
              />
            </picture>
            <span className="text-base sm:text-lg">{PRODUCT_FACTS.name}</span>
            <span className="text-xs font-mono text-cyan-300 border border-cyan-500/40 bg-cyan-950/60 rounded-full px-2 py-0.5">
              v{PRODUCT_FACTS.version}
            </span>
          </a>

          {/* Desktop Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-5 text-sm"
          >
            {NAV_LINKS.map((link) => {
              const isActive = currentPath === link.path;
              return (
                <a
                  key={link.path}
                  href={link.path}
                  aria-current={isActive ? 'page' : undefined}
                  className={
                    isActive
                      ? 'text-cyan-300 font-semibold underline underline-offset-4'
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-3.5 py-2 text-sm font-bold text-slate-950 hover:bg-cyan-300 transition-colors"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download v{PRODUCT_FACTS.version}</span>
            </a>
          </nav>

          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg border border-white/15 bg-[#111726] text-slate-200 hover:text-white hover:border-cyan-400/50 transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Mobile Navigation Drawer */}
        <nav
          id="mobile-nav-drawer"
          aria-label="Mobile navigation"
          hidden={!mobileMenuOpen}
          className="lg:hidden border-t border-white/10 bg-[#090D16] px-4 py-4 space-y-2"
        >
          {NAV_LINKS.map((link) => {
            const isActive = currentPath === link.path;
            return (
              <a
                key={link.path}
                href={link.path}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => setMobileMenuOpen(false)}
                className={`block rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                    : 'text-slate-200 hover:bg-[#111726] hover:text-white'
                }`}
              >
                {link.label}
              </a>
            );
          })}
          <a
            href={DOWNLOAD_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 flex items-center justify-center gap-2 rounded-lg bg-cyan-400 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-cyan-300 transition-colors"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download {PRODUCT_FACTS.packageArchive}</span>
          </a>
        </nav>
      </header>

      <main
        id="main-content"
        className="relative z-10 flex-1 mx-auto w-full max-w-6xl px-4 py-6 sm:py-12 space-y-10 sm:space-y-14"
      >
        {children}
      </main>

      <footer className="relative z-10 border-t border-white/10 bg-[#060910] py-10">
        <div className="mx-auto max-w-6xl px-4 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-white">
                {PRODUCT_FACTS.fullName} v{PRODUCT_FACTS.version}
              </p>
              <p className="text-sm text-slate-400">
                {PRODUCT_FACTS.license} License • Created &amp; Signed by <span className="text-cyan-300 font-medium">{PRODUCT_FACTS.author}</span> • {PRODUCT_FACTS.os}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-5 text-sm">
              <VisitorCounter variant="footer" />
              <a
                href={LINKEDIN_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-300 hover:text-cyan-300 transition-colors"
              >
                LinkedIn
              </a>
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-300 hover:text-cyan-300 transition-colors"
              >
                GitHub
              </a>
              <a
                href={RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-300 hover:text-cyan-300 transition-colors"
              >
                Releases
              </a>
              <a
                href={ISSUES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-300 hover:text-cyan-300 transition-colors"
              >
                Issues
              </a>
            </div>
          </div>

          <nav
            aria-label="Footer directory"
            className="grid gap-6 sm:grid-cols-3 border-t border-white/10 pt-6 text-xs sm:text-sm"
          >
            <div className="space-y-2">
              <p className="font-semibold text-white">Product &amp; Trust</p>
              <ul className="space-y-1">
                <li>
                  <a
                    href="/"
                    className="inline-flex min-h-[28px] items-center py-0.5 text-slate-300 hover:text-cyan-300 transition-colors"
                  >
                    Nulvix Home
                  </a>
                </li>
                <li>
                  <a
                    href="/security"
                    className="inline-flex min-h-[28px] items-center py-0.5 text-slate-300 hover:text-cyan-300 transition-colors"
                  >
                    Security &amp; IntegrityGuard
                  </a>
                </li>
                <li>
                  <a
                    href="/changelog"
                    className="inline-flex min-h-[28px] items-center py-0.5 text-slate-300 hover:text-cyan-300 transition-colors"
                  >
                    Changelog (v1.0.5)
                  </a>
                </li>
                <li>
                  <a
                    href="/fix-file-in-use-uninstall-windows"
                    className="inline-flex min-h-[28px] items-center py-0.5 text-slate-300 hover:text-cyan-300 transition-colors"
                  >
                    Fix File In Use Errors
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <p className="font-semibold text-white">Uninstaller Comparisons</p>
              <ul className="space-y-1">
                <li>
                  <a
                    href="/revo-uninstaller-alternative"
                    className="inline-flex min-h-[28px] items-center py-0.5 text-slate-300 hover:text-cyan-300 transition-colors"
                  >
                    Revo Uninstaller Alternative
                  </a>
                </li>
                <li>
                  <a
                    href="/iobit-uninstaller-alternative"
                    className="inline-flex min-h-[28px] items-center py-0.5 text-slate-300 hover:text-cyan-300 transition-colors"
                  >
                    IObit Uninstaller Alternative
                  </a>
                </li>
                <li>
                  <a
                    href="/geek-uninstaller-alternative"
                    className="inline-flex min-h-[28px] items-center py-0.5 text-slate-300 hover:text-cyan-300 transition-colors"
                  >
                    Geek Uninstaller Alternative
                  </a>
                </li>
                <li>
                  <a
                    href="/bcuninstaller-alternative"
                    className="inline-flex min-h-[28px] items-center py-0.5 text-slate-300 hover:text-cyan-300 transition-colors"
                  >
                    BCUninstaller Alternative
                  </a>
                </li>
                <li>
                  <a
                    href="/hibit-uninstaller-alternative"
                    className="inline-flex min-h-[28px] items-center py-0.5 text-slate-300 hover:text-cyan-300 transition-colors"
                  >
                    HiBit Uninstaller Alternative
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <p className="font-semibold text-white">Removal Guides</p>
              <ul className="space-y-1">
                <li>
                  <a
                    href="/how-to-completely-uninstall-programs-windows"
                    className="inline-flex min-h-[28px] items-center py-0.5 text-slate-300 hover:text-cyan-300 transition-colors"
                  >
                    Completely Uninstall Programs
                  </a>
                </li>
                <li>
                  <a
                    href="/how-to-remove-browser-extensions-windows"
                    className="inline-flex min-h-[28px] items-center py-0.5 text-slate-300 hover:text-cyan-300 transition-colors"
                  >
                    Remove Browser Extensions
                  </a>
                </li>
                <li>
                  <a
                    href="/uninstall-adobe-creative-cloud-completely"
                    className="inline-flex min-h-[28px] items-center py-0.5 text-slate-300 hover:text-cyan-300 transition-colors"
                  >
                    Uninstall Adobe Creative Cloud
                  </a>
                </li>
                <li>
                  <a
                    href="/uninstall-onedrive-windows-11"
                    className="inline-flex min-h-[28px] items-center py-0.5 text-slate-300 hover:text-cyan-300 transition-colors"
                  >
                    Uninstall OneDrive (Win 11)
                  </a>
                </li>
                <li>
                  <a
                    href="/uninstall-riot-vanguard-valorant"
                    className="inline-flex min-h-[28px] items-center py-0.5 text-slate-300 hover:text-cyan-300 transition-colors"
                  >
                    Uninstall Riot Vanguard &amp; Valorant
                  </a>
                </li>
                <li>
                  <a
                    href="/uninstall-mcafee-norton-completely"
                    className="inline-flex min-h-[28px] items-center py-0.5 text-slate-300 hover:text-cyan-300 transition-colors"
                  >
                    Uninstall McAfee &amp; Norton
                  </a>
                </li>
              </ul>
            </div>
          </nav>
        </div>
      </footer>
    </div>
  );
}
