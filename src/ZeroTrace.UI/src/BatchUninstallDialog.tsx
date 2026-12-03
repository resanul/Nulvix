import { useEffect, useRef } from 'react';
import { AlertTriangle, CheckCircle2, GripHorizontal, HardDrive, ShieldCheck, Trash2, X } from 'lucide-react';
import type { InstalledApp, UninstallQueueOptions } from './types';
import { useDraggableDialog } from './useDraggableDialog';

interface Props {
  open: boolean;
  targets: InstalledApp[];
  options: UninstallQueueOptions;
  busy: boolean;
  onChangeOptions: (opts: UninstallQueueOptions) => void;
  onClose: () => void;
  onConfirm: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

export function BatchUninstallDialog({
  open,
  targets,
  options,
  busy,
  onChangeOptions,
  onClose,
  onConfirm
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
    if (busy) return;
    const dlg = dialogRef.current;
    if (dlg) dlg.returnValue = '';
    resetPosition();
    onClose();
  };

  const totalBytes = targets.reduce((acc, t) => acc + (t.estimatedSizeBytes || 0), 0);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="batch-dialog-title"
      onClose={handleClose}
      className="p-0 transition-transform duration-75 ease-out"
      style={{
        transform:
          dragOffset.x !== 0 || dragOffset.y !== 0
            ? `translate(${dragOffset.x}px, ${dragOffset.y}px)`
            : undefined
      }}
    >
      <div className="flex flex-col max-h-[85vh] w-full">
        {/* Header */}
        <div
          onMouseDown={handleHeaderMouseDown}
          className="flex items-center justify-between px-6 py-4 border-b cursor-move select-none group"
          style={{ borderColor: 'var(--border-color)' }}
          title="Drag header to move window"
        >
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-rose-500/10 text-rose-500 border border-rose-500/20"
            >
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 id="batch-dialog-title" className="text-lg font-semibold">
                  Batch Uninstall Confirmation
                </h1>
                <span title="Move window">
                  <GripHorizontal className="w-4 h-4 text-slate-500 opacity-60 group-hover:opacity-100 transition-opacity" />
                </span>
              </div>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                {targets.length} application(s) selected • Estimated space freed: {formatBytes(totalBytes)}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleClose}
            aria-label="Close dialog"
            className="min-w-8 min-h-8 inline-flex items-center justify-center rounded-md hover:opacity-80 disabled:opacity-40"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Selected Apps List */}
        <div className="p-6 space-y-4 overflow-y-auto flex-1">
          <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
            Applications to Uninstall ({targets.length})
          </div>

          <div
            className="divide-y rounded-xl border max-h-52 overflow-y-auto"
            style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
          >
            {targets.map((app) => (
              <div key={app.id} className="flex items-center justify-between p-3 gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {app.iconBase64 ? (
                    <img src={app.iconBase64} alt="" className="w-7 h-7 rounded object-contain shrink-0" />
                  ) : (
                    <div
                      className="w-7 h-7 rounded flex items-center justify-center shrink-0 font-bold text-xs"
                      style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
                    >
                      {app.displayName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate" title={app.displayName}>
                      {app.displayName}
                    </div>
                    <div className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                      {app.publisher || 'Unknown publisher'} • {app.version || 'N/A'}
                    </div>
                  </div>
                </div>
                <div className="text-xs tabular-nums text-right shrink-0" style={{ color: 'var(--text-secondary)' }}>
                  {formatBytes(app.estimatedSizeBytes)}
                </div>
              </div>
            ))}
          </div>

          {/* Options */}
          <div
            className="p-4 rounded-xl border space-y-3"
            style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
          >
            <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              Execution Options
            </div>

            <label className="flex items-center gap-3 text-xs cursor-pointer select-none">
              <input
                type="checkbox"
                checked={options.createRestorePointBeforeBatch}
                onChange={(e) =>
                  onChangeOptions({ ...options, createRestorePointBeforeBatch: e.target.checked })
                }
                className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500"
              />
              <span className="flex items-center gap-1.5 font-medium">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                Create Windows System Restore Point before batch uninstall
              </span>
            </label>

            <label className="flex items-center gap-3 text-xs cursor-pointer select-none">
              <input
                type="checkbox"
                checked={options.autoCleanSafeLeftovers}
                onChange={(e) =>
                  onChangeOptions({ ...options, autoCleanSafeLeftovers: e.target.checked })
                }
                className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500"
              />
              <span className="flex items-center gap-1.5 font-medium">
                <HardDrive className="w-3.5 h-3.5 text-sky-500" />
                Automatically scan & clean safe residual files/registry leftovers
              </span>
            </label>

            <label className="flex items-center gap-3 text-xs cursor-pointer select-none">
              <input
                type="checkbox"
                checked={options.silentMode}
                onChange={(e) =>
                  onChangeOptions({ ...options, silentMode: e.target.checked })
                }
                className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500"
              />
              <span className="flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 text-purple-500" />
                Attempt silent/unattended native uninstall mode where supported
              </span>
            </label>

            <label className="flex items-center gap-3 text-xs cursor-pointer select-none">
              <input
                type="checkbox"
                checked={options.terminateLockingProcesses}
                onChange={(e) =>
                  onChangeOptions({ ...options, terminateLockingProcesses: e.target.checked })
                }
                className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500"
              />
              <span className="flex items-center gap-1.5 font-medium">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                Terminate non-critical locking processes via Windows Restart Manager
              </span>
            </label>
          </div>
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-between px-6 py-4 border-t"
          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
        >
          <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            All cleaned files are backed up to Quarantine Vault with 1-click restore.
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={handleClose}
              className="px-4 py-2 rounded-lg border text-xs font-medium hover:opacity-85 min-h-9 disabled:opacity-50"
              style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy || targets.length === 0}
              onClick={onConfirm}
              className="px-5 py-2 rounded-lg text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 min-h-9 flex items-center gap-2 shadow-lg shadow-rose-600/20 disabled:opacity-50"
            >
              {busy ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Uninstalling Batch...</span>
                </>
              ) : (
                <>
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Confirm Uninstall ({targets.length})</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
