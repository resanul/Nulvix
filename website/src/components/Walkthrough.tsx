import { useRef, useState, type KeyboardEvent } from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Chrome,
  Crosshair,
  Download,
  DownloadCloud,
  Ghost,
  Layers,
  Lock,
  Monitor,
  MousePointerClick,
  RefreshCw,
  Rocket,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react';
import { DOWNLOAD_URL, PRODUCT_FACTS } from '../config/site.ts';
import {
  WALKTHROUGH_STEPS,
  type WalkthroughHotspot,
  type WalkthroughIconId,
} from '../data/walkthrough.ts';

function StepIcon({
  iconId,
  className,
}: {
  iconId: WalkthroughIconId;
  className: string;
}) {
  switch (iconId) {
    case 'programs':
      return <Layers className={className} aria-hidden="true" />;
    case 'windows-apps':
      return <Monitor className={className} aria-hidden="true" />;
    case 'browser-extensions':
      return <Chrome className={className} aria-hidden="true" />;
    case 'residual-cleaner':
      return <Zap className={className} aria-hidden="true" />;
    case 'install-monitor':
      return <Activity className={className} aria-hidden="true" />;
    case 'quarantine-undo':
      return <RotateCcw className={className} aria-hidden="true" />;
    case 'force-unlocker':
      return <Lock className={className} aria-hidden="true" />;
    case 'startup-tasks':
      return <Rocket className={className} aria-hidden="true" />;
    case 'orphaned-traces':
      return <Ghost className={className} aria-hidden="true" />;
    case 'hunter-mode':
      return <Crosshair className={className} aria-hidden="true" />;
    case 'auto-updater':
      return <DownloadCloud className={className} aria-hidden="true" />;
    case 'settings-virustotal':
      return <ShieldCheck className={className} aria-hidden="true" />;
    case 'win11-debloat':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'system-hygiene':
      return <RefreshCw className={className} aria-hidden="true" />;
    case 'linux-edition':
      return <Terminal className={className} aria-hidden="true" />;
  }
}

function getHotspotToneClasses(
  tone: WalkthroughHotspot['tone'],
  isActive: boolean,
): string {
  if (tone === 'emerald') {
    return isActive
      ? 'bg-emerald-400 text-slate-950 border-white ring-4 ring-emerald-400/35 scale-110'
      : 'bg-emerald-500/90 text-slate-950 border-emerald-200 hover:bg-emerald-400';
  }
  if (tone === 'amber') {
    return isActive
      ? 'bg-amber-400 text-slate-950 border-white ring-4 ring-amber-400/35 scale-110'
      : 'bg-amber-500/90 text-slate-950 border-amber-200 hover:bg-amber-400';
  }
  return isActive
    ? 'bg-cyan-400 text-slate-950 border-white ring-4 ring-cyan-400/35 scale-110'
    : 'bg-cyan-500/90 text-slate-950 border-cyan-200 hover:bg-cyan-400';
}

export function Walkthrough() {
  const [activeStep, setActiveStep] = useState<number>(0);
  const [activeHotspotIndex, setActiveHotspotIndex] = useState<number>(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const totalSteps = WALKTHROUGH_STEPS.length;
  const currentStep = WALKTHROUGH_STEPS[activeStep];
  const currentHotspot =
    currentStep.hotspots[activeHotspotIndex] ?? currentStep.hotspots[0];

  const selectStep = (nextIndex: number, moveFocus = false) => {
    const wrapped = (nextIndex + totalSteps) % totalSteps;
    setActiveStep(wrapped);
    setActiveHotspotIndex(0);
    if (moveFocus) {
      tabRefs.current[wrapped]?.focus();
    }
  };

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      selectStep(index + 1, true);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      selectStep(index - 1, true);
    } else if (event.key === 'Home') {
      event.preventDefault();
      selectStep(0, true);
    } else if (event.key === 'End') {
      event.preventDefault();
      selectStep(totalSteps - 1, true);
    }
  };

  return (
    <section
      id="walkthrough"
      aria-labelledby="interactive-tour-heading"
      className="space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h2
            id="interactive-tour-heading"
            className="text-2xl sm:text-3xl font-bold tracking-tight text-white"
          >
            Interactive {totalSteps}-Step Product Walkthrough
          </h2>
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl">
            Inspect every authentic Nulvix v{PRODUCT_FACTS.version} screen and click the interactive UI hotspots to explore how each control works.
          </p>
        </div>

        {/* Step Counter & Prev/Next Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <span
            aria-live="polite"
            className="text-xs font-mono text-cyan-300 bg-[#111726] border border-cyan-500/30 rounded-lg px-3 py-2"
          >
            Step {activeStep + 1} of {totalSteps}
          </span>
          <button
            type="button"
            aria-label="Previous step"
            onClick={() => selectStep(activeStep - 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#111726] px-3 py-2 text-xs sm:text-sm font-medium text-slate-200 hover:border-cyan-400/50 hover:text-white transition-colors cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>Previous</span>
          </button>
          <button
            type="button"
            aria-label="Next step"
            onClick={() => selectStep(activeStep + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 text-xs sm:text-sm font-semibold text-cyan-200 hover:bg-cyan-500/25 hover:text-white transition-colors cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* ARIA Tablist with Roving Tabindex */}
      <div
        className="flex flex-wrap gap-2"
        role="tablist"
        aria-label="Nulvix 7-Step Product Walkthrough"
      >
        {WALKTHROUGH_STEPS.map((step, idx) => {
          const isSelected = activeStep === idx;
          return (
            <button
              key={step.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${step.id}`}
              aria-selected={isSelected}
              aria-controls={`panel-${step.id}`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => selectStep(idx)}
              onKeyDown={(event) => handleTabKeyDown(event, idx)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50 glow-cyan'
                  : 'bg-[#111726] text-slate-300 hover:text-white border border-white/10 hover:border-white/25'
              }`}
            >
              <StepIcon
                iconId={step.iconId}
                className={`w-4 h-4 ${isSelected ? 'text-cyan-300' : 'text-slate-400'}`}
              />
              <span>{step.title}</span>
            </button>
          );
        })}
      </div>

      {/* Simulated Windows 11 App Window + Interactive Hotspots */}
      <div
        role="tabpanel"
        id={`panel-${currentStep.id}`}
        aria-labelledby={`tab-${currentStep.id}`}
        tabIndex={0}
        className="rounded-2xl border border-white/15 bg-[#111726] shadow-2xl overflow-hidden glow-cyan"
      >
        {/* Window Title Bar */}
        <div className="h-11 bg-[#060910] border-b border-white/10 px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span aria-hidden="true" className="w-3 h-3 rounded-full bg-rose-500/80 inline-block shrink-0" />
            <span aria-hidden="true" className="w-3 h-3 rounded-full bg-amber-400/80 inline-block shrink-0" />
            <span aria-hidden="true" className="w-3 h-3 rounded-full bg-emerald-400/80 inline-block shrink-0" />
            <span className="ml-2 text-xs font-mono text-slate-300 truncate">
              Nulvix v{PRODUCT_FACTS.version} — {currentStep.title}
            </span>
          </div>
          <span className="text-xs font-mono px-2.5 py-0.5 rounded-full text-cyan-200 bg-cyan-950/70 border border-cyan-500/40 shrink-0">
            {currentStep.badge}
          </span>
        </div>

        {/* Screenshot Viewport with Interactive Hotspot Pins */}
        <div className="relative bg-[#090D16] overflow-hidden">
          <picture>
            <source srcSet={currentStep.webp} type="image/webp" />
            <img
              src={currentStep.image}
              alt={currentStep.alt}
              width={1280}
              height={820}
              loading="eager"
              decoding="async"
              fetchPriority={activeStep === 0 ? 'high' : 'auto'}
              className="w-full h-auto block"
            />
          </picture>

          {/* Interactive Hotspot Markers */}
          {currentStep.hotspots.map((hotspot, hIdx) => {
            const isActiveHotspot = hIdx === activeHotspotIndex;
            return (
              <button
                key={hotspot.id}
                type="button"
                aria-pressed={isActiveHotspot}
                aria-label={`Inspect ${hotspot.label}: ${hotspot.controlName}`}
                onClick={() => setActiveHotspotIndex(hIdx)}
                style={{
                  left: `${hotspot.xPercent}%`,
                  top: `${hotspot.yPercent}%`,
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full border-2 text-xs font-mono font-bold shadow-lg transition-transform cursor-pointer ${getHotspotToneClasses(
                  hotspot.tone,
                  isActiveHotspot,
                )}`}
              >
                {hIdx + 1}
              </button>
            );
          })}
        </div>

        {/* Interactive Hotspot Selector & Workflow Callout Inspector */}
        <div className="border-t border-white/10 bg-[#0D1322] p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-cyan-300 mr-1">
              <MousePointerClick className="h-3.5 w-3.5" aria-hidden="true" />
              <span>UI Hotspots:</span>
            </span>
            {currentStep.hotspots.map((hotspot, hIdx) => {
              const isActiveHotspot = hIdx === activeHotspotIndex;
              return (
                <button
                  key={hotspot.id}
                  type="button"
                  aria-pressed={isActiveHotspot}
                  onClick={() => setActiveHotspotIndex(hIdx)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    isActiveHotspot
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                      : 'bg-[#111726] text-slate-300 border border-white/10 hover:border-white/25 hover:text-white'
                  }`}
                >
                  <span className="font-mono font-bold text-cyan-300">#{hIdx + 1}</span>
                  <span>{hotspot.label}</span>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-cyan-500/25 bg-[#111726] p-4 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-white">
                Hotspot #{activeHotspotIndex + 1}: {currentHotspot.label}
              </p>
              <span className="text-xs font-mono text-emerald-300 bg-emerald-950/60 border border-emerald-500/30 rounded px-2 py-0.5">
                {currentHotspot.controlName}
              </span>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              {currentHotspot.description}
            </p>
          </div>

          {/* Step Summary & Direct Download CTA */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-2 border-t border-white/10">
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-white">{currentStep.title}</h3>
              <p className="text-sm text-slate-300 max-w-3xl">{currentStep.desc}</p>
              <p className="text-xs text-slate-400">{currentStep.workflowSummary}</p>
            </div>
            <a
              href={DOWNLOAD_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold text-slate-950 bg-cyan-400 hover:bg-cyan-300 transition-colors"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download {PRODUCT_FACTS.packageArchive}</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
