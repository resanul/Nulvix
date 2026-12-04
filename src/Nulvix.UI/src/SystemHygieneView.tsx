import { useMemo, useState } from 'react';
import {
  FileWarning,
  FolderMinus,
  Link2Off,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2
} from 'lucide-react';
import { api } from './bridge';
import type { SafeHygieneItem, SafeHygieneKind } from './types';

interface Props {
  createRestorePoint: boolean;
  onStatusBanner: (kind: 'info' | 'error', text: string) => void;
  onCleaned: () => void;
}

type KindFilter = 'all' | SafeHygieneKind;

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let v = bytes;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(v >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
}

export function SystemHygieneView({ createRestorePoint, onStatusBanner, onCleaned }: Props) {
  const [items, setItems] = useState<SafeHygieneItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [scanning, setScanning] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [hasScanned, setHasScanned] = useState(false);
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');

  const runScan = async () => {
    setScanning(true);
    try {
      const found = (await api.scanSafeHygiene()) ?? [];
      setItems(found);
      setHasScanned(true);
      setSelectedIds(new Set(found.map((i) => i.id)));
      onStatusBanner(
        'info',
        found.length > 0
          ? `Found ${found.length} safe hygiene item(s) across Temp (>7d), Empty Folders & Broken Shortcuts.`
          : 'System Hygiene scan clean — no stale temp files, empty folders, or broken shortcuts found.'
      );
    } catch (e) {
      onStatusBanner('error', (e as Error).message);
    } finally {
      setScanning(false);
    }
  };

  const visibleItems = useMemo(() => {
    if (kindFilter === 'all') return items;
    return items.filter((i) => i.kind === kindFilter);
  }, [items, kindFilter]);

  const selectedItems = useMemo(
    () => items.filter((i) => selectedIds.has(i.id)),
    [items, selectedIds]
  );

  const totalSelectedBytes = useMemo(
    () => selectedItems.reduce((sum, i) => sum + (i.sizeBytes || 0), 0),
    [selectedItems]
  );

  const toggleItem = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleClean = async () => {
    if (selectedItems.length === 0) return;
    setCleaning(true);
    try {
      const tx = await api.cleanSafeHygiene(selectedItems, createRestorePoint);
      const removed = new Set(selectedItems.map((i) => i.id));
      setItems((prev) => prev.filter((i) => !removed.has(i.id)));
      setSelectedIds(new Set());
      onStatusBanner(
        'info',
        `Cleaned ${selectedItems.length} hygiene item(s) (${formatBytes(totalSelectedBytes)}) into Quarantine Vault (TX: ${tx.transactionId.slice(0, 8)}).`
      );
      onCleaned();
    } catch (e) {
      onStatusBanner('error', (e as Error).message);
    } finally {
      setCleaning(false);
    }
  };

  const shortcutsCount = items.filter((i) => i.kind === 'BrokenShortcut').length;
  const emptyCount = items.filter((i) => i.kind === 'EmptyFolder').length;
  const tempCount = items.filter((i) => i.kind === 'StaleTempFile').length;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <Sparkles className="w-5 h-5" style={{ color: 'var(--success-text)' }} />
            Safe System Hygiene Cleaner
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Reclaim space safely from stale Temp files (&gt;7 days), empty leftover folders, and broken Desktop/Start Menu shortcuts — never risky registry cleaners.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={scanning}
            onClick={() => void runScan()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold min-h-9"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
            <span>{scanning ? 'Scanning...' : 'Scan Safe Hygiene'}</span>
          </button>

          {selectedItems.length > 0 && (
            <button
              type="button"
              disabled={cleaning}
              onClick={() => void handleClean()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold min-h-9 bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clean Selected ({selectedItems.length} • {formatBytes(totalSelectedBytes)})</span>
            </button>
          )}
        </div>
      </div>

      {hasScanned && (
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', `All Found (${items.length})`],
              ['BrokenShortcut', `Broken Shortcuts (${shortcutsCount})`],
              ['EmptyFolder', `Empty Folders (${emptyCount})`],
              ['StaleTempFile', `Stale Temp >7d (${tempCount})`]
            ] as const
          ).map(([id, label]) => {
            const active = kindFilter === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setKindFilter(id)}
                className="px-3 py-1.5 rounded-lg border text-xs font-medium min-h-8"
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
      )}

      {!hasScanned ? (
        <div
          className="p-8 rounded-xl border text-center space-y-2"
          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
        >
          <ShieldCheck className="w-8 h-8 mx-auto" style={{ color: 'var(--success-text)' }} />
          <p className="text-sm font-medium">Conservative, Zero-Registry Hygiene Scan</p>
          <p className="text-xs max-w-lg mx-auto" style={{ color: 'var(--text-secondary)' }}>
            Only targets dead .lnk shortcuts, empty leftover directories, and %TEMP% files untouched for over 7 days. Every removal is backed up to Quarantine Vault for 1-click Undo.
          </p>
        </div>
      ) : visibleItems.length === 0 ? (
        <div
          className="p-6 rounded-xl border text-sm"
          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
        >
          No hygiene clutter detected in this category.
        </div>
      ) : (
        <div
          className="rounded-xl border divide-y"
          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
        >
          {visibleItems.map((item) => {
            const checked = selectedIds.has(item.id);
            const Icon =
              item.kind === 'BrokenShortcut'
                ? Link2Off
                : item.kind === 'EmptyFolder'
                  ? FolderMinus
                  : FileWarning;

            return (
              <div
                key={item.id}
                className="p-3.5 flex items-start justify-between gap-3"
                style={{ borderColor: 'var(--border-color)' }}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <input
                    type="checkbox"
                    aria-label={`Select ${item.displayName}`}
                    checked={checked}
                    onChange={() => toggleItem(item.id)}
                    className="mt-1"
                  />
                  <Icon className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">{item.displayName}</span>
                      <span className="badge-info text-[10px] px-2 py-0.5 rounded-full border font-semibold">
                        {item.kind === 'BrokenShortcut'
                          ? 'Broken Shortcut'
                          : item.kind === 'EmptyFolder'
                            ? 'Empty Folder'
                            : 'Stale Temp (>7d)'}
                      </span>
                      {item.sizeBytes > 0 && (
                        <span className="text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
                          {formatBytes(item.sizeBytes)}
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-mono truncate" style={{ color: 'var(--text-secondary)' }}>
                      {item.targetPath}
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      {item.reason}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
