import { useState, type FormEvent } from 'react';
import { Check, CheckCircle2, Copy, ExternalLink, Search, ShieldCheck } from 'lucide-react';
import { PRODUCT_FACTS } from '../config/site.ts';

interface ReleaseHashItem {
  id: string;
  fileName: string;
  label: string;
  sha256: string;
  virusTotalUrl: string;
}

const RELEASE_HASHES: readonly ReleaseHashItem[] = [
  {
    id: 'setup-exe',
    fileName: PRODUCT_FACTS.setupInstaller,
    label: 'Windows Setup Installer (.exe)',
    sha256: PRODUCT_FACTS.setupSha256,
    virusTotalUrl: PRODUCT_FACTS.virusTotalSetupUrl,
  },
  {
    id: 'portable-zip',
    fileName: PRODUCT_FACTS.portableArchive,
    label: 'Standalone Portable ZIP',
    sha256: PRODUCT_FACTS.portableSha256,
    virusTotalUrl: PRODUCT_FACTS.virusTotalPortableUrl,
  },
  {
    id: 'app-binary-exe',
    fileName: PRODUCT_FACTS.executable,
    label: 'Installed App Binary (Settings SHA-256)',
    sha256: PRODUCT_FACTS.appBinarySha256,
    virusTotalUrl: PRODUCT_FACTS.virusTotalAppBinaryUrl,
  },
];

const SHA256_REGEX = /^[a-f0-9]{64}$/i;

export function VirusTotalVerifyCard() {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [hashInput, setHashInput] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const normalizedInput = hashInput.trim().toLowerCase().replace(/^sha256:/, '');
  const matchedRelease = RELEASE_HASHES.find((item) => item.sha256 === normalizedInput) ?? null;

  async function handleCopy(id: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2000);
    } catch {
      setCopiedId(null);
    }
  }

  function handleCustomLookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!SHA256_REGEX.test(normalizedInput)) {
      setValidationError('Please enter a valid 64-character SHA-256 hexadecimal hash.');
      return;
    }
    setValidationError(null);
    window.open(
      `https://www.virustotal.com/gui/file/${normalizedInput}`,
      '_blank',
      'noopener,noreferrer',
    );
  }

  return (
    <section
      id="virustotal-verify"
      aria-labelledby="virustotal-verify-heading"
      className="min-w-0 rounded-2xl border border-emerald-500/30 bg-[#0D1424] p-5 sm:p-7 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-emerald-300 bg-emerald-950/60 border border-emerald-500/30 rounded-full px-3 py-1">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>SHA-256 Checksum &amp; VirusTotal Verification</span>
          </div>
          <h2
            id="virustotal-verify-heading"
            className="text-xl sm:text-2xl font-bold tracking-tight text-white"
          >
            Verify Nulvix v{PRODUCT_FACTS.version} Binaries on VirusTotal
          </h2>
          <p className="text-sm text-slate-300 max-w-3xl leading-relaxed">
            Compare your downloaded packages or the installed <code>Nulvix.exe</code> binary shown
            inside Nulvix Settings against the official GitHub Release checksums below, or open
            the direct VirusTotal file report in one click.
          </p>
        </div>
      </div>

      {/* Official Release Hash Rows */}
      <div className="grid gap-4 lg:grid-cols-3 min-w-0">
        {RELEASE_HASHES.map((item) => (
          <div
            key={item.id}
            className="min-w-0 rounded-xl border border-white/10 bg-[#090D16] p-4 space-y-3 flex flex-col justify-between"
          >
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold text-white break-words">{item.fileName}</span>
                <span className="text-xs font-mono text-slate-300">{item.label}</span>
              </div>
              <div className="rounded-lg border border-white/10 bg-[#111726] px-3 py-2">
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  SHA-256
                </div>
                <code className="block font-mono text-xs text-cyan-300 break-all select-all">
                  {item.sha256}
                </code>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <a
                href={item.virusTotalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/40 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 hover:text-white transition-colors min-h-[38px]"
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Check on VirusTotal</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={() => handleCopy(item.id, item.sha256)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#111726] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-cyan-400/40 hover:text-white transition-colors min-h-[38px] cursor-pointer"
              >
                {copiedId === item.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
                    <span className="text-emerald-300">Copied SHA-256</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Copy Hash</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Interactive Custom SHA-256 Hash Lookup */}
      <form
        onSubmit={handleCustomLookup}
        className="min-w-0 rounded-xl border border-white/10 bg-[#090D16] p-4 space-y-3"
      >
        <div className="space-y-1">
          <label
            htmlFor="vt-sha256-input"
            className="block text-sm font-semibold text-white"
          >
            Check Any SHA-256 Hash on VirusTotal
          </label>
          <p className="text-xs text-slate-300">
            Run{' '}
            <code className="font-mono text-cyan-300 break-all">
              Get-FileHash .\{PRODUCT_FACTS.setupInstaller} -Algorithm SHA256
            </code>{' '}
            in PowerShell and paste the 64-character hash below to verify match &amp; inspect on
            VirusTotal.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 min-w-0">
          <input
            id="vt-sha256-input"
            type="text"
            value={hashInput}
            onChange={(e) => {
              setHashInput(e.target.value);
              if (validationError) setValidationError(null);
            }}
            placeholder="Paste 64-character SHA-256 hash (e.g. 82024d3f...)"
            autoComplete="off"
            spellCheck={false}
            className="min-w-0 flex-1 rounded-lg border border-white/15 bg-[#111726] px-3.5 py-2.5 text-xs sm:text-sm font-mono text-white placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none min-h-[42px]"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-400 px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-950 hover:bg-cyan-300 transition-colors shrink-0 min-h-[42px] cursor-pointer"
          >
            <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Check on VirusTotal</span>
          </button>
        </div>

        {matchedRelease && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/50 px-3 py-2 text-xs text-emerald-200"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
            <span>
              Exact match with official <strong>{matchedRelease.fileName}</strong> (v
              {PRODUCT_FACTS.version}).
            </span>
          </div>
        )}

        {validationError && (
          <p role="alert" className="text-xs text-rose-300">
            {validationError}
          </p>
        )}
      </form>
    </section>
  );
}
