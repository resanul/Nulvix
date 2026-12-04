import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight, FileText, Folder, GripHorizontal, HardDrive, ShieldCheck, Undo2, X } from 'lucide-react';
import type { QuarantinedEntry } from './types';
import { useDraggableDialog } from './useDraggableDialog';

interface Props {
  open: boolean;
  appName: string;
  appIcon?: string | null;
  totalBytes: number;
  items: QuarantinedEntry[];
  transactionId?: string;
  onClose: () => void;
  onGoToHistory?: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

export function ResidualCleanedModal({
  open,
  appName,
  appIcon,
  totalBytes,
  items,
  transactionId,
  onClose,
  onGoToHistory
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

  const handleClose = () => {
    const dlg = dialogRef.current;
    if (dlg) dlg.returnValue = '';
    resetPosition();
    onClose();
  };

  const fileCount = items.filter((i) => i.kind === 'File' || i.kind === 'Directory').length;
  const regCount = items.filter((i) => i.kind === 'RegistryKey' || i.kind === 'RegistryValue').length;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="residual-cleaned-title"
      onClose={handleClose}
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
          className="flex items-center justify-between px-6 pt-5 pb-2 cursor-move select-none group"
          title="Drag header to move window"
        >
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-500" aria-hidden="true" />
            <span className="text-xs font-semibold tracking-wider uppercase text-emerald-500">
              Nulvix Residual Guard
            </span>
            <span title="Move window">
              <GripHorizontal className="w-4 h-4 text-slate-500 opacity-60 group-hover:opacity-100 transition-opacity" />
            </span>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close dialog"
            className="min-w-8 min-h-8 inline-flex items-center justify-center rounded-md hover:opacity-80"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Hero Section */}
        <div className="px-6 py-4 flex flex-col items-center text-center">
          <div className="w-16 h-16 rounded-full bg-emerald-500/10 flex items-center justify-center mb-4">
            <CheckCircle2 className="w-10 h-10 text-emerald-500" aria-hidden="true" />
          </div>

          <h2 id="residual-cleaned-title" className="text-xl font-bold tracking-tight">
            Residual files have been cleaned successfully
          </h2>

          <div className="badge-success mt-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-full border font-medium text-sm">
            <span>{totalBytes > 0 ? formatBytes(totalBytes) : `${items.length} residual items`}</span>
            <span>•</span>
            <span>{items.length} residual traces removed</span>
          </div>

          <div className="mt-4 flex items-center gap-2.5 px-3 py-2 rounded-lg border w-full justify-center text-xs" style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}>
            {appIcon ? (
              <img src={appIcon} alt="" className="w-5 h-5 rounded object-contain shrink-0" />
            ) : (
              <HardDrive className="w-4 h-4 shrink-0" style={{ color: 'var(--text-secondary)' }} />
            )}
            <span className="font-semibold truncate">{appName}</span>
            <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              ({fileCount} files/folders, {regCount} registry keys)
            </span>
          </div>
        </div>

        {/* Collapsible Details */}
        <div className="px-6 py-2 overflow-y-auto space-y-3">
          <button
            type="button"
            onClick={() => setShowDetails(!showDetails)}
            className="w-full flex items-center justify-between py-2 text-xs font-semibold border-b hover:opacity-80"
            style={{ borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}
          >
            <span>Check details below ({items.length} items)</span>
            {showDetails ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>

          {showDetails && (
            <ul className="space-y-1.5 max-h-48 overflow-y-auto text-[11px] pr-1">
              {items.map((item, idx) => (
                <li
                  key={`${item.originalPath}-${idx}`}
                  className="p-2 rounded border flex items-start gap-2 break-all"
                  style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
                >
                  {item.kind === 'RegistryKey' || item.kind === 'RegistryValue' ? (
                    <FileText className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--info-text)' }} />
                  ) : (
                    <Folder className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--warning-text)' }} />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="font-mono">{item.originalPath}</div>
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

          {/* Nulvix Peace of Mind Banner */}
          <div
            className="p-3 rounded-xl border flex items-start gap-2.5 text-xs"
            style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
          >
            <Undo2 className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-medium">100% Free & Safe with One-Click Undo</div>
              <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                All cleaned files and registry entries are safely backed up in Quarantine. You can restore them anytime from Rollback History.
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-end gap-2 px-6 py-4 border-t mt-2"
          style={{ borderColor: 'var(--border-color)' }}
        >
          {onGoToHistory && transactionId && (
            <button
              type="button"
              onClick={() => {
                handleClose();
                onGoToHistory();
              }}
              className="px-4 py-2 rounded-lg border text-xs font-medium min-h-9 hover:opacity-80"
              style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
            >
              View in Rollback History
            </button>
          )}
          <button
            type="button"
            onClick={handleClose}
            className="px-6 py-2 rounded-lg text-xs font-medium min-h-9 bg-emerald-600 text-white hover:bg-emerald-700 font-semibold"
          >
            Done
          </button>
        </div>
      </div>
    </dialog>
  );
}
