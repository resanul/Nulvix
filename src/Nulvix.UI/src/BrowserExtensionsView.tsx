import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  GripHorizontal,
  Puzzle,
  RefreshCw,
  Search,
  Trash2,
  X
} from 'lucide-react';
import type { BrowserExtension } from './types';
import { useDraggableDialog } from './useDraggableDialog';

type BrowserKey = 'all' | 'chrome' | 'edge' | 'brave' | 'firefox';

interface Props {
  extensions: BrowserExtension[];
  loading: boolean;
  onRefresh: () => void;
  onUninstall: (ext: BrowserExtension) => Promise<void>;
  onBatchUninstall: (exts: BrowserExtension[]) => Promise<void>;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let val = bytes;
  let i = 0;
  while (val >= 1024 && i < units.length - 1) {
    val /= 1024;
    i++;
  }
  return `${val.toFixed(i >= 2 ? 1 : 0)} ${units[i]}`;
}

export function BrowserExtensionsView({
  extensions,
  loading,
  onRefresh,
  onUninstall,
  onBatchUninstall
}: Props) {
  const [filter, setFilter] = useState<BrowserKey>('all');
  const [query, setQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [targetExt, setTargetExt] = useState<BrowserExtension | null>(null);
  const [isBatchPrompt, setIsBatchPrompt] = useState(false);
  const [actionInProgress, setActionInProgress] = useState(false);

  const { dragOffset, handleHeaderMouseDown, resetPosition } = useDraggableDialog(!!targetExt || isBatchPrompt);

  const chromeCount = useMemo(() => extensions.filter((e) => e.browserKey === 'chrome').length, [extensions]);
  const edgeCount = useMemo(() => extensions.filter((e) => e.browserKey === 'edge').length, [extensions]);
  const braveCount = useMemo(() => extensions.filter((e) => e.browserKey === 'brave').length, [extensions]);
  const firefoxCount = useMemo(() => extensions.filter((e) => e.browserKey === 'firefox').length, [extensions]);

  const filteredExtensions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return extensions.filter((e) => {
      if (filter !== 'all' && e.browserKey !== filter) return false;
      if (q) {
        const hay = `${e.name} ${e.browser} ${e.profileName} ${e.extensionId} ${e.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [extensions, filter, query]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(filteredExtensions.map((e) => e.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleConfirmSingle = async () => {
    if (!targetExt) return;
    setActionInProgress(true);
    try {
      await onUninstall(targetExt);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(targetExt.id);
        return next;
      });
      setTargetExt(null);
    } finally {
      setActionInProgress(false);
    }
  };

  const handleConfirmBatch = async () => {
    const targets = extensions.filter((e) => selectedIds.has(e.id));
    if (targets.length === 0) return;
    setActionInProgress(true);
    try {
      await onBatchUninstall(targets);
      setSelectedIds(new Set());
      setIsBatchPrompt(false);
    } finally {
      setActionInProgress(false);
    }
  };

  const getBrowserBadge = (key: string, name: string) => {
    switch (key) {
      case 'chrome':
        return (
          <span className="badge-warning text-[11px] px-2 py-0.5 rounded-full font-semibold border">
            Chrome
          </span>
        );
      case 'edge':
        return (
          <span className="badge-info text-[11px] px-2 py-0.5 rounded-full font-semibold border">
            Edge
          </span>
        );
      case 'brave':
        return (
          <span className="badge-danger text-[11px] px-2 py-0.5 rounded-full font-semibold border">
            Brave
          </span>
        );
      case 'firefox':
        return (
          <span className="badge-purple text-[11px] px-2 py-0.5 rounded-full font-semibold border">
            Firefox
          </span>
        );
      default:
        return (
          <span
            className="text-[11px] px-2 py-0.5 rounded-full font-semibold border"
            style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
          >
            {name}
          </span>
        );
    }
  };

  const allFilteredChecked =
    filteredExtensions.length > 0 && filteredExtensions.every((e) => selectedIds.has(e.id));

  return (
    <section className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <Puzzle className="w-5 h-5" style={{ color: 'var(--success-text)' }} />
            Browser Extensions
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Manage and clean extensions from Google Chrome, Microsoft Edge, Brave, and Mozilla Firefox
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium min-h-9 hover:opacity-85"
            style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Search & Browser Filter Chips */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-60">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-secondary)' }} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search extensions by name, description, or ID..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border text-sm"
            style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', `All (${extensions.length})`],
              ['chrome', `Google Chrome (${chromeCount})`],
              ['edge', `Microsoft Edge (${edgeCount})`],
              ['brave', `Brave (${braveCount})`],
              ['firefox', `Firefox (${firefoxCount})`]
            ] as const
          ).map(([key, label]) => {
            const active = filter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                aria-pressed={active}
                className="px-3 py-1.5 rounded-lg border text-xs font-medium min-h-8 transition-colors"
                style={{
                  borderColor: active ? 'var(--accent)' : 'var(--border-color)',
                  backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                  color: active ? 'var(--accent-text)' : 'var(--text-primary)'
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Table */}
      <div
        className="rounded-xl border overflow-x-auto"
        style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
      >
        <table className="w-full text-left border-collapse table-fixed text-sm">
          <colgroup>
            <col style={{ width: 44 }} />
            <col style={{ width: 340 }} />
            <col style={{ width: 140 }} />
            <col style={{ width: 120 }} />
            <col style={{ width: 100 }} />
            <col style={{ width: 100 }} />
            <col style={{ width: 100 }} />
          </colgroup>
          <thead>
            <tr
              className="border-b text-xs select-none"
              style={{ borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}
            >
              <th scope="col" className="w-11 px-3 py-2.5">
                <input
                  type="checkbox"
                  aria-label="Select all extensions"
                  checked={allFilteredChecked}
                  onChange={(e) => toggleSelectAll(e.target.checked)}
                />
              </th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Extension</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Browser</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Profile</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Version</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Size</th>
              <th scope="col" className="px-3 py-2.5 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--border-color)' }}>
            {loading ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
                  Scanning Chrome, Edge, Brave, and Firefox extensions...
                </td>
              </tr>
            ) : filteredExtensions.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
                  No browser extensions found matching your filter.
                </td>
              </tr>
            ) : (
              filteredExtensions.map((ext) => {
                const checked = selectedIds.has(ext.id);
                return (
                  <tr
                    key={ext.id}
                    className="surface-hover transition-colors"
                    style={{ backgroundColor: checked ? 'var(--info-bg)' : undefined }}
                  >
                    <td className="px-3 py-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSelect(ext.id)}
                      />
                    </td>
                    <td className="px-3 py-2.5 overflow-hidden">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {ext.iconBase64 ? (
                          <img
                            src={ext.iconBase64}
                            alt=""
                            className="w-6 h-6 rounded shrink-0 object-contain"
                            loading="lazy"
                          />
                        ) : (
                          <div
                            className="w-6 h-6 rounded flex items-center justify-center shrink-0 text-xs font-bold"
                            style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--success-text)' }}
                          >
                            <Puzzle className="w-3.5 h-3.5" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="font-medium flex items-center gap-1.5 truncate">
                            <span className="truncate" title={ext.name}>{ext.name}</span>
                            {ext.isSystemOrBuiltin && (
                              <span className="badge-warning text-[9px] px-1.5 py-0.5 rounded font-semibold shrink-0 border">
                                System
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] truncate font-mono" style={{ color: 'var(--text-secondary)' }}>
                            {ext.extensionId}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 truncate">
                      {getBrowserBadge(ext.browserKey, ext.browser)}
                    </td>
                    <td className="px-3 py-2.5 text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                      {ext.profileName}
                    </td>
                    <td className="px-3 py-2.5 text-xs font-mono truncate" style={{ color: 'var(--text-secondary)' }}>
                      {ext.version || '—'}
                    </td>
                    <td className="px-3 py-2.5 text-xs tabular-nums truncate">
                      {formatBytes(ext.estimatedSizeBytes)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setTargetExt(ext)}
                        className="surface-hover inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium min-h-8 border"
                        style={{
                          borderColor: 'var(--border-color)',
                          backgroundColor: 'var(--bg-subtle)',
                          color: 'var(--danger-text)'
                        }}
                        title="Uninstall extension"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Uninstall</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Floating Batch Bar */}
      {selectedIds.size > 0 && (
        <div
          className="fixed bottom-4 left-64 right-6 px-5 py-3 rounded-xl border shadow-xl flex items-center justify-between z-30"
          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
        >
          <span className="text-sm font-medium">
            {selectedIds.size} browser extension(s) selected for removal
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="px-3 py-1.5 rounded-lg border text-xs font-medium min-h-8 hover:opacity-80"
              style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
            >
              Deselect All
            </button>
            <button
              type="button"
              onClick={() => setIsBatchPrompt(true)}
              className="px-4 py-1.5 rounded-lg text-xs font-medium bg-rose-600 text-white hover:bg-rose-700 min-h-8 flex items-center gap-1.5 shadow-md"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Uninstall Selected ({selectedIds.size})</span>
            </button>
          </div>
        </div>
      )}

      {/* Single Uninstall Confirmation Modal */}
      {targetExt && (
        <dialog
          open
          aria-labelledby="confirm-ext-uninstall-title"
          className="p-0 fixed inset-0 m-auto max-w-md w-full rounded-2xl border shadow-2xl overflow-hidden z-50 backdrop:bg-black/60"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-color)',
            color: 'var(--text-primary)',
            transform: `translate(${dragOffset.x}px, ${dragOffset.y}px)`
          }}
        >
          <div className="flex flex-col">
            <div
              onMouseDown={handleHeaderMouseDown}
              className="flex items-center justify-between px-6 py-4 border-b cursor-move select-none group"
              style={{ borderColor: 'var(--border-color)' }}
              title="Drag header to move window"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-rose-500/10 flex items-center justify-center shrink-0">
                  <Trash2 className="w-4 h-4 text-rose-500" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 id="confirm-ext-uninstall-title" className="text-base font-semibold">
                      Uninstall Extension
                    </h2>
                    <span title="Move window">
                      <GripHorizontal className="w-4 h-4 text-slate-500 opacity-60 group-hover:opacity-100 transition-opacity" />
                    </span>
                  </div>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {targetExt.browser} • {targetExt.profileName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => { setTargetExt(null); resetPosition(); }}
                className="min-w-8 min-h-8 inline-flex items-center justify-center rounded-md hover:opacity-80"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-3">
              <div
                className="p-3.5 rounded-xl border flex items-center gap-3"
                style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
              >
                {targetExt.iconBase64 ? (
                  <img src={targetExt.iconBase64} alt="" className="w-9 h-9 rounded object-contain shrink-0" />
                ) : (
                  <div
                    className="w-9 h-9 rounded flex items-center justify-center shrink-0 font-bold border"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-color)',
                      color: 'var(--success-text)'
                    }}
                  >
                    <Puzzle className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-sm truncate">{targetExt.name}</div>
                  <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    Version {targetExt.version || '1.0'} • Size: {formatBytes(targetExt.estimatedSizeBytes)}
                  </div>
                </div>
              </div>

              <div className="text-xs space-y-1.5" style={{ color: 'var(--text-secondary)' }}>
                <p>Are you sure you want to completely uninstall this browser extension?</p>
                <div
                  className="p-2.5 rounded-lg border text-[11px] font-mono break-all"
                  style={{
                    borderColor: 'var(--border-color)',
                    backgroundColor: 'var(--bg-code)',
                    color: 'var(--text-code)'
                  }}
                >
                  {targetExt.installPath}
                </div>
                <p className="text-[11px] flex items-center gap-1.5 mt-2 font-medium" style={{ color: 'var(--success-text)' }}>
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  All extension files & settings will be backed up to quarantine with one-click undo.
                </p>
              </div>
            </div>

            <div
              className="flex items-center justify-end gap-2 px-6 py-4 border-t"
              style={{ borderColor: 'var(--border-color)' }}
            >
              <button
                type="button"
                disabled={actionInProgress}
                onClick={() => { setTargetExt(null); resetPosition(); }}
                className="px-4 py-2 rounded-md text-xs font-medium border min-h-9"
                style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionInProgress}
                onClick={handleConfirmSingle}
                className="px-4 py-2 rounded-md text-xs font-medium min-h-9 bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50 flex items-center gap-1.5"
              >
                {actionInProgress ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Removing...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Uninstall Extension</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </dialog>
      )}

      {/* Batch Removal Confirmation Modal */}
      {isBatchPrompt && (
        <dialog
          open
          aria-labelledby="confirm-batch-ext-title"
          className="p-0 fixed inset-0 m-auto max-w-md w-full rounded-2xl border shadow-2xl overflow-hidden z-50 backdrop:bg-black/60"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-color)',
            color: 'var(--text-primary)',
            transform: `translate(${dragOffset.x}px, ${dragOffset.y}px)`
          }}
        >
          <div className="flex flex-col">
            <div
              onMouseDown={handleHeaderMouseDown}
              className="flex items-center justify-between px-6 py-4 border-b cursor-move select-none group"
              style={{ borderColor: 'var(--border-color)' }}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-rose-500/10 flex items-center justify-center shrink-0">
                  <Trash2 className="w-4 h-4 text-rose-500" />
                </div>
                <div>
                  <h2 id="confirm-batch-ext-title" className="text-base font-semibold">
                    Batch Uninstall Extensions
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {selectedIds.size} extensions selected across browsers
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => { setIsBatchPrompt(false); resetPosition(); }}
                className="min-w-8 min-h-8 inline-flex items-center justify-center rounded-md hover:opacity-80"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-3">
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                You are about to remove <strong>{selectedIds.size}</strong> browser extensions. All removed extension packages and configuration directories will be backed up into Nulvix quarantine.
              </p>
              <div className="max-h-40 overflow-y-auto space-y-1 rounded-lg border p-2" style={{ borderColor: 'var(--border-color)' }}>
                {extensions.filter((e) => selectedIds.has(e.id)).map((e) => (
                  <div key={e.id} className="text-xs flex items-center justify-between py-1 border-b last:border-b-0" style={{ borderColor: 'var(--border-color)' }}>
                    <span className="font-medium truncate mr-2">{e.name}</span>
                    <span className="text-[10px] shrink-0" style={{ color: 'var(--text-secondary)' }}>{e.browser}</span>
                  </div>
                ))}
              </div>
            </div>

            <div
              className="flex items-center justify-end gap-2 px-6 py-4 border-t"
              style={{ borderColor: 'var(--border-color)' }}
            >
              <button
                type="button"
                disabled={actionInProgress}
                onClick={() => { setIsBatchPrompt(false); resetPosition(); }}
                className="px-4 py-2 rounded-md text-xs font-medium border min-h-9"
                style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionInProgress}
                onClick={handleConfirmBatch}
                className="px-4 py-2 rounded-md text-xs font-medium min-h-9 bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50 flex items-center gap-1.5"
              >
                {actionInProgress ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Removing...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Uninstall All ({selectedIds.size})</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </dialog>
      )}
    </section>
  );
}
