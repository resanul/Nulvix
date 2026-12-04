import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2
} from 'lucide-react';
import { api } from './bridge';
import type { DebloatCategory, DebloatPresetItem, InstalledApp } from './types';

interface Props {
  allApps: InstalledApp[];
  busy: boolean;
  createRestorePoint: boolean;
  onStatusBanner: (kind: 'info' | 'error', text: string) => void;
  onUninstallTargets: (targets: InstalledApp[]) => Promise<void>;
}

type CategoryFilter = 'all' | 'installed' | DebloatCategory;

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

function getCategoryLabel(cat: DebloatCategory): string {
  switch (cat) {
    case 'SafeBloatware':
      return 'Safe Bloatware';
    case 'OemTrialware':
      return 'OEM Trialware';
    case 'OptionalMicrosoft':
      return 'Optional Microsoft';
  }
}

export function DebloatPresetsView({
  allApps,
  busy,
  createRestorePoint,
  onStatusBanner,
  onUninstallTargets
}: Props) {
  const [presets, setPresets] = useState<DebloatPresetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const loadPresets = useCallback(async () => {
    setLoading(true);
    try {
      const list = (await api.getDebloatPresets(allApps)) ?? [];
      setPresets(list);
      setSelectedIds(
        new Set(
          list
            .filter(
              (p) =>
                p.isInstalled &&
                (p.category === 'SafeBloatware' || p.category === 'OemTrialware')
            )
            .map((p) => p.id)
        )
      );
    } catch (e) {
      onStatusBanner('error', (e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [allApps, onStatusBanner]);

  useEffect(() => {
    void loadPresets();
  }, [loadPresets]);

  const installedCount = useMemo(
    () => presets.filter((p) => p.isInstalled).length,
    [presets]
  );

  const visiblePresets = useMemo(() => {
    return presets.filter((p) => {
      if (filter === 'installed') return p.isInstalled;
      if (filter === 'all') return true;
      return p.category === filter;
    });
  }, [presets, filter]);

  const selectedMatchedApps = useMemo(() => {
    return presets
      .filter((p) => p.isInstalled && p.matchedApp && selectedIds.has(p.id))
      .map((p) => p.matchedApp!);
  }, [presets, selectedIds]);

  const togglePreset = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleRemoveSelected = async () => {
    if (selectedMatchedApps.length === 0 || busy) return;
    await onUninstallTargets(selectedMatchedApps);
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <Sparkles className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            Windows 11 Safe Debloat Presets
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Curated removal presets for bundled bloatware and OEM trialware — strictly excludes Store, WebView2, and Windows Security.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadPresets()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium min-h-9"
            style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Re-Evaluate</span>
          </button>

          {selectedMatchedApps.length > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRemoveSelected()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold min-h-9 bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove Selected ({selectedMatchedApps.length})</span>
            </button>
          )}
        </div>
      </div>

      <div
        className="p-3 rounded-xl border text-xs flex items-center justify-between gap-3"
        style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
      >
        <div className="flex items-center gap-2" style={{ color: 'var(--text-secondary)' }}>
          <ShieldCheck className="w-4 h-4 shrink-0" style={{ color: 'var(--success-text)' }} />
          <span>
            Detected <strong style={{ color: 'var(--text-primary)' }}>{installedCount}</strong> matching bloatware package(s) on this system.
            {createRestorePoint
              ? ' A Windows System Restore Point and Quarantine backup will be created before removal.'
              : ' Quarantine Vault rollback remains enabled for safe recovery.'}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['all', `All Presets (${presets.length})`],
            ['installed', `Installed on PC (${installedCount})`],
            ['SafeBloatware', 'Safe Bloatware'],
            ['OemTrialware', 'OEM & Trialware'],
            ['OptionalMicrosoft', 'Optional Microsoft']
          ] as const
        ).map(([id, label]) => {
          const active = filter === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              aria-pressed={active}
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

      {loading ? (
        <div
          className="p-6 rounded-xl border text-sm"
          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
        >
          Evaluating installed desktop &amp; Microsoft Store packages against Windows 11 safety presets...
        </div>
      ) : (
        <div
          className="rounded-xl border divide-y"
          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
        >
          {visiblePresets.map((item) => {
            const checked = item.isInstalled && selectedIds.has(item.id);
            return (
              <div
                key={item.id}
                className="p-4 flex flex-wrap items-start justify-between gap-4"
                style={{ borderColor: 'var(--border-color)' }}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <input
                    type="checkbox"
                    aria-label={`Select ${item.displayName}`}
                    disabled={!item.isInstalled}
                    checked={checked}
                    onChange={() => togglePreset(item.id)}
                    className="mt-1"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">{item.displayName}</span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold ${
                          item.category === 'SafeBloatware'
                            ? 'badge-success'
                            : item.category === 'OemTrialware'
                              ? 'badge-warning'
                              : 'badge-info'
                        }`}
                      >
                        {getCategoryLabel(item.category)}
                      </span>
                      {item.isInstalled ? (
                        <span className="badge-info text-[10px] px-2 py-0.5 rounded-full border font-semibold inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          Installed ({formatBytes(item.matchedApp?.estimatedSizeBytes ?? 0)})
                        </span>
                      ) : (
                        <span
                          className="text-[10px] px-2 py-0.5 rounded-full border inline-flex items-center gap-1"
                          style={{ borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Not Present
                        </span>
                      )}
                    </div>
                    <p className="text-xs" style={{ color: 'var(--text-primary)' }}>
                      {item.description}
                    </p>
                    <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      Safety note: {item.safetyNote}
                    </p>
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
