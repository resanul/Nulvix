import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Database,
  FolderOpen,
  Ghost,
  RefreshCw,
  ShieldCheck,
  Trash2
} from 'lucide-react';
import { api } from './bridge';
import type { InstalledApp, OrphanedTraceItem } from './types';

interface Props {
  allApps: InstalledApp[];
  createRestorePoint: boolean;
  onStatusBanner: (kind: 'info' | 'error', text: string) => void;
  onCleaned: () => void;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let v = bytes;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(v >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
}

export function OrphanedScannerView({ allApps, createRestorePoint, onStatusBanner, onCleaned }: Props) {
  const [items, setItems] = useState<OrphanedTraceItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [scanning, setScanning] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [hasScanned, setHasScanned] = useState(false);

  const runScan = async () => {
    setScanning(true);
    try {
      const found = await api.scanOrphanedTraces(allApps);
      const list = found ?? [];
      setItems(list);
      setHasScanned(true);
      // Only pre-select Safe items; Review items require explicit user opt-in
      setSelectedIds(new Set(list.filter((i) => i.confidence === 'Safe').map((i) => i.id)));
      onStatusBanner(
        'info',
        list.length > 0
          ? `Found ${list.length} orphaned trace(s) across Uninstall Registry & AppData.`
          : 'Your system is clean — no orphaned traces or ghost entries detected.'
      );
    } catch (e) {
      onStatusBanner('error', (e as Error).message);
    } finally {
      setScanning(false);
    }
  };

  const toggleItem = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedItems = useMemo(
    () => items.filter((i) => selectedIds.has(i.id)),
    [items, selectedIds]
  );

  const totalSelectedBytes = useMemo(
    () => selectedItems.reduce((sum, i) => sum + (i.sizeBytes || 0), 0),
    [selectedItems]
  );

  const handleCleanSelected = async () => {
    if (selectedItems.length === 0) return;
    setCleaning(true);
    try {
      const tx = await api.cleanOrphanedTraces(selectedItems, createRestorePoint);
      const cleanedIds = new Set(selectedItems.map((i) => i.id));
      setItems((prev) => prev.filter((i) => !cleanedIds.has(i.id)));
      setSelectedIds(new Set());
      onStatusBanner(
        'info',
        `Cleaned ${selectedItems.length} orphaned trace(s) into Quarantine Vault (TX: ${tx.transactionId.slice(0, 8)}). 1-click Undo available.`
      );
      onCleaned();
    } catch (e) {
      onStatusBanner('error', (e as Error).message);
    } finally {
      setCleaning(false);
    }
  };

  const ghostCount = items.filter((i) => i.kind === 'BrokenRegistryEntry').length;
  const folderCount = items.filter((i) => i.kind === 'OrphanedFolder').length;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <Ghost className="w-5 h-5" style={{ color: 'var(--warning-text)' }} />
            Orphaned Leftovers &amp; Ghost App Scanner
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Find broken Uninstall registry entries and stale AppData/ProgramData folders left by apps removed before Nulvix.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void runScan()}
            disabled={scanning || cleaning}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold min-h-9 hover:opacity-90 disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
            <span>{scanning ? 'Scanning System...' : hasScanned ? 'Rescan System' : 'Scan Orphaned Traces'}</span>
          </button>

          {selectedItems.length > 0 && (
            <button
              type="button"
              onClick={() => void handleCleanSelected()}
              disabled={cleaning}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold min-h-9 bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>
                {cleaning
                  ? 'Quarantining...'
                  : `Clean Selected (${selectedItems.length})${totalSelectedBytes > 0 ? ` • ${formatBytes(totalSelectedBytes)}` : ''}`}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-3 text-xs">
        <div
          className="p-3.5 rounded-xl border"
          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
        >
          <div style={{ color: 'var(--text-secondary)' }}>Ghost Registry Entries</div>
          <div className="text-lg font-bold tabular-nums mt-0.5">{ghostCount}</div>
        </div>
        <div
          className="p-3.5 rounded-xl border"
          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
        >
          <div style={{ color: 'var(--text-secondary)' }}>Orphaned Folders</div>
          <div className="text-lg font-bold tabular-nums mt-0.5">{folderCount}</div>
        </div>
        <div
          className="p-3.5 rounded-xl border"
          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
        >
          <div style={{ color: 'var(--text-secondary)' }}>Safety Guarantee</div>
          <div className="text-xs font-semibold mt-1.5 flex items-center gap-1.5" style={{ color: 'var(--success-text)' }}>
            <ShieldCheck className="w-4 h-4 shrink-0" />
            All removals backed up to Quarantine Vault
          </div>
        </div>
      </div>

      {/* Results Table */}
      <div
        className="rounded-xl border overflow-hidden"
        style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
      >
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b" style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}>
              <th className="px-3 py-2.5 w-10">
                <input
                  type="checkbox"
                  aria-label="Select all orphaned traces"
                  checked={items.length > 0 && selectedIds.size === items.length}
                  onChange={(e) =>
                    setSelectedIds(e.target.checked ? new Set(items.map((i) => i.id)) : new Set())
                  }
                />
              </th>
              <th className="px-3 py-2.5 font-semibold">Orphaned Trace</th>
              <th className="px-3 py-2.5 font-semibold w-36">Location</th>
              <th className="px-3 py-2.5 font-semibold w-24">Size</th>
              <th className="px-3 py-2.5 font-semibold w-28">Safety Tier</th>
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--border-color)' }}>
            {!hasScanned ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center" style={{ color: 'var(--text-secondary)' }}>
                  Click <strong>Scan Orphaned Traces</strong> to safely inspect broken registry uninstall entries and stale AppData leftovers.
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center" style={{ color: 'var(--success-text)' }}>
                  No orphaned traces or broken uninstall entries found.
                </td>
              </tr>
            ) : (
              items.map((item) => {
                const checked = selectedIds.has(item.id);
                return (
                  <tr
                    key={item.id}
                    className="surface-hover cursor-pointer"
                    onClick={() => toggleItem(item.id)}
                  >
                    <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleItem(item.id)}
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2 font-semibold">
                        {item.kind === 'BrokenRegistryEntry' ? (
                          <Database className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--info-text)' }} />
                        ) : (
                          <FolderOpen className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--warning-text)' }} />
                        )}
                        <span>{item.displayName}</span>
                      </div>
                      <div className="text-[11px] font-mono break-all mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {item.targetPath}
                      </div>
                      <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {item.reason}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      {item.category}
                    </td>
                    <td className="px-3 py-2.5 font-mono tabular-nums">{formatBytes(item.sizeBytes)}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`${
                          item.confidence === 'Safe' ? 'badge-success' : 'badge-warning'
                        } text-[11px] px-2 py-0.5 rounded-full border font-semibold inline-flex items-center gap-1`}
                      >
                        {item.confidence === 'Safe' ? (
                          <ShieldCheck className="w-3 h-3" />
                        ) : (
                          <AlertTriangle className="w-3 h-3" />
                        )}
                        {item.confidence}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
