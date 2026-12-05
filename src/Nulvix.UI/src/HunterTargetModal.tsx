import { useEffect, useRef } from 'react';
import {
  Crosshair,
  ExternalLink,
  Flame,
  FolderOpen,
  GripHorizontal,
  ShieldAlert,
  Skull,
  Trash2,
  X
} from 'lucide-react';
import type { HunterTargetInfo } from './types';
import { useDraggableDialog } from './useDraggableDialog';

interface Props {
  target: HunterTargetInfo | null;
  onUninstallMatched: (appId: string) => void;
  onSendToForceUnlocker: (path: string) => void;
  onTerminateProcess: (pid: number, processName: string) => void;
  onOpenLocation: (path: string) => void;
  onClose: () => void;
}

export function HunterTargetModal({
  target,
  onUninstallMatched,
  onSendToForceUnlocker,
  onTerminateProcess,
  onOpenLocation,
  onClose
}: Props) {
  const open = target !== null;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { dragOffset, handleHeaderMouseDown, resetPosition } = useDraggableDialog(open);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) dlg.showModal();
    else if (!open && dlg.open) {
      dlg.close();
      resetPosition();
    }
  }, [open, resetPosition]);

  const handleClose = () => {
    resetPosition();
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="hunter-target-title"
      onClose={handleClose}
      className="p-0 max-w-lg w-full rounded-xl overflow-hidden transition-transform duration-75 ease-out"
      style={{
        transform:
          dragOffset.x !== 0 || dragOffset.y !== 0
            ? `translate(${dragOffset.x}px, ${dragOffset.y}px)`
            : undefined
      }}
    >
      {target && (
        <div
          className="w-full rounded-xl flex flex-col"
          style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
        >
          <div
            onMouseDown={handleHeaderMouseDown}
            className="px-5 py-4 border-b flex items-center justify-between cursor-grab active:cursor-grabbing select-none"
            style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
          >
            <div className="flex items-center gap-2.5">
              <div className="badge-info w-8 h-8 rounded-lg flex items-center justify-center border">
                <Crosshair className="w-4 h-4" />
              </div>
              <div>
                <h2 id="hunter-target-title" className="text-sm font-semibold">
                  Hunter Mode Target Captured
                </h2>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {target.processId > 0
                    ? `${target.processName}.exe (PID ${target.processId})`
                    : 'Desktop Shortcut Target'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <GripHorizontal className="w-4 h-4 opacity-40 mr-1" />
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close hunter modal"
                className="surface-hover p-1.5 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-5 space-y-3.5 text-xs">
            <div
              className="p-3.5 rounded-lg border space-y-1.5"
              style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm truncate">
                  {target.matchedAppName || target.windowTitle || target.processName}
                </span>
                {target.isCriticalProcess && (
                  <span className="badge-danger px-2 py-0.5 rounded-full border text-[10px] font-semibold inline-flex items-center gap-1 shrink-0">
                    <ShieldAlert className="w-3 h-3" /> Critical OS
                  </span>
                )}
              </div>
              {target.publisher && (
                <div style={{ color: 'var(--text-secondary)' }}>Publisher: {target.publisher}</div>
              )}
              {target.executablePath && (
                <div
                  className="p-2 rounded border font-mono text-[11px] break-all select-all"
                  style={{
                    backgroundColor: 'var(--bg-code)',
                    color: 'var(--text-code)',
                    borderColor: 'var(--border-color)'
                  }}
                >
                  {target.executablePath}
                </div>
              )}
              {target.sha256 && (
                <div className="flex items-center justify-between gap-2 pt-1 text-[10px]">
                  <span className="font-mono truncate" style={{ color: 'var(--text-secondary)' }}>
                    SHA-256: {target.sha256.slice(0, 24)}...
                  </span>
                  <a
                    href={`https://www.virustotal.com/gui/file/${target.sha256}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold hover:underline inline-flex items-center gap-1 shrink-0"
                    style={{ color: 'var(--info-text)' }}
                  >
                    VirusTotal <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {target.matchedAppId && (
                <button
                  type="button"
                  onClick={() => {
                    onUninstallMatched(target.matchedAppId!);
                    handleClose();
                  }}
                  className="col-span-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Uninstall {target.matchedAppName}</span>
                </button>
              )}

              {(target.installDirectory || target.executablePath) && (
                <button
                  type="button"
                  onClick={() => {
                    onSendToForceUnlocker(target.installDirectory || target.executablePath!);
                    handleClose();
                  }}
                  className="surface-hover inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border font-medium"
                  style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
                >
                  <Flame className="w-3.5 h-3.5" style={{ color: 'var(--warning-text)' }} />
                  <span>Force &amp; Unlock</span>
                </button>
              )}

              {target.executablePath && (
                <button
                  type="button"
                  onClick={() => onOpenLocation(target.executablePath!)}
                  className="surface-hover inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border font-medium"
                  style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
                >
                  <FolderOpen className="w-3.5 h-3.5" style={{ color: 'var(--info-text)' }} />
                  <span>Open Location</span>
                </button>
              )}

              {target.processId > 0 && (
                <button
                  type="button"
                  disabled={target.isCriticalProcess}
                  onClick={() => {
                    onTerminateProcess(target.processId, target.processName);
                    handleClose();
                  }}
                  className="col-span-2 surface-hover inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border font-medium disabled:opacity-40"
                  style={{
                    borderColor: 'var(--border-color)',
                    backgroundColor: 'var(--bg-subtle)',
                    color: 'var(--danger-text)'
                  }}
                >
                  <Skull className="w-3.5 h-3.5" />
                  <span>
                    {target.isCriticalProcess
                      ? 'Cannot Terminate Critical OS Process'
                      : `Terminate Process (${target.processName}.exe)`}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
