import { useEffect, useRef } from 'react';
import {
  ArrowDownToLine,
  CheckCircle2,
  ExternalLink,
  GripHorizontal,
  RefreshCw,
  Sparkles,
  X
} from 'lucide-react';
import type { UpdateInfo } from './types';
import { useDraggableDialog } from './useDraggableDialog';

interface Props {
  open: boolean;
  updateInfo: UpdateInfo | null;
  checking: boolean;
  installing: boolean;
  installError: string | null;
  onCheckAgain: () => void;
  onInstallUpdate: () => void;
  onSkipVersion: (version: string) => void;
  onClose: () => void;
}

function formatSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '~56 MB';
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

export function UpdateModal({
  open,
  updateInfo,
  checking,
  installing,
  installError,
  onCheckAgain,
  onInstallUpdate,
  onSkipVersion,
  onClose
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { dragOffset, handleHeaderMouseDown, resetPosition } = useDraggableDialog(open);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      dlg.showModal();
    } else if (!open && dlg.open) {
      dlg.close();
      resetPosition();
    }
  }, [open, resetPosition]);

  const handleClose = () => {
    if (installing) return;
    const dlg = dialogRef.current;
    if (dlg) dlg.returnValue = '';
    resetPosition();
    onClose();
  };

  const hasUpdate = Boolean(updateInfo?.updateAvailable);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="update-dialog-title"
      onClose={handleClose}
      className="p-0 transition-transform duration-75 ease-out"
      style={{
        transform:
          dragOffset.x !== 0 || dragOffset.y !== 0
            ? `translate(${dragOffset.x}px, ${dragOffset.y}px)`
            : undefined
      }}
    >
      <div
        className="w-[520px] max-w-[95vw] rounded-xl border shadow-2xl overflow-hidden flex flex-col"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-color)',
          color: 'var(--text-primary)'
        }}
      >
        <div
          onMouseDown={handleHeaderMouseDown}
          className="px-5 py-4 border-b flex items-center justify-between cursor-grab active:cursor-grabbing select-none"
          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center border ${
                hasUpdate
                  ? 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30'
                  : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
              }`}
            >
              {hasUpdate ? <Sparkles className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            </div>
            <div>
              <h2 id="update-dialog-title" className="text-sm font-semibold">
                {hasUpdate ? 'New ZeroTrace Update Available' : 'Software Update Status'}
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {hasUpdate
                  ? `ZeroTrace v${updateInfo?.latestVersion} is ready to install`
                  : checking
                  ? 'Checking GitHub Releases...'
                  : updateInfo?.error
                  ? 'Could not reach update server'
                  : `You are running the latest version (v${updateInfo?.currentVersion ?? '1.0.3'})`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <GripHorizontal className="w-4 h-4 opacity-40 mr-1" />
            <button
              type="button"
              onClick={handleClose}
              disabled={installing}
              aria-label="Close update modal"
              className="p-1.5 rounded-lg hover:bg-white/10 disabled:opacity-40"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4 text-sm">
          <div
            className="grid grid-cols-2 gap-3 p-3.5 rounded-lg border text-xs"
            style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
          >
            <div>
              <div style={{ color: 'var(--text-secondary)' }}>Installed Version</div>
              <div className="text-sm font-mono font-semibold mt-0.5">
                v{updateInfo?.currentVersion ?? '1.0.3'}
              </div>
            </div>
            <div>
              <div style={{ color: 'var(--text-secondary)' }}>Latest Release</div>
              <div
                className={`text-sm font-mono font-semibold mt-0.5 ${
                  hasUpdate ? 'text-cyan-400' : 'text-emerald-400'
                }`}
              >
                {updateInfo ? `v${updateInfo.latestVersion}` : '—'}
              </div>
            </div>
          </div>

          {updateInfo?.error && (
            <div className="p-3 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-300 text-xs">
              {updateInfo.error}
            </div>
          )}

          {installError && (
            <div className="p-3 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-300 text-xs">
              {installError}
            </div>
          )}

          {hasUpdate && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-secondary)' }}>
                <span>Package: {updateInfo?.installerFileName ?? `ZeroTrace-Setup-v${updateInfo?.latestVersion}.exe`}</span>
                <span>{formatSize(updateInfo?.installerSizeBytes ?? 0)}</span>
              </div>
              {updateInfo?.releaseNotes && (
                <div
                  className="max-h-36 overflow-y-auto p-3 rounded-lg border text-xs whitespace-pre-wrap leading-relaxed"
                  style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-canvas)' }}
                >
                  {updateInfo.releaseNotes}
                </div>
              )}
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Clicking <strong>Update Now</strong> will download the verified Setup installer from official GitHub Releases and launch the upgrade wizard automatically.
              </p>
            </div>
          )}

          {!hasUpdate && !updateInfo?.error && !checking && (
            <div className="flex items-center gap-2.5 text-xs p-3 rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>ZeroTrace Uninstaller is completely up to date with all latest security &amp; feature updates.</span>
            </div>
          )}
        </div>

        <div
          className="px-5 py-3.5 border-t flex items-center justify-between gap-2"
          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
        >
          <div className="flex items-center gap-2">
            {updateInfo?.releaseUrl && (
              <a
                href={updateInfo.releaseUrl}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-cyan-400 hover:underline inline-flex items-center gap-1"
              >
                Release Notes <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>

          <div className="flex items-center gap-2">
            {hasUpdate ? (
              <>
                <button
                  type="button"
                  disabled={installing}
                  onClick={() => {
                    if (updateInfo?.latestVersion) onSkipVersion(updateInfo.latestVersion);
                    handleClose();
                  }}
                  className="px-3 py-1.5 rounded-lg border text-xs font-medium min-h-8 disabled:opacity-40"
                  style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
                >
                  Later
                </button>
                <button
                  type="button"
                  disabled={installing || !updateInfo?.downloadUrl}
                  onClick={onInstallUpdate}
                  className="px-4 py-1.5 rounded-lg text-xs font-semibold min-h-8 bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  <ArrowDownToLine className={`w-3.5 h-3.5 ${installing ? 'animate-bounce' : ''}`} />
                  {installing ? 'Downloading & Launching...' : `Update Now (v${updateInfo?.latestVersion})`}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={checking}
                  onClick={onCheckAgain}
                  className="px-3 py-1.5 rounded-lg border text-xs font-medium min-h-8 inline-flex items-center gap-1.5 disabled:opacity-40"
                  style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
                  {checking ? 'Checking...' : 'Check Again'}
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-1.5 rounded-lg text-xs font-medium min-h-8 bg-cyan-500 text-slate-950 hover:bg-cyan-400"
                >
                  OK
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
}
