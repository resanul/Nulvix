import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, GripHorizontal, Lock, ShieldCheck, X } from 'lucide-react';
import type { InstalledApp, LeftoverItem, RiskTier } from './types';
import { useDraggableDialog } from './useDraggableDialog';

interface Props {
  open: boolean;
  app: InstalledApp | null;
  leftovers: LeftoverItem[];
  scanning: boolean;
  cleaning: boolean;
  createRestorePoint: boolean;
  onToggleRestorePoint: (v: boolean) => void;
  onClose: () => void;
  onConfirmUninstallAndClean: (selectedItems: LeftoverItem[], runNativeFirst: boolean) => void;
}

export function UninstallDialog({
  open,
  app,
  leftovers,
  scanning,
  cleaning,
  createRestorePoint,
  onToggleRestorePoint,
  onClose,
  onConfirmUninstallAndClean
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeTier, setActiveTier] = useState<RiskTier | 'All'>('All');
  const [runNativeFirst, setRunNativeFirst] = useState(true);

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

  useEffect(() => {
    const nonProtected = leftovers.filter((i) => i.risk !== 'Protected');
    const safeItems = leftovers.filter((i) => i.risk === 'Safe');
    // Default: if safe items exist, select them; otherwise select all non-protected items
    const defaults = new Set<string>((safeItems.length > 0 ? safeItems : nonProtected).map((i) => i.id));
    setSelectedIds(defaults);
    setActiveTier('All');
    setRunNativeFirst(true);
  }, [leftovers, app]);

  const handleClose = () => {
    const dlg = dialogRef.current;
    if (dlg) dlg.returnValue = '';
    resetPosition();
    onClose();
  };

  const toggleItem = (item: LeftoverItem) => {
    if (item.risk === 'Protected') return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(item.id)) next.delete(item.id);
      else next.add(item.id);
      return next;
    });
  };

  const handleTierClick = (tier: RiskTier | 'All') => {
    setActiveTier(tier);
    if (tier === 'All') {
      // Select all non-protected leftovers
      const selectable = leftovers.filter((i) => i.risk !== 'Protected');
      setSelectedIds(new Set(selectable.map((i) => i.id)));
    } else if (tier === 'Safe') {
      const selectable = leftovers.filter((i) => i.risk === 'Safe');
      setSelectedIds(new Set(selectable.map((i) => i.id)));
    } else if (tier === 'Review') {
      const selectable = leftovers.filter((i) => i.risk === 'Review');
      setSelectedIds(new Set(selectable.map((i) => i.id)));
    }
  };

  const selectableItems = leftovers.filter((i) => i.risk !== 'Protected');
  const allSelectableChecked = selectableItems.length > 0 && selectableItems.every((i) => selectedIds.has(i.id));

  const toggleSelectAll = () => {
    if (allSelectableChecked) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(selectableItems.map((i) => i.id)));
    }
  };

  const safeCount = leftovers.filter((i) => i.risk === 'Safe').length;
  const reviewCount = leftovers.filter((i) => i.risk === 'Review').length;
  const protectedCount = leftovers.filter((i) => i.risk === 'Protected').length;

  const visible = activeTier === 'All' ? leftovers : leftovers.filter((i) => i.risk === activeTier);
  const selectedItems = leftovers.filter((i) => i.risk !== 'Protected' && selectedIds.has(i.id));

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="uninstall-dialog-title"
      onClose={handleClose}
      className="p-0 transition-transform duration-75 ease-out"
      style={{
        transform: (dragOffset.x !== 0 || dragOffset.y !== 0) ? `translate(${dragOffset.x}px, ${dragOffset.y}px)` : undefined
      }}
    >
      <div className="flex flex-col max-h-[85vh]">
        {/* Draggable Header */}
        <div
          onMouseDown={handleHeaderMouseDown}
          className="flex items-center justify-between px-6 py-4 border-b cursor-move select-none group"
          style={{ borderColor: 'var(--border-color)' }}
          title="Drag header to move window"
        >
          <div className="flex items-center gap-3">
            {app?.iconBase64 ? (
              <img src={app.iconBase64} alt="" className="w-9 h-9 rounded object-contain shrink-0" />
            ) : (
              <div
                className="w-9 h-9 rounded flex items-center justify-center shrink-0 font-bold text-sm"
                style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
              >
                {app?.displayName ? app.displayName.charAt(0).toUpperCase() : '?'}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <h1 id="uninstall-dialog-title" className="text-lg font-semibold">
                  {app ? `Uninstall ${app.displayName}` : 'Uninstall Application'}
                </h1>
                <span title="Move window">
                  <GripHorizontal className="w-4 h-4 text-slate-500 opacity-60 group-hover:opacity-100 transition-opacity" />
                </span>
              </div>
              {app && (
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  {app.publisher || 'Unknown publisher'} • {app.version || 'N/A'} • Framework: {app.framework}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close uninstall dialog"
            className="min-w-8 min-h-8 inline-flex items-center justify-center rounded-md hover:opacity-80"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-6 py-4 overflow-y-auto space-y-4">
          <div className="flex flex-wrap gap-3 items-center justify-between text-sm">
            <div className="flex flex-wrap items-center gap-2">
              {(['All', 'Safe', 'Review', 'Protected'] as const).map((tier) => {
                const count =
                  tier === 'All'
                    ? leftovers.length
                    : tier === 'Safe'
                      ? safeCount
                      : tier === 'Review'
                        ? reviewCount
                        : protectedCount;
                const active = activeTier === tier;
                return (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => handleTierClick(tier)}
                    aria-pressed={active}
                    className="px-3 py-1.5 rounded-md text-xs font-medium border transition-colors min-h-8"
                    style={{
                      borderColor: active ? 'var(--accent)' : 'var(--border-color)',
                      backgroundColor: active ? 'var(--accent)' : 'var(--bg-subtle)',
                      color: active ? 'var(--accent-text)' : 'var(--text-primary)'
                    }}
                    title={tier === 'All' ? 'Click to show and select all residual items' : undefined}
                  >
                    {tier} ({count})
                  </button>
                );
              })}

              {selectableItems.length > 0 && (
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  className="px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors min-h-8 flex items-center gap-1.5 hover:bg-slate-800/40"
                  style={{
                    borderColor: 'var(--border-color)',
                    color: allSelectableChecked ? 'var(--accent)' : 'var(--text-secondary)'
                  }}
                  title={allSelectableChecked ? 'Deselect all' : 'Select all'}
                >
                  <input
                    type="checkbox"
                    checked={allSelectableChecked}
                    readOnly
                    className="pointer-events-none w-3.5 h-3.5 rounded"
                  />
                  <span>Select All ({selectedItems.length}/{selectableItems.length})</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-4 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={runNativeFirst}
                  onChange={(e) => setRunNativeFirst(e.target.checked)}
                />
                <span>Run native uninstaller first</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={createRestorePoint}
                  onChange={(e) => onToggleRestorePoint(e.target.checked)}
                />
                <span>System Restore Point</span>
              </label>
            </div>
          </div>

          {scanning ? (
            <div className="py-10 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
              Scanning files, registry keys, services, shortcuts, and scheduled tasks...
            </div>
          ) : visible.length === 0 ? (
            <div className="py-8 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
              No leftovers detected in this tier.
            </div>
          ) : (
            <ul className="space-y-2">
              {visible.map((item) => {
                const isProtected = item.risk === 'Protected';
                const checked = !isProtected && selectedIds.has(item.id);
                return (
                  <li
                    key={item.id}
                    className="flex items-start gap-3 p-3 rounded-lg border text-sm"
                    style={{
                      borderColor: 'var(--border-color)',
                      backgroundColor: 'var(--bg-subtle)',
                      opacity: isProtected ? 0.72 : 1
                    }}
                  >
                    <input
                      id={`leftover-${item.id}`}
                      type="checkbox"
                      checked={checked}
                      disabled={isProtected || cleaning}
                      onChange={() => toggleItem(item)}
                      className="mt-1"
                    />
                    <label htmlFor={`leftover-${item.id}`} className="flex-1 min-w-0 cursor-pointer">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs px-1.5 py-0.5 rounded border" style={{ borderColor: 'var(--border-color)' }}>
                          {item.kind}
                        </span>
                        {item.risk === 'Safe' && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-500">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Safe ({item.confidenceScore}%)
                          </span>
                        )}
                        {item.risk === 'Review' && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-500">
                            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                            Review ({item.confidenceScore}%)
                          </span>
                        )}
                        {item.risk === 'Protected' && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-500">
                            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                            Protected (Locked)
                          </span>
                        )}
                        {item.fromInstallMonitor && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium" style={{ color: 'var(--accent)' }}>
                            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            Monitor Manifest
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-xs break-all mt-1">{item.targetPath}</div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {item.reason}
                      </div>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div
          className="flex items-center justify-between gap-3 px-6 py-4 border-t"
          style={{ borderColor: 'var(--border-color)' }}
        >
          <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            All removed files & registry keys are quarantined with one-click Undo.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              autoFocus
              onClick={handleClose}
              disabled={cleaning}
              className="px-4 py-2 rounded-md text-sm font-medium border min-h-9"
              style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={cleaning || scanning}
              onClick={() => onConfirmUninstallAndClean(selectedItems, runNativeFirst)}
              className="px-4 py-2 rounded-md text-sm font-medium min-h-9 bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {cleaning
                ? 'Cleaning...'
                : runNativeFirst
                  ? `Uninstall & Clean (${selectedItems.length})`
                  : `Clean Selected (${selectedItems.length})`}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
