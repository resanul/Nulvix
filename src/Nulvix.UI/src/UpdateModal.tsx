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
import type { UpdateDownloadProgress, UpdateInfo } from './types';
import { useDraggableDialog } from './useDraggableDialog';

interface Props {
  open: boolean;
  updateInfo: UpdateInfo | null;
  checking: boolean;
  installing: boolean;
  installProgress: UpdateDownloadProgress | null;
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

function getStageLabel(progress: UpdateDownloadProgress | null): string {
  switch (progress?.stage) {
    case 'connecting':
      return 'Connecting to GitHub Releases...';
    case 'verifying':
      return 'Verifying Setup signature & PE header...';
    case 'launching':
      return 'Launching upgrade wizard...';
    default:
      return 'Downloading Setup installer...';
  }
}

export function UpdateModal({
  open,
  updateInfo,
  checking,
  installing,
  installProgress,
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
  const progressPct = Math.max(0, Math.min(100, installProgress?.percent ?? 0));
  const showProgressBar = installing || installProgress !== null;
  const buttonLabel = (() => {
    if (!installing) return `Update Now (v${updateInfo?.latestVersion})`;
    if (installProgress?.stage === 'verifying') return 'Verifying...';
    if (installProgress?.stage === 'launching') return 'Launching...';
    if (installProgress?.stage === 'downloading') return `Downloading (${Math.round(progressPct)}%)...`;
    return 'Connecting...';
  })();

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="update-dialog-title"
      onClose={handleClose}
      className="p-0 max-w-lg w-full rounded-xl overflow-hidden transition-transform duration-75 ease-out"
      style={{
        transform:
          dragOffset.x !== 0 || dragOffset.y !== 0
            ? `translate(${dragOffset.x}px, ${dragOffset.y}px)`
            : undefined
      }}
    >
      <div
        className="w-full rounded-xl flex flex-col"
        style={{
          backgroundColor: 'var(--bg-surface)',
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
                hasUpdate ? 'badge-info' : 'badge-success'
              }`}
            >
              {hasUpdate ? <Sparkles className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            </div>
            <div>
              <h2 id="update-dialog-title" className="text-sm font-semibold">
                {hasUpdate ? 'New Nulvix Update Available' : 'Software Update Status'}
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {hasUpdate
                  ? `Nulvix v${updateInfo?.latestVersion} is ready to install`
                  : checking
                  ? 'Checking GitHub Releases...'
                  : updateInfo?.error
                  ? 'Could not reach update server'
                  : `You are running the latest version (v${updateInfo?.currentVersion ?? '1.0.6'})`}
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
              className="surface-hover p-1.5 rounded-lg disabled:opacity-40"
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
                v{updateInfo?.currentVersion ?? '1.0.6'}
              </div>
            </div>
            <div>
              <div style={{ color: 'var(--text-secondary)' }}>Latest Release</div>
              <div
                className="text-sm font-mono font-semibold mt-0.5"
                style={{ color: hasUpdate ? 'var(--info-text)' : 'var(--success-text)' }}
              >
                {updateInfo ? `v${updateInfo.latestVersion}` : '—'}
              </div>
            </div>
          </div>

          {updateInfo?.error && (
            <div className="badge-danger p-3 rounded-lg border text-xs">
              {updateInfo.error}
            </div>
          )}

          {installError && (
            <div className="badge-danger p-3 rounded-lg border text-xs">
              {installError}
            </div>
          )}

          {hasUpdate && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-secondary)' }}>
                <span>Package: {updateInfo?.installerFileName ?? `Nulvix-Setup-v${updateInfo?.latestVersion}.exe`}</span>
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
              {showProgressBar ? (
                <div
                  className="p-3.5 rounded-lg border space-y-2"
                  style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                      {getStageLabel(installProgress)}
                    </span>
                    <span
                      className="font-mono font-bold tabular-nums"
                      style={{ color: progressPct >= 100 ? 'var(--success-text)' : 'var(--info-text)' }}
                    >
                      {Math.round(progressPct)}%
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(progressPct)}
                    className="h-2.5 w-full rounded-full overflow-hidden border"
                    style={{ backgroundColor: 'var(--bg-code)', borderColor: 'var(--border-color)' }}
                  >
                    <div
                      className={`h-full rounded-full transition-[width] duration-150 ease-out ${
                        installProgress?.stage === 'connecting' ? 'animate-pulse w-1/4' : ''
                      }`}
                      style={
                        installProgress?.stage === 'connecting'
                          ? { backgroundColor: 'var(--accent)' }
                          : {
                              width: `${progressPct}%`,
                              backgroundColor: progressPct >= 100 ? 'var(--success-text)' : 'var(--accent)'
                            }
                      }
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                    <span>
                      {installProgress?.totalBytes
                        ? `${formatSize(installProgress.bytesReceived)} / ${formatSize(installProgress.totalBytes)}`
                        : installProgress?.bytesReceived
                        ? `${formatSize(installProgress.bytesReceived)} downloaded`
                        : 'Preparing secure download...'}
                    </span>
                    <span>GitHub Releases</span>
                  </div>
                </div>
              ) : (
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Clicking <strong>Update Now</strong> will download the verified Setup installer from official GitHub Releases and launch the upgrade wizard automatically.
                </p>
              )}
            </div>
          )}

          {!hasUpdate && !updateInfo?.error && !checking && (
            <div className="badge-success flex items-center gap-2.5 text-xs p-3 rounded-lg border font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Nulvix Uninstaller is completely up to date with all latest security &amp; feature updates.</span>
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
                className="text-xs font-medium hover:underline inline-flex items-center gap-1"
                style={{ color: 'var(--info-text)' }}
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
                  className="px-4 py-1.5 rounded-lg text-xs font-semibold min-h-8 hover:opacity-90 disabled:opacity-50 inline-flex items-center gap-1.5"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
                >
                  <ArrowDownToLine className={`w-3.5 h-3.5 ${installing ? 'animate-bounce' : ''}`} />
                  {buttonLabel}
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
                  className="px-4 py-1.5 rounded-lg text-xs font-medium min-h-8 hover:opacity-90"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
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
