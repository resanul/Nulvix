import { useEffect, useRef, useState } from 'react';
import { AlertCircle, ChevronDown, ChevronRight, FileText, Folder, GripHorizontal, Trash2, X } from 'lucide-react';
import type { InstalledApp, LeftoverItem } from './types';
import { useDraggableDialog } from './useDraggableDialog';

interface Props {
  open: boolean;
  app: InstalledApp | null;
  items: LeftoverItem[];
  totalBytes: number;
  cleaning: boolean;
  onConfirmClean: () => void;
  onCancelKeep: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

export function ResidualPromptModal({
  open,
  app,
  items,
  totalBytes,
  cleaning,
  onConfirmClean,
  onCancelKeep
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [showDetails, setShowDetails] = useState(false);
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

  if (!app) return null;

  const fileCount = items.filter((i) => i.kind === 'File' || i.kind === 'Directory').length;
  const regCount = items.filter((i) => i.kind === 'RegistryKey' || i.kind === 'RegistryValue').length;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="residual-prompt-title"
      onClose={onCancelKeep}
      className="p-0 backdrop:bg-black/60 max-w-lg w-full rounded-2xl border shadow-2xl overflow-hidden transition-transform duration-75 ease-out"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-color)',
        color: 'var(--text-primary)',
        transform: (dragOffset.x !== 0 || dragOffset.y !== 0) ? `translate(${dragOffset.x}px, ${dragOffset.y}px)` : undefined
      }}
    >
      <div className="flex flex-col max-h-[85vh]">
        {/* Header */}
        <div
          onMouseDown={handleHeaderMouseDown}
          className="flex items-center justify-between px-6 py-4 border-b cursor-move select-none group"
          style={{ borderColor: 'var(--border-color)' }}
          title="Drag header to move window"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-amber-500/10 flex items-center justify-center shrink-0">
              <AlertCircle className="w-5 h-5 text-amber-500" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="residual-prompt-title" className="text-base font-semibold">
                  Residual Data Detected
                </h2>
                <span title="Move window">
                  <GripHorizontal className="w-4 h-4 text-slate-500 opacity-60 group-hover:opacity-100 transition-opacity" />
                </span>
              </div>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Official uninstaller has finished
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancelKeep}
            aria-label="Close dialog"
            className="min-w-8 min-h-8 inline-flex items-center justify-center rounded-md hover:opacity-80"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4 overflow-y-auto">
          {/* App Card */}
          <div
            className="p-3.5 rounded-xl border flex items-center gap-3"
            style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
          >
            {app.iconBase64 ? (
              <img src={app.iconBase64} alt="" className="w-9 h-9 rounded object-contain shrink-0" />
            ) : (
              <div
                className="w-9 h-9 rounded flex items-center justify-center shrink-0 font-bold text-sm"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
              >
                {app.displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-sm truncate">{app.displayName}</div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {app.publisher || 'Unknown publisher'} • {app.version || 'N/A'}
              </div>
            </div>
            <div className="badge-warning px-2.5 py-1 rounded-full border font-semibold text-xs shrink-0">
              {totalBytes > 0 ? formatBytes(totalBytes) : `${items.length} items`} left behind
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-sm font-medium">
              The official uninstaller uninstalled the program, but left behind residual data on your PC:
            </p>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Found {fileCount} leftover file(s)/folder(s) and {regCount} registry entry/entries. Do you want Nulvix to clean this remaining data too?
            </p>
          </div>

          {/* Details toggle */}
          <div>
            <button
              type="button"
              onClick={() => setShowDetails(!showDetails)}
              className="w-full flex items-center justify-between py-2 text-xs font-semibold border-b hover:opacity-80"
              style={{ borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}
            >
              <span>View remaining items ({items.length})</span>
              {showDetails ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>

            {showDetails && (
              <ul className="space-y-1.5 max-h-40 overflow-y-auto text-[11px] mt-2 pr-1">
                {items.map((item, idx) => (
                  <li
                    key={`${item.id}-${idx}`}
                    className="p-2 rounded border flex items-start gap-2 break-all"
                    style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
                  >
                    {item.kind === 'RegistryKey' || item.kind === 'RegistryValue' ? (
                      <FileText className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--info-text)' }} />
                    ) : (
                      <Folder className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--warning-text)' }} />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="font-mono">{item.targetPath}</div>
                      {item.sizeBytes > 0 && (
                        <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                          {formatBytes(item.sizeBytes)}
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-end gap-2.5 px-6 py-4 border-t"
          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
        >
          <button
            type="button"
            disabled={cleaning}
            onClick={onCancelKeep}
            className="px-4 py-2 rounded-lg border text-xs font-medium min-h-9 hover:opacity-80"
            style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
          >
            Keep Data & Finish
          </button>
          <button
            type="button"
            disabled={cleaning}
            onClick={onConfirmClean}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-semibold min-h-9 bg-emerald-600 text-white hover:bg-emerald-700 shadow"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{cleaning ? 'Cleaning Residuals...' : 'Yes, Clean Remaining Data'}</span>
          </button>
        </div>
      </div>
    </dialog>
  );
}
