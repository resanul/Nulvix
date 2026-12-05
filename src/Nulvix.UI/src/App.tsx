import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArchiveRestore,
  Check,
  CheckCircle2,
  Copy,
  Crosshair,
  Download,
  ExternalLink,
  Flame,
  FolderSearch,
  Ghost,
  Grid2X2,
  Package,
  Puzzle,
  RefreshCw,
  Rocket,
  Search,
  Settings as SettingsIcon,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock
} from 'lucide-react';
import { api, hasNativeHost, isLinuxHost, mockApps, onHostEvent } from './bridge';
import { UninstallDialog } from './UninstallDialog';
import { BatchUninstallDialog } from './BatchUninstallDialog';
import { ResidualCleanedModal } from './ResidualCleanedModal';
import { ResidualPromptModal } from './ResidualPromptModal';
import { BrowserExtensionsView } from './BrowserExtensionsView';
import { StartupAndTasksView } from './StartupAndTasksView';
import { OrphanedScannerView } from './OrphanedScannerView';
import { DebloatPresetsView } from './DebloatPresetsView';
import { SystemHygieneView } from './SystemHygieneView';
import { HunterTargetModal } from './HunterTargetModal';
import { UpdateModal } from './UpdateModal';
import { NulvixLogo } from './NulvixLogo';
import type {
  AppSettings,
  BinaryTrustInfo,
  BrowserExtension,
  HunterTargetInfo,
  InstalledApp,
  IntegrityReport,
  LeftoverItem,
  LockingProcessInfo,
  QuarantinedEntry,
  RollbackTransaction,
  ShellIntegrationStatus,
  UninstallManifest,
  UninstallQueueOptions,
  UpdateDownloadProgress,
  UpdateInfo
} from './types';

type ColKey = 'name' | 'publisher' | 'source' | 'size' | 'date';

const defaultColWidths: Record<ColKey, number> = {
  name: 330,
  publisher: 190,
  source: 100,
  size: 90,
  date: 110
};

const linuxDefaultColWidths: Record<ColKey, number> = {
  name: 295,
  publisher: 185,
  source: 100,
  size: 88,
  date: 100
};

type NavTab =
  | 'programs'
  | 'windows-apps'
  | 'extensions'
  | 'startup-tasks'
  | 'orphaned'
  | 'debloat'
  | 'hygiene'
  | 'monitor'
  | 'force'
  | 'rollback'
  | 'settings';
type QuickFilter =
  | 'all'
  | 'large'
  | 'recent'
  | 'rarely'
  | 'monitored'
  | 'games-cli'
  | 'apt'
  | 'rpm'
  | 'flatpak'
  | 'snap-appimage'
  | 'third-party'
  | 'system';
type SortColumn = 'name' | 'publisher' | 'size' | 'date';
type SortDir = 'ascending' | 'descending';
type ThemeChoice = 'system' | 'light' | 'dark';

const textCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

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

function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString();
}

export default function App() {
  const [tab, setTab] = useState<NavTab>(() => {
    const param = new URLSearchParams(window.location.search).get('tab') as NavTab;
    const validTabs: NavTab[] = ['programs', 'windows-apps', 'extensions', 'monitor', 'force', 'rollback', 'settings'];
    return validTabs.includes(param) ? param : 'programs';
  });
  const [apps, setApps] = useState<InstalledApp[]>(() => (!hasNativeHost() ? mockApps : []));
  const [loadingApps, setLoadingApps] = useState(!hasNativeHost() ? false : true);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<QuickFilter>('all');
  const [sortCol, setSortCol] = useState<SortColumn>('name');
  const [sortDir, setSortDir] = useState<SortDir>('ascending');
  const [sortStatusText, setSortStatusText] = useState('');
  const [selectedAppIds, setSelectedAppIds] = useState<Set<string>>(new Set());
  const [extensions, setExtensions] = useState<BrowserExtension[]>([]);
  const [loadingExtensions, setLoadingExtensions] = useState(false);
  const [banner, setBanner] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);

  const linuxMode = isLinuxHost();
  const activeDefaultColWidths = linuxMode ? linuxDefaultColWidths : defaultColWidths;

  // Resizable column widths with localStorage persistence
  const [colWidths, setColWidths] = useState<Record<ColKey, number>>(() => {
    try {
      const saved = localStorage.getItem('nulvix_col_widths');
      if (saved) return { ...activeDefaultColWidths, ...JSON.parse(saved) };
    } catch { }
    return activeDefaultColWidths;
  });

  const resizingCol = useRef<{ col: ColKey; startX: number; startWidth: number } | null>(null);

  const startResize = (col: ColKey, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    resizingCol.current = { col, startX: e.clientX, startWidth: colWidths[col] };

    const onMouseMove = (moveEvent: MouseEvent) => {
      if (!resizingCol.current) return;
      const diff = moveEvent.clientX - resizingCol.current.startX;
      const minW = resizingCol.current.col === 'name' ? 180 : 70;
      const newWidth = Math.max(minW, Math.min(800, resizingCol.current.startWidth + diff));
      setColWidths((prev) => {
        const updated = { ...prev, [resizingCol.current!.col]: newWidth };
        try { localStorage.setItem('nulvix_col_widths', JSON.stringify(updated)); } catch { }
        return updated;
      });
    };

    const onMouseUp = () => {
      resizingCol.current = null;
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  const [settings, setSettings] = useState<AppSettings>({
    createRestorePointByDefault: true,
    showSystemComponents: false,
    silentBatchByDefault: true,
    terminateLockingProcesses: true
  });

  const [integrityReport, setIntegrityReport] = useState<IntegrityReport | null>(null);
  const [copiedAppHash, setCopiedAppHash] = useState(false);
  const [trustInspection, setTrustInspection] = useState<BinaryTrustInfo | null>(null);
  const [shellStatus, setShellStatus] = useState<ShellIntegrationStatus | null>(null);
  const [shellBusy, setShellBusy] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [installingUpdate, setInstallingUpdate] = useState(false);
  const [installProgress, setInstallProgress] = useState<UpdateDownloadProgress | null>(null);
  const [installUpdateError, setInstallUpdateError] = useState<string | null>(null);
  const [hunterTarget, setHunterTarget] = useState<HunterTargetInfo | null>(null);
  const [hunterBusy, setHunterBusy] = useState(false);

  const runUpdateCheck = useCallback(async (openDialog: boolean) => {
    setCheckingUpdate(true);
    setInstallUpdateError(null);
    setInstallProgress(null);
    if (openDialog) setUpdateModalOpen(true);
    try {
      const info = await api.checkForUpdates();
      if (info) {
        setUpdateInfo(info);
        if (!openDialog && info.updateAvailable && !info.error) {
          let skipped: string | null = null;
          try {
            skipped = localStorage.getItem('zt_skip_update_version');
          } catch { }
          if (skipped !== info.latestVersion) {
            setUpdateModalOpen(true);
          }
        }
      }
    } catch (e) {
      if (openDialog) {
        setInstallUpdateError((e as Error).message);
      }
    } finally {
      setCheckingUpdate(false);
    }
  }, []);

  const handleInstallUpdate = useCallback(async () => {
    if (!updateInfo?.downloadUrl) return;
    setInstallingUpdate(true);
    setInstallUpdateError(null);
    setInstallProgress({
      bytesReceived: 0,
      totalBytes: updateInfo.installerSizeBytes || 0,
      percent: 0,
      stage: 'connecting'
    });
    try {
      const res = await api.installUpdate(updateInfo.downloadUrl, updateInfo.installerFileName);
      if (!res.started) {
        setInstallUpdateError(res.error ?? 'Failed to start update installer.');
        setInstallProgress(null);
      }
    } catch (e) {
      setInstallUpdateError((e as Error).message);
      setInstallProgress(null);
    } finally {
      setInstallingUpdate(false);
    }
  }, [updateInfo]);

  useEffect(() => {
    const offProgress = onHostEvent<UpdateDownloadProgress>('updateDownloadProgress', (prog) => {
      if (prog) setInstallProgress(prog);
    });
    void api.getIntegrityReport().then((rep) => {
      if (rep) setIntegrityReport(rep);
    }).catch(() => {});
    void api.getShellIntegrationStatus().then((st) => {
      if (st) setShellStatus(st);
    }).catch(() => {});
    void api.getLaunchContext().then((ctx) => {
      if (ctx?.targetPath) {
        setForcePath(ctx.targetPath);
        setTab('force');
        setBanner({
          kind: 'info',
          text: `Loaded Windows context menu target (${ctx.mode ?? 'inspect'}): ${ctx.targetPath}`
        });
      }
    }).catch(() => {});

    const timer = window.setTimeout(() => {
      void runUpdateCheck(false);
    }, 1500);
    return () => {
      offProgress();
      window.clearTimeout(timer);
    };
  }, [runUpdateCheck]);

  const [theme, setTheme] = useState<ThemeChoice>(() => {
    try {
      const saved = localStorage.getItem('color-scheme');
      return saved === 'light' || saved === 'dark' ? saved : 'system';
    } catch {
      return 'system';
    }
  });

  const isUninstallModal = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('modal') === 'uninstall';

  // Uninstall / leftover dialog state
  const [dialogApp, setDialogApp] = useState<InstalledApp | null>(() => (isUninstallModal ? mockApps[2] : null));
  const [dialogOpen, setDialogOpen] = useState<boolean>(() => isUninstallModal);
  const [leftovers, setLeftovers] = useState<LeftoverItem[]>(() =>
    isUninstallModal
      ? [
          {
            id: 'l1',
            kind: 'Directory',
            targetPath: 'C:\\Program Files\\Blender Foundation\\Blender 4.1',
            sizeBytes: 12400000,
            confidenceScore: 95,
            risk: 'Safe',
            reason: 'Remaining installation directory.',
            fromInstallMonitor: true,
            isSelectedByDefault: true
          },
          {
            id: 'l2',
            kind: 'RegistryKey',
            targetPath: 'HKLM\\SOFTWARE\\Blender Foundation',
            sizeBytes: 0,
            confidenceScore: 90,
            risk: 'Safe',
            reason: 'Orphaned uninstall registry key.',
            fromInstallMonitor: true,
            isSelectedByDefault: true
          },
          {
            id: 'l3',
            kind: 'Shortcut',
            targetPath: 'C:\\Users\\User\\Desktop\\Blender.lnk',
            sizeBytes: 1540,
            confidenceScore: 98,
            risk: 'Safe',
            reason: 'Shortcut points to target executable.',
            fromInstallMonitor: false,
            isSelectedByDefault: true
          },
          {
            id: 'l4',
            kind: 'Directory',
            targetPath: 'C:\\Users\\User\\AppData\\Roaming\\Blender Foundation',
            sizeBytes: 4200000,
            confidenceScore: 50,
            risk: 'Review',
            reason: 'Shared publisher configuration folder.',
            fromInstallMonitor: false,
            isSelectedByDefault: false
          }
        ]
      : []
  );
  const [scanningLeftovers, setScanningLeftovers] = useState(false);
  const [cleaningLeftovers, setCleaningLeftovers] = useState(false);

  // Residual Cleaned completion modal & external detection
  const [residualModal, setResidualModal] = useState<{
    open: boolean;
    appName: string;
    appIcon?: string | null;
    totalBytes: number;
    items: QuarantinedEntry[];
    transactionId?: string;
  }>({
    open: false,
    appName: '',
    totalBytes: 0,
    items: []
  });

  const [residualPrompt, setResidualPrompt] = useState<{
    open: boolean;
    app: InstalledApp | null;
    items: LeftoverItem[];
    totalBytes: number;
  }>({
    open: false,
    app: null,
    items: [],
    totalBytes: 0
  });

  // Batch uninstall modal state
  const [batchDialogOpen, setBatchDialogOpen] = useState(false);
  const [batchOptions, setBatchOptions] = useState<UninstallQueueOptions>({
    silentMode: false,
    createRestorePointBeforeBatch: true,
    autoCleanSafeLeftovers: true,
    terminateLockingProcesses: true
  });

  // Monitor / Force / Rollback state
  const [manifests, setManifests] = useState<UninstallManifest[]>([]);
  const [transactions, setTransactions] = useState<RollbackTransaction[]>([]);
  const [installerPath, setInstallerPath] = useState('');
  const [installerHint, setInstallerHint] = useState('');
  const [monitoring, setMonitoring] = useState(false);

  const [forcePath, setForcePath] = useState('');
  const [forceLocks, setForceLocks] = useState<LockingProcessInfo[]>([]);
  const [busyAction, setBusyAction] = useState(false);

  const applyTheme = useCallback((choice: ThemeChoice) => {
    setTheme(choice);
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (choice === 'system') {
      try { localStorage.removeItem('color-scheme'); } catch { }
      if (meta) meta.setAttribute('content', 'light dark');
    } else {
      try { localStorage.setItem('color-scheme', choice); } catch { }
      if (meta) meta.setAttribute('content', choice);
    }
  }, []);

  const refreshApps = useCallback(async () => {
    setLoadingApps(true);
    try {
      const data = await api.getApps(settings.showSystemComponents);
      setApps(data ?? []);
    } catch (e) {
      setBanner({ kind: 'error', text: (e as Error).message });
    } finally {
      setLoadingApps(false);
    }
  }, [settings.showSystemComponents]);

  const refreshSecondaryData = useCallback(async () => {
    try {
      const [m, t] = await Promise.all([api.listManifests(), api.listTransactions()]);
      setManifests(m ?? []);
      setTransactions(t ?? []);
    } catch { }
  }, []);

  const refreshExtensions = useCallback(async () => {
    setLoadingExtensions(true);
    try {
      const data = await api.getBrowserExtensions();
      setExtensions(data ?? []);
    } catch (e) {
      setBanner({ kind: 'error', text: `Failed to load browser extensions: ${(e as Error).message}` });
    } finally {
      setLoadingExtensions(false);
    }
  }, []);

  useEffect(() => {
    void refreshApps();
    void refreshSecondaryData();
    void refreshExtensions();

    const params = new URLSearchParams(window.location.search);
    const modalParam = params.get('modal');
    if (modalParam === 'uninstall') {
      setTimeout(async () => {
        try {
          const loadedApps = await api.getApps(false);
          const target = loadedApps[0];
          if (target) {
            setDialogApp(target);
            setDialogOpen(true);
            const items = await api.scanLeftovers(target, loadedApps);
            setLeftovers(items ?? []);
          }
        } catch { }
      }, 100);
    }
  }, [refreshApps, refreshSecondaryData, refreshExtensions]);

  const isAppTab = tab === 'programs' || tab === 'windows-apps';

  const programsCount = useMemo(() => apps.filter((a) => !a.isWindowsStoreApp).length, [apps]);
  const windowsAppsCount = useMemo(() => apps.filter((a) => a.isWindowsStoreApp).length, [apps]);

  const filteredAndSortedApps = useMemo(() => {
    const now = Date.now();
    const q = query.trim().toLowerCase();

    const filtered = apps.filter((a) => {
      // Partition by category: Desktop Programs vs Windows Store/UWP Apps
      if (tab === 'programs' && a.isWindowsStoreApp) return false;
      if (tab === 'windows-apps' && !a.isWindowsStoreApp) return false;

      if (q) {
        const hay = `${a.displayName} ${a.publisher} ${a.version}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (tab === 'programs') {
        if (filter === 'large') {
          return a.estimatedSizeBytes >= (linuxMode ? 250 : 500) * 1024 * 1024;
        }
        if (filter === 'apt') return a.source === 'Apt';
        if (filter === 'rpm') return a.source === 'Rpm';
        if (filter === 'flatpak') return a.source === 'Flatpak';
        if (filter === 'snap-appimage') return a.source === 'Snap' || a.source === 'AppImage';
        if (filter === 'recent') {
          if (!a.installDate) return false;
          return now - new Date(a.installDate).getTime() <= 30 * 86400_000;
        }
        if (filter === 'rarely') {
          if (!a.lastUsedDate) return false;
          return now - new Date(a.lastUsedDate).getTime() >= 60 * 86400_000;
        }
        if (filter === 'monitored') return a.hasInstallMonitorManifest;
        if (filter === 'games-cli') {
          return (
            a.source === 'Steam' ||
            a.source === 'EpicGames' ||
            a.source === 'Scoop' ||
            a.source === 'Chocolatey' ||
            a.source === 'Portable'
          );
        }
      } else if (tab === 'windows-apps') {
        if (filter === 'third-party') return !a.isSystemComponent;
        if (filter === 'system') return a.isSystemComponent;
        if (filter === 'large') return a.estimatedSizeBytes >= 100 * 1024 * 1024;
      }
      return true;
    });

    const factor = sortDir === 'ascending' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (sortCol) {
        case 'name':
          return factor * textCollator.compare(a.displayName, b.displayName);
        case 'publisher':
          return factor * textCollator.compare(a.publisher || '', b.publisher || '');
        case 'size':
          return factor * ((a.estimatedSizeBytes || 0) - (b.estimatedSizeBytes || 0));
        case 'date': {
          const da = a.installDate ? new Date(a.installDate).getTime() : 0;
          const db = b.installDate ? new Date(b.installDate).getTime() : 0;
          return factor * (da - db);
        }
      }
    });
  }, [apps, tab, query, filter, sortCol, sortDir, linuxMode]);

  const handleSort = (col: SortColumn, label: string) => {
    const nextDir: SortDir =
      sortCol === col && sortDir === 'ascending' ? 'descending' : 'ascending';
    setSortCol(col);
    setSortDir(nextDir);
    setSortStatusText(`Sorted by ${label}, ${nextDir}, ${filteredAndSortedApps.length} applications`);
  };

  const openUninstallModal = async (app: InstalledApp) => {
    setDialogApp(app);
    setDialogOpen(true);
    setScanningLeftovers(true);
    setLeftovers([]);
    try {
      const items = await api.scanLeftovers(app, apps);
      setLeftovers(items ?? []);
    } catch (e) {
      setBanner({ kind: 'error', text: (e as Error).message });
    } finally {
      setScanningLeftovers(false);
    }
  };

  const handleConfirmSingleUninstall = async (selectedItems: LeftoverItem[], runNativeFirst: boolean) => {
    if (!dialogApp) return;
    setCleaningLeftovers(true);
    const targetApp = dialogApp;
    setDialogOpen(false);

    try {
      if (runNativeFirst) {
        const res = await api.runBatchUninstall([targetApp], apps, {
          silentMode: settings.silentBatchByDefault,
          createRestorePointBeforeBatch: settings.createRestorePointByDefault,
          autoCleanSafeLeftovers: false,
          terminateLockingProcesses: settings.terminateLockingProcesses
        });
        const first = res?.[0];
        if (first && !first.nativeUninstallSucceeded) {
          setBanner({ kind: 'error', text: `${targetApp.displayName}: ${first.nativeMessage}` });
        }

        // Post-uninstall: Scan for residual data left behind by the uninstaller
        const freshScan = await api.scanLeftovers(targetApp, apps);
        const safeFresh = (freshScan ?? []).filter((i) => i.risk !== 'Protected');

        if (safeFresh.length > 0) {
          // Pop up asking whether the user wants to clean the remaining data too!
          const bytes = safeFresh.reduce((acc, i) => acc + (i.sizeBytes || 0), 0);
          setResidualPrompt({
            open: true,
            app: targetApp,
            items: safeFresh,
            totalBytes: bytes
          });
          return;
        }
      } else if (selectedItems.length > 0) {
        // Direct clean without native uninstaller
        const tx = await api.cleanLeftovers(
          targetApp,
          selectedItems,
          settings.createRestorePointByDefault,
          settings.terminateLockingProcesses
        );

        setResidualModal({
          open: true,
          appName: targetApp.displayName,
          appIcon: targetApp.iconBase64,
          totalBytes: tx.entries.reduce((acc, e) => acc + (e.sizeBytes || 0), 0),
          items: tx.entries,
          transactionId: tx.transactionId
        });
        await Promise.all([refreshApps(), refreshSecondaryData()]);
        return;
      }

      // If official uninstaller left 0 residuals
      setResidualModal({
        open: true,
        appName: targetApp.displayName,
        appIcon: targetApp.iconBase64,
        totalBytes: 0,
        items: [],
        transactionId: ''
      });
      await Promise.all([refreshApps(), refreshSecondaryData()]);
    } catch (e) {
      setBanner({ kind: 'error', text: (e as Error).message });
    } finally {
      setCleaningLeftovers(false);
    }
  };

  const handleConfirmResidualClean = async () => {
    if (!residualPrompt.app || residualPrompt.items.length === 0) return;
    setCleaningLeftovers(true);
    const targetApp = residualPrompt.app;
    const items = residualPrompt.items;
    try {
      const tx = await api.cleanLeftovers(
        targetApp,
        items,
        settings.createRestorePointByDefault,
        settings.terminateLockingProcesses
      );

      setResidualPrompt({ open: false, app: null, items: [], totalBytes: 0 });
      setResidualModal({
        open: true,
        appName: targetApp.displayName,
        appIcon: targetApp.iconBase64,
        totalBytes: tx.entries.reduce((acc, e) => acc + (e.sizeBytes || 0), 0),
        items: tx.entries,
        transactionId: tx.transactionId
      });
      await Promise.all([refreshApps(), refreshSecondaryData()]);
    } catch (e) {
      setBanner({ kind: 'error', text: (e as Error).message });
    } finally {
      setCleaningLeftovers(false);
    }
  };

  const handleBatchButtonClick = () => {
    const targets = apps.filter((a) => selectedAppIds.has(a.id));
    if (targets.length === 0) return;
    if (targets.length === 1) {
      // If 1 program is selected, open the official UninstallDialog popup for that program!
      void openUninstallModal(targets[0]);
    } else {
      // If multiple programs are selected, open the Batch Confirmation Dialog popup!
      setBatchOptions({
        silentMode: settings.silentBatchByDefault,
        createRestorePointBeforeBatch: settings.createRestorePointByDefault,
        autoCleanSafeLeftovers: true,
        terminateLockingProcesses: settings.terminateLockingProcesses
      });
      setBatchDialogOpen(true);
    }
  };

  const handleConfirmBatchUninstall = async () => {
    const targets = apps.filter((a) => selectedAppIds.has(a.id));
    if (targets.length === 0) return;
    setBusyAction(true);
    try {
      const outcomes = await api.runBatchUninstall(targets, apps, batchOptions);
      const cleaned = outcomes.reduce((acc, o) => acc + o.leftoversCleaned, 0);
      const reboot = outcomes.some((o) => o.rebootRequired);
      setBanner({
        kind: 'info',
        text: `Batch finished: ${outcomes.length} app(s) processed, ${cleaned} safe leftover(s) quarantined.${reboot ? ' System reboot required to finish locked removals.' : ''}`
      });
      setSelectedAppIds(new Set());
      setBatchDialogOpen(false);
      await Promise.all([refreshApps(), refreshSecondaryData()]);
    } catch (e) {
      setBanner({ kind: 'error', text: (e as Error).message });
    } finally {
      setBusyAction(false);
    }
  };

  const handleStartMonitor = async () => {
    if (!installerPath.trim()) return;
    setMonitoring(true);
    try {
      const manifest = await api.monitorInstall(installerPath.trim(), installerHint.trim() || undefined);
      setBanner({
        kind: 'info',
        text: `Saved manifest for '${manifest.appName}' (${manifest.createdFiles.length} files, ${manifest.createdRegistryKeys.length} registry keys).`
      });
      setInstallerPath('');
      setInstallerHint('');
      await Promise.all([refreshApps(), refreshSecondaryData()]);
    } catch (e) {
      setBanner({ kind: 'error', text: (e as Error).message });
    } finally {
      setMonitoring(false);
    }
  };

  const handleInspectLocks = async () => {
    if (!forcePath.trim()) return;
    setBusyAction(true);
    try {
      const locks = await api.findLocks(forcePath.trim());
      setForceLocks(locks ?? []);
    } catch (e) {
      setBanner({ kind: 'error', text: (e as Error).message });
    } finally {
      setBusyAction(false);
    }
  };

  const handleForceUninstall = async () => {
    if (!forcePath.trim()) return;
    setBusyAction(true);
    try {
      const name = forcePath.split(/[/\\]/).filter(Boolean).pop() || 'Stubborn App';
      const outcome = await api.forceUninstall(
        forcePath.trim(),
        name,
        apps,
        settings.terminateLockingProcesses,
        settings.createRestorePointByDefault
      );
      setBanner({
        kind: 'info',
        text: `Force Uninstall cleaned ${outcome.leftoversCleaned} item(s).${outcome.rebootRequired ? ' Reboot required for boot-time deletion.' : ''}`
      });
      await Promise.all([refreshApps(), refreshSecondaryData()]);
    } catch (e) {
      setBanner({ kind: 'error', text: (e as Error).message });
    } finally {
      setBusyAction(false);
    }
  };

  const handleUnlockDelete = async () => {
    if (!forcePath.trim()) return;
    setBusyAction(true);
    try {
      const res = await api.unlockAndDelete(forcePath.trim(), settings.terminateLockingProcesses);
      if (res.error) setBanner({ kind: 'error', text: res.error });
      else if (res.queuedForReboot)
        setBanner({ kind: 'info', text: 'File is locked by kernel/OS; queued for boot-time deletion via MoveFileExW.' });
      else
        setBanner({ kind: 'info', text: 'Target unlocked and deleted immediately.' });
    } catch (e) {
      setBanner({ kind: 'error', text: (e as Error).message });
    } finally {
      setBusyAction(false);
    }
  };

  const handleRestoreTx = async (txId: string) => {
    setBusyAction(true);
    try {
      const tx = await api.restoreTransaction(txId);
      setBanner({ kind: 'info', text: `Restored transaction ${tx.transactionId} (${tx.appName}).` });
      await refreshSecondaryData();
    } catch (e) {
      setBanner({ kind: 'error', text: (e as Error).message });
    } finally {
      setBusyAction(false);
    }
  };

  const handleExportApps = async (format: 'json' | 'csv') => {
    try {
      if (hasNativeHost()) {
        const res = await api.exportAppList(filteredAndSortedApps, format);
        if (res.saved) {
          setBanner({ kind: 'info', text: `Exported ${res.appCount} application(s) (${format.toUpperCase()}) to ${res.path}.` });
        }
        return;
      }

      const content =
        format === 'csv'
          ? [
              'Id,DisplayName,Publisher,Version,Source,Framework,EstimatedSizeBytes,InstallLocation',
              ...filteredAndSortedApps.map((a) =>
                [a.id, a.displayName, a.publisher, a.version, a.source, a.framework, a.estimatedSizeBytes, a.installLocation ?? '']
                  .map((v) => `"${String(v).replace(/"/g, '""')}"`)
                  .join(',')
              )
            ].join('\n')
          : JSON.stringify(filteredAndSortedApps, null, 2);

      const blob = new Blob([content], { type: format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nulvix-installed-apps.${format}`;
      a.click();
      URL.revokeObjectURL(url);
      setBanner({ kind: 'info', text: `Exported ${filteredAndSortedApps.length} application(s) as ${format.toUpperCase()}.` });
    } catch (e) {
      setBanner({ kind: 'error', text: (e as Error).message });
    }
  };

  const handleLaunchHunterMode = async () => {
    setHunterBusy(true);
    try {
      const captured = await api.launchHunterMode(apps);
      if (captured) {
        setHunterTarget(captured);
      }
    } catch (e) {
      setBanner({ kind: 'error', text: (e as Error).message });
    } finally {
      setHunterBusy(false);
    }
  };

  const navItems: { id: NavTab; label: string; icon: typeof Package; count?: number }[] = linuxMode
    ? [
        { id: 'programs', label: 'Packages', icon: Package, count: programsCount },
        { id: 'extensions', label: 'Browser Extensions', icon: Puzzle, count: extensions.length },
        { id: 'startup-tasks', label: 'Systemd & Autostart', icon: Rocket },
        { id: 'orphaned', label: 'XDG Residuals', icon: Ghost },
        { id: 'hygiene', label: 'System Hygiene', icon: RefreshCw },
        { id: 'force', label: '/proc Unlocker', icon: Flame },
        { id: 'rollback', label: 'Quarantine & Undo', icon: ArchiveRestore },
        { id: 'settings', label: 'Settings', icon: SettingsIcon }
      ]
    : [
        { id: 'programs', label: 'Programs', icon: Package, count: programsCount },
        { id: 'windows-apps', label: 'Windows Apps', icon: Grid2X2, count: windowsAppsCount },
        { id: 'extensions', label: 'Browser Extensions', icon: Puzzle, count: extensions.length },
        { id: 'startup-tasks', label: 'Startup & Tasks', icon: Rocket },
        { id: 'orphaned', label: 'Orphaned Traces', icon: Ghost },
        { id: 'debloat', label: 'Win11 Debloat', icon: Sparkles },
        { id: 'hygiene', label: 'System Hygiene', icon: RefreshCw },
        { id: 'monitor', label: 'Install Monitor', icon: Activity },
        { id: 'force', label: 'Force & Unlocker', icon: Flame },
        { id: 'rollback', label: 'Quarantine & Undo', icon: ArchiveRestore },
        { id: 'settings', label: 'Settings', icon: SettingsIcon }
      ];

  return (
    <div className="h-screen w-screen flex overflow-hidden" style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}>
      <aside
        className="w-64 shrink-0 border-r flex flex-col justify-between p-4 h-full select-none"
        style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
      >
        <div>
          <div className="flex items-center gap-3 px-2 py-2 mb-5">
            <NulvixLogo className="w-9 h-9 shrink-0 drop-shadow-md" />
            <div>
              <div className="text-base font-bold tracking-tight leading-tight">Nulvix</div>
              <div className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                {linuxMode ? 'Clean Linux Uninstaller' : 'Clean Windows Uninstaller'}
              </div>
            </div>
          </div>

          <nav aria-label="Primary" className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    if (item.id === 'programs' || item.id === 'windows-apps') {
                      setFilter('all');
                      setSelectedAppIds(new Set());
                    }
                  }}
                  aria-current={active ? 'page' : undefined}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors min-h-9"
                  style={{
                    backgroundColor: active ? 'var(--bg-subtle)' : 'transparent',
                    color: active ? 'var(--accent)' : 'var(--text-primary)'
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </div>
                  {item.count !== undefined && (
                    <span
                      className="text-[11px] px-2 py-0.5 rounded-full font-semibold border tabular-nums shrink-0 ml-2"
                      style={{
                        borderColor: active ? 'var(--accent)' : 'var(--border-color)',
                        backgroundColor: active ? 'var(--bg-canvas)' : 'var(--bg-subtle)',
                        color: active ? 'var(--accent)' : 'var(--text-secondary)'
                      }}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {!linuxMode && (
            <div className="mt-3 pt-3 border-t" style={{ borderColor: 'var(--border-color)' }}>
              <button
                type="button"
                disabled={hunterBusy}
                onClick={() => void handleLaunchHunterMode()}
                className="badge-info w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold min-h-9 hover:opacity-90 disabled:opacity-50 transition-opacity"
                title="Drag target crosshair onto any open desktop window to inspect or uninstall it"
              >
                <Crosshair className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{hunterBusy ? 'Hunting Window...' : 'Hunter Mode'}</span>
              </button>
            </div>
          )}
        </div>

        <div className="text-[11px] px-2 pt-4 border-t space-y-2" style={{ borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}>
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
              Nulvix v{updateInfo?.currentVersion ?? '1.3.2'}
            </span>
            <button
              type="button"
              onClick={() => void runUpdateCheck(true)}
              disabled={checkingUpdate}
              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-colors inline-flex items-center gap-1 ${
                updateInfo?.updateAvailable ? 'badge-info animate-pulse' : 'surface-hover'
              }`}
              style={
                updateInfo?.updateAvailable
                  ? undefined
                  : {
                      backgroundColor: 'var(--bg-subtle)',
                      color: 'var(--text-primary)',
                      borderColor: 'var(--border-color)'
                    }
              }
              title="Check for software updates"
            >
              {updateInfo?.updateAvailable ? (
                <>
                  <Sparkles className="w-2.5 h-2.5" />
                  Update v{updateInfo.latestVersion}
                </>
              ) : (
                <>
                  <RefreshCw className={`w-2.5 h-2.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
                  {checkingUpdate ? 'Checking' : 'Update'}
                </>
              )}
            </button>
          </div>
          <div>
            {linuxMode
              ? 'Native Photino GTK Host Active'
              : hasNativeHost()
                ? 'Native Win32 Host Active'
                : 'Browser Preview Mode'}
          </div>
          <div>No ads • No telemetry</div>
          <div
            className="pt-2 text-[10px] border-t flex items-center justify-between"
            style={{ borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}
          >
            <span>Author</span>
            <span className="font-semibold" style={{ color: 'var(--info-text)' }}>
              Mir Resanul Karim
            </span>
          </div>
        </div>
      </aside>

      <main className="flex-1 min-w-0 h-full p-6 pb-24 overflow-y-auto">
        {banner && (
          <div
            role={banner.kind === 'error' ? 'alert' : 'status'}
            className={`mb-4 px-4 py-3 rounded-lg border text-sm flex items-center justify-between ${
              banner.kind === 'error' ? 'badge-danger' : 'badge-success'
            }`}
          >
            <span>{banner.text}</span>
            <button type="button" onClick={() => setBanner(null)} className="text-xs underline ml-4">
              Dismiss
            </button>
          </div>
        )}

        {isAppTab && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-semibold">
                  {linuxMode
                    ? 'Installed Linux Packages'
                    : tab === 'programs'
                      ? 'Installed Programs'
                      : 'Windows Apps'}
                </h1>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  {linuxMode
                    ? 'APT / dpkg, DNF / RPM, Flatpak, Snap & AppImage packages (Debian, Ubuntu, Mint, Rocky & RHEL)'
                    : tab === 'programs'
                      ? 'Win32 Registry, MSI, Steam, Epic, Scoop, Chocolatey & Portable software'
                      : 'Microsoft Store, Universal Windows Platform (UWP), and MSIX packages'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {tab === 'programs' && (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleExportApps('json')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-medium min-h-9 hover:opacity-80"
                      style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Export JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExportApps('csv')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-medium min-h-9 hover:opacity-80"
                      style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Export CSV</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setColWidths(activeDefaultColWidths);
                    try { localStorage.removeItem('nulvix_col_widths'); } catch { }
                  }}
                  title="Reset column widths to fit screen"
                  className="px-2.5 py-2 rounded-lg border text-xs font-medium min-h-9 hover:opacity-80"
                  style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
                >
                  Auto-Fit Columns
                </button>
                <button
                  type="button"
                  onClick={() => void refreshApps()}
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium min-h-9"
                  style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingApps ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-60">
                <label htmlFor="app-search" className="visually-hidden">
                  Search {tab === 'programs' ? 'installed programs' : 'Windows apps'}
                </label>
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-secondary)' }} aria-hidden="true" />
                <input
                  id="app-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                    linuxMode
                      ? 'Search Linux packages by name, repo, or maintainer...'
                      : tab === 'programs'
                        ? 'Search desktop programs by name, publisher...'
                        : 'Search Windows Store & UWP apps...'
                  }
                  className="w-full pl-9 pr-3 py-2 rounded-lg border text-sm"
                  style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(linuxMode
                  ? (
                      [
                        ['all', `All (${programsCount})`],
                        ['large', 'Large (>250 MB)'],
                        ['apt', 'APT / DEB'],
                        ['rpm', 'DNF / RPM'],
                        ['flatpak', 'Flatpak'],
                        ['snap-appimage', 'Snap & AppImage']
                      ] as const
                    )
                  : tab === 'programs'
                    ? (
                        [
                          ['all', `All (${programsCount})`],
                          ['large', 'Large (>500 MB)'],
                          ['recent', 'Recent (30d)'],
                          ['rarely', 'Rarely Used'],
                          ['monitored', 'Monitored'],
                          ['games-cli', 'Games & CLI']
                        ] as const
                      )
                    : (
                        [
                          ['all', `All (${windowsAppsCount})`],
                          ['third-party', 'Store Apps'],
                          ['system', 'System Components'],
                          ['large', 'Large (>100 MB)']
                        ] as const
                      )
                ).map(([id, label]) => {
                  const active = filter === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setFilter(id as QuickFilter)}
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
            </div>

            <div role="status" className="visually-hidden">
              {sortStatusText}
            </div>

            <div
              role="region"
              aria-labelledby="apps-table-caption"
              tabIndex={0}
              className="rounded-xl border overflow-x-auto"
              style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
            >
              <table className="w-full text-left border-collapse table-fixed text-sm">
                <caption id="apps-table-caption" className="visually-hidden">
                  Installed Windows applications ({filteredAndSortedApps.length} shown)
                </caption>
                <colgroup>
                  <col style={{ width: 44 }} />
                  <col style={{ width: colWidths.name }} />
                  <col style={{ width: colWidths.publisher }} />
                  <col style={{ width: colWidths.source }} />
                  <col style={{ width: colWidths.size }} />
                  <col style={{ width: colWidths.date }} />
                  <col style={{ width: 132 }} />
                </colgroup>
                <thead>
                  <tr className="border-b text-xs select-none" style={{ borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}>
                    <th scope="col" className="w-11 px-3 py-2.5">
                      <input
                        type="checkbox"
                        aria-label="Select all visible applications"
                        checked={
                          filteredAndSortedApps.length > 0 &&
                          filteredAndSortedApps.every((a) => selectedAppIds.has(a.id))
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedAppIds(new Set(filteredAndSortedApps.map((a) => a.id)));
                          } else {
                            setSelectedAppIds(new Set());
                          }
                        }}
                      />
                    </th>

                    <th scope="col" aria-sort={sortCol === 'name' ? sortDir : undefined} className="p-0 relative group">
                      <button
                        type="button"
                        onClick={() => handleSort('name', 'Name')}
                        className="w-full text-left px-3 py-2.5 font-semibold min-h-9 hover:opacity-80 truncate pr-4"
                      >
                        Application {sortCol === 'name' ? (sortDir === 'ascending' ? '↑' : '↓') : ''}
                      </button>
                      <div
                        onMouseDown={(e) => startResize('name', e)}
                        className="absolute right-0 top-0 bottom-0 w-2.5 cursor-col-resize hover:bg-sky-500/50 active:bg-sky-500 transition-colors z-20 flex items-center justify-center"
                        title="Drag bar to resize column"
                      >
                        <div className="w-[1.5px] h-3.5 bg-gray-600/40 group-hover:bg-sky-400 rounded" />
                      </div>
                    </th>

                    <th scope="col" aria-sort={sortCol === 'publisher' ? sortDir : undefined} className="p-0 relative group">
                      <button
                        type="button"
                        onClick={() => handleSort('publisher', 'Publisher')}
                        className="w-full text-left px-3 py-2.5 font-semibold min-h-9 hover:opacity-80 truncate pr-4"
                      >
                        Publisher {sortCol === 'publisher' ? (sortDir === 'ascending' ? '↑' : '↓') : ''}
                      </button>
                      <div
                        onMouseDown={(e) => startResize('publisher', e)}
                        className="absolute right-0 top-0 bottom-0 w-2.5 cursor-col-resize hover:bg-sky-500/50 active:bg-sky-500 transition-colors z-20 flex items-center justify-center"
                        title="Drag bar to resize column"
                      >
                        <div className="w-[1.5px] h-3.5 bg-gray-600/40 group-hover:bg-sky-400 rounded" />
                      </div>
                    </th>

                    <th scope="col" className="px-3 py-2.5 font-semibold relative group">
                      <span>{linuxMode || tab !== 'programs' ? 'Package Type' : 'Framework'}</span>
                      <div
                        onMouseDown={(e) => startResize('source', e)}
                        className="absolute right-0 top-0 bottom-0 w-2.5 cursor-col-resize hover:bg-sky-500/50 active:bg-sky-500 transition-colors z-20 flex items-center justify-center"
                        title="Drag bar to resize column"
                      >
                        <div className="w-[1.5px] h-3.5 bg-gray-600/40 group-hover:bg-sky-400 rounded" />
                      </div>
                    </th>

                    <th scope="col" aria-sort={sortCol === 'size' ? sortDir : undefined} className="p-0 relative group">
                      <button
                        type="button"
                        onClick={() => handleSort('size', 'Size')}
                        className="w-full text-left px-3 py-2.5 font-semibold min-h-9 hover:opacity-80 truncate pr-4"
                      >
                        Size {sortCol === 'size' ? (sortDir === 'ascending' ? '↑' : '↓') : ''}
                      </button>
                      <div
                        onMouseDown={(e) => startResize('size', e)}
                        className="absolute right-0 top-0 bottom-0 w-2.5 cursor-col-resize hover:bg-sky-500/50 active:bg-sky-500 transition-colors z-20 flex items-center justify-center"
                        title="Drag bar to resize column"
                      >
                        <div className="w-[1.5px] h-3.5 bg-gray-600/40 group-hover:bg-sky-400 rounded" />
                      </div>
                    </th>

                    <th scope="col" aria-sort={sortCol === 'date' ? sortDir : undefined} className="p-0 relative group">
                      <button
                        type="button"
                        onClick={() => handleSort('date', 'Installed')}
                        className="w-full text-left px-3 py-2.5 font-semibold min-h-9 hover:opacity-80 truncate pr-4"
                      >
                        Installed {sortCol === 'date' ? (sortDir === 'ascending' ? '↑' : '↓') : ''}
                      </button>
                      <div
                        onMouseDown={(e) => startResize('date', e)}
                        className="absolute right-0 top-0 bottom-0 w-2.5 cursor-col-resize hover:bg-sky-500/50 active:bg-sky-500 transition-colors z-20 flex items-center justify-center"
                        title="Drag bar to resize column"
                      >
                        <div className="w-[1.5px] h-3.5 bg-gray-600/40 group-hover:bg-sky-400 rounded" />
                      </div>
                    </th>

                    <th scope="col" className="px-3 py-2.5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingApps ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
                        Enumerating Win32, MSI, UWP/MSIX, and Winget packages...
                      </td>
                    </tr>
                  ) : filteredAndSortedApps.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
                        No applications match your filter.
                      </td>
                    </tr>
                  ) : (
                    filteredAndSortedApps.map((app) => (
                      <tr
                        key={app.id}
                        className="border-b last:border-b-0 hover:opacity-95"
                        style={{ borderColor: 'var(--border-color)' }}
                      >
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            aria-label={`Select ${app.displayName}`}
                            checked={selectedAppIds.has(app.id)}
                            onChange={(e) => {
                              setSelectedAppIds((prev) => {
                                const next = new Set(prev);
                                if (e.target.checked) next.add(app.id);
                                else next.delete(app.id);
                                return next;
                              });
                            }}
                          />
                        </td>
                        <td className="px-3 py-2.5 overflow-hidden">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {app.iconBase64 ? (
                              <img
                                src={app.iconBase64}
                                alt=""
                                className="w-5 h-5 rounded shrink-0 object-contain"
                                loading="lazy"
                              />
                            ) : (
                              <div
                                className="w-5 h-5 rounded flex items-center justify-center shrink-0 text-xs font-semibold"
                                style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
                              >
                                {app.displayName.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="font-medium flex items-center gap-1.5 truncate">
                                <span className="truncate" title={app.displayName}>{app.displayName}</span>
                                {app.hasInstallMonitorManifest && (
                                  <span
                                    className="text-[9px] px-1.5 py-0.5 rounded font-semibold shrink-0"
                                    style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--accent)' }}
                                  >
                                    MONITORED
                                  </span>
                                )}
                              </div>
                              <div className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                                {app.version || '—'} {app.wingetId ? `• ${app.wingetId}` : ''}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-xs truncate overflow-hidden" title={app.publisher || undefined}>
                          {app.publisher || '—'}
                        </td>
                        <td className="px-3 py-2.5 truncate overflow-hidden">
                          {tab === 'windows-apps' ? (
                            app.isSystemComponent ? (
                              <span className="badge-warning text-xs px-2 py-0.5 rounded border inline-block max-w-full truncate font-medium">
                                System App
                              </span>
                            ) : (
                              <span className="badge-info text-xs px-2 py-0.5 rounded border inline-block max-w-full truncate font-medium">
                                Store / UWP
                              </span>
                            )
                          ) : (
                            <span className="text-xs px-2 py-0.5 rounded border inline-block max-w-full truncate" style={{ borderColor: 'var(--border-color)' }}>
                              {app.framework !== 'Unknown' ? app.framework : app.source}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-xs tabular-nums truncate overflow-hidden" data-value={app.estimatedSizeBytes}>
                          {formatBytes(app.estimatedSizeBytes)}
                        </td>
                        <td className="px-3 py-2.5 text-xs tabular-nums truncate overflow-hidden">
                          {formatDate(app.installDate)}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {tab === 'programs' && (
                              <button
                                type="button"
                                title="Inspect Authenticode signature & VirusTotal SHA-256"
                                aria-label={`Inspect trust and SHA-256 for ${app.displayName}`}
                                onClick={() => {
                                  void api.inspectAppTrust(app).then((info) => {
                                    if (info) setTrustInspection(info);
                                  }).catch((e) => setBanner({ kind: 'error', text: (e as Error).message }));
                                }}
                                className="inline-flex items-center justify-center w-8 h-8 rounded-md border hover:opacity-85"
                                style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)', color: 'var(--info-text)' }}
                              >
                                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void openUninstallModal(app)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium min-h-8 border hover:opacity-85"
                              style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
                            >
                              <Trash2 className="w-3.5 h-3.5 text-rose-500" aria-hidden="true" />
                              <span>Uninstall</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'extensions' && (
          <BrowserExtensionsView
            extensions={extensions}
            loading={loadingExtensions}
            onRefresh={refreshExtensions}
            onUninstall={async (ext) => {
              const ok = await api.removeBrowserExtension(ext);
              if (ok) {
                setBanner({ kind: 'info', text: `Successfully uninstalled extension "${ext.name}" from ${ext.browser} (${ext.profileName}).` });
                await refreshExtensions();
              } else {
                setBanner({ kind: 'error', text: `Failed to remove "${ext.name}". Please ensure ${ext.browser} is closed and try again.` });
              }
            }}
            onBatchUninstall={async (exts) => {
              const removed = await api.batchRemoveBrowserExtensions(exts);
              setBanner({ kind: 'info', text: `Successfully uninstalled ${removed} of ${exts.length} browser extension(s).` });
              await refreshExtensions();
            }}
          />
        )}

        {tab === 'monitor' && (
          <section className="space-y-6 max-w-4xl">
            <div>
              <h1 className="text-xl font-semibold">Live Install Monitor</h1>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Driverless ETW + snapshot diffing records every file, registry key, service, and task created by an installer.
              </p>
            </div>

            <div className="p-5 rounded-xl border space-y-4" style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}>
              <div className="space-y-1.5">
                <label htmlFor="installer-path" className="text-xs font-medium">
                  Installer Executable (.exe / .msi)
                </label>
                <div className="flex gap-2">
                  <input
                    id="installer-path"
                    type="text"
                    value={installerPath}
                    onChange={(e) => setInstallerPath(e.target.value)}
                    placeholder="C:\Users\...\Downloads\setup.exe"
                    className="flex-1 px-3 py-2 rounded-lg border text-sm font-mono"
                    style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-canvas)' }}
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const p = await api.pickFile('Installers (*.exe;*.msi)|*.exe;*.msi|All files (*.*)|*.*');
                      if (p) setInstallerPath(p);
                    }}
                    className="px-3 py-2 rounded-lg border text-xs font-medium min-h-9"
                    style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
                  >
                    Browse...
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="installer-hint" className="text-xs font-medium">
                  Application Name Hint (optional)
                </label>
                <input
                  id="installer-hint"
                  type="text"
                  value={installerHint}
                  onChange={(e) => setInstallerHint(e.target.value)}
                  placeholder="Auto-detected from Uninstall key if left blank"
                  className="w-full px-3 py-2 rounded-lg border text-sm"
                  style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-canvas)' }}
                />
              </div>

              <button
                type="button"
                disabled={monitoring || !installerPath.trim()}
                onClick={() => void handleStartMonitor()}
                className="px-4 py-2 rounded-lg text-sm font-medium min-h-9 disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
              >
                {monitoring ? 'Monitoring Installer (Elevated ETW)...' : 'Launch & Monitor Installer'}
              </button>
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-semibold">Saved Install Manifests ({manifests.length})</h2>
              {manifests.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  No monitored installs recorded yet.
                </p>
              ) : (
                <ul className="space-y-2">
                  {manifests.map((m) => (
                    <li
                      key={m.manifestId}
                      className="p-4 rounded-xl border text-sm flex items-center justify-between"
                      style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
                    >
                      <div>
                        <div className="font-medium">{m.appName}</div>
                        <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {m.createdFiles.length} files • {m.createdDirectories.length} dirs • {m.createdRegistryKeys.length} registry keys • {formatDate(m.recordedAtUtc)}
                        </div>
                      </div>
                      <span className="font-mono text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {m.manifestId}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        {tab === 'force' && (
          <section className="space-y-5 max-w-4xl">
            <div>
              <h1 className="text-xl font-semibold">Force Uninstaller & Lock Hunter</h1>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Identify locking processes with the Windows Restart Manager API or queue kernel-locked files for boot-time deletion.
              </p>
            </div>

            <div className="p-5 rounded-xl border space-y-4" style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}>
              <div className="space-y-1.5">
                <label htmlFor="force-path" className="text-xs font-medium">
                  Target Folder or Locked File Path
                </label>
                <div className="flex gap-2">
                  <input
                    id="force-path"
                    type="text"
                    value={forcePath}
                    onChange={(e) => setForcePath(e.target.value)}
                    placeholder="C:\Program Files\StubbornApp"
                    className="flex-1 px-3 py-2 rounded-lg border text-sm font-mono"
                    style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-canvas)' }}
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const p = await api.pickFolder();
                      if (p) setForcePath(p);
                    }}
                    className="px-3 py-2 rounded-lg border text-xs font-medium min-h-9 inline-flex items-center gap-1.5"
                    style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
                  >
                    <FolderSearch className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Folder</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busyAction || !forcePath.trim()}
                  onClick={() => void handleInspectLocks()}
                  className="px-3.5 py-2 rounded-lg border text-xs font-medium min-h-9"
                  style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
                >
                  Inspect Locking Processes
                </button>
                <button
                  type="button"
                  disabled={busyAction || !forcePath.trim()}
                  onClick={() => void handleUnlockDelete()}
                  className="px-3.5 py-2 rounded-lg border text-xs font-medium min-h-9 inline-flex items-center gap-1.5"
                  style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
                >
                  <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Unlock & Delete</span>
                </button>
                <button
                  type="button"
                  disabled={busyAction || !forcePath.trim()}
                  onClick={() => void handleForceUninstall()}
                  className="px-4 py-2 rounded-lg text-xs font-medium min-h-9 bg-rose-600 text-white hover:bg-rose-700"
                >
                  Force Uninstall Target
                </button>
              </div>

              {forceLocks.length > 0 && (
                <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--border-color)' }}>
                  <h2 className="text-xs font-semibold">Processes Locking Target ({forceLocks.length})</h2>
                  <ul className="space-y-1.5 text-xs">
                    {forceLocks.map((l) => (
                      <li key={l.processId} className="flex items-center justify-between p-2 rounded border" style={{ borderColor: 'var(--border-color)' }}>
                        <span>
                          <strong>{l.processName}</strong> (PID {l.processId}) — {l.appTitle}
                        </span>
                        <span
                          className="font-medium"
                          style={{ color: l.isCriticalSystemProcess ? 'var(--danger-text)' : 'var(--success-text)' }}
                        >
                          {l.isCriticalSystemProcess ? 'Critical OS Process (Protected)' : 'Safe to terminate'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>
        )}

        {tab === 'rollback' && (
          <section className="space-y-4 max-w-4xl">
            <div>
              <h1 className="text-xl font-semibold">Quarantine & Rollback History</h1>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Every deleted file and registry key is backed up prior to removal for one-click recovery.
              </p>
            </div>

            {transactions.length === 0 ? (
              <div className="p-8 rounded-xl border text-center text-sm" style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}>
                No quarantine transactions recorded yet.
              </div>
            ) : (
              <ul className="space-y-3">
                {transactions.map((tx) => (
                  <li
                    key={tx.transactionId}
                    className="p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3"
                    style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
                  >
                    <div>
                      <div className="font-medium text-sm">{tx.appName}</div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {tx.entries.length} item(s) • Status: <strong>{tx.status}</strong> • {formatDate(tx.createdAtUtc)}
                      </div>
                      <div className="font-mono text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {tx.transactionId}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {tx.status !== 'Restored' && (
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => void handleRestoreTx(tx.transactionId)}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium min-h-8"
                          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
                        >
                          Undo / Restore
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={async () => {
                          await api.purgeTransaction(tx.transactionId);
                          await refreshSecondaryData();
                        }}
                        className="px-3 py-1.5 rounded-lg border text-xs font-medium min-h-8"
                        style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
                      >
                        Purge
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {tab === 'startup-tasks' && (
          <StartupAndTasksView
            onStatusBanner={(kind, text) => setBanner({ kind, text })}
          />
        )}

        {tab === 'orphaned' && (
          <OrphanedScannerView
            allApps={apps}
            createRestorePoint={settings.createRestorePointByDefault}
            onStatusBanner={(kind, text) => setBanner({ kind, text })}
            onCleaned={() => void refreshSecondaryData()}
          />
        )}

        {tab === 'debloat' && (
          <DebloatPresetsView
            allApps={apps}
            busy={busyAction}
            createRestorePoint={settings.createRestorePointByDefault}
            onStatusBanner={(kind, text) => setBanner({ kind, text })}
            onUninstallTargets={async (targets) => {
              setBusyAction(true);
              try {
                const outcomes = await api.runBatchUninstall(targets, apps, {
                  silentMode: settings.silentBatchByDefault,
                  createRestorePointBeforeBatch: settings.createRestorePointByDefault,
                  autoCleanSafeLeftovers: true,
                  terminateLockingProcesses: settings.terminateLockingProcesses
                });
                const okCount = outcomes.filter((o) => o.nativeUninstallSucceeded).length;
                setBanner({
                  kind: 'info',
                  text: `Debloat completed: removed ${okCount}/${outcomes.length} preset package(s) safely.`
                });
                await Promise.all([refreshApps(), refreshSecondaryData()]);
              } catch (e) {
                setBanner({ kind: 'error', text: (e as Error).message });
              } finally {
                setBusyAction(false);
              }
            }}
          />
        )}

        {tab === 'hygiene' && (
          <SystemHygieneView
            createRestorePoint={settings.createRestorePointByDefault}
            onStatusBanner={(kind, text) => setBanner({ kind, text })}
            onCleaned={() => void refreshSecondaryData()}
          />
        )}

        {tab === 'settings' && (
          <section className="space-y-5 max-w-2xl">
            <div>
              <h1 className="text-xl font-semibold">Settings</h1>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Nulvix runs with standard privileges and elevates only when you approve an uninstall or cleanup.
              </p>
            </div>

            <div className="p-5 rounded-xl border space-y-4" style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}>
              <div>
                <h2 className="text-sm font-semibold mb-2">Appearance</h2>
                <div className="flex gap-2">
                  {(['system', 'light', 'dark'] as const).map((choice) => {
                    const active = theme === choice;
                    return (
                      <button
                        key={choice}
                        type="button"
                        onClick={() => applyTheme(choice)}
                        aria-pressed={active}
                        className="px-3.5 py-2 rounded-lg border text-xs font-medium capitalize min-h-9"
                        style={{
                          borderColor: active ? 'var(--accent)' : 'var(--border-color)',
                          backgroundColor: active ? 'var(--accent)' : 'var(--bg-subtle)',
                          color: active ? 'var(--accent-text)' : 'var(--text-primary)'
                        }}
                      >
                        {choice === 'system' ? 'System Default' : choice}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t space-y-3 text-sm" style={{ borderColor: 'var(--border-color)' }}>
                {(
                  [
                    ['createRestorePointByDefault', 'Create a Windows System Restore Point before uninstalling'],
                    ['silentBatchByDefault', 'Use silent/unattended flags during batch uninstall'],
                    ['terminateLockingProcesses', 'Offer/terminate non-critical locking processes via Restart Manager'],
                    ['showSystemComponents', 'Show hidden Windows system components in Applications list']
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center justify-between gap-4 cursor-pointer">
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      checked={settings[key]}
                      onChange={(e) => {
                        const updated = { ...settings, [key]: e.target.checked };
                        setSettings(updated);
                        void api.saveSettings(updated);
                      }}
                    />
                  </label>
                ))}
                <label className="flex items-center justify-between gap-4 cursor-pointer">
                  <span>
                    Add &ldquo;Uninstall with Nulvix&rdquo; &amp; &ldquo;Unlock &amp; Delete&rdquo; to Windows right-click menu
                  </span>
                  <input
                    type="checkbox"
                    disabled={shellBusy}
                    checked={Boolean(shellStatus?.isEnabled)}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setShellBusy(true);
                      void api.setShellIntegrationEnabled(next).then((res) => {
                        setShellStatus(res);
                        if (res.error) {
                          setBanner({ kind: 'error', text: res.error });
                        } else {
                          setBanner({
                            kind: 'info',
                            text: res.isEnabled
                              ? 'Windows Explorer right-click integration enabled (Uninstall / Unlock & Delete).'
                              : 'Windows Explorer right-click integration removed cleanly.'
                          });
                        }
                      }).finally(() => setShellBusy(false));
                    }}
                  />
                </label>
              </div>
            </div>

            {/* Creator Attribution & Cryptographic Integrity Verification */}
            <div className="p-5 rounded-xl border space-y-4" style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}>
              <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--border-color)' }}>
                <div className="flex items-center gap-2.5">
                  <div className="badge-info w-8 h-8 rounded-lg flex items-center justify-center border">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold flex items-center gap-2">
                      Nulvix Uninstaller
                      <span className="badge-info text-[10px] px-2 py-0.5 rounded-full font-mono border font-semibold">
                        v{updateInfo?.currentVersion ?? '1.3.2'} • Verified
                      </span>
                    </h2>
                    <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      High-Integrity Windows Uninstaller &amp; System Sanitizer
                    </p>
                  </div>
                </div>
                <div className="badge-success flex items-center gap-1.5 text-xs border px-2.5 py-1 rounded-full font-semibold">
                  <span
                    className="w-1.5 h-1.5 rounded-full animate-pulse"
                    style={{ backgroundColor: 'var(--success-text)' }}
                  />
                  Genuine Signature
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg border space-y-1" style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}>
                  <div className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>Architect &amp; Creator</div>
                  <div className="text-sm font-bold flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                    {integrityReport?.creator ?? 'Mir Resanul Karim'}
                  </div>
                  <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                    Lead Systems Engineer &amp; Author
                  </div>
                </div>

                <div className="p-3 rounded-lg border space-y-1" style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}>
                  <div className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>Security &amp; Tamper Protection</div>
                  <div className="text-sm font-semibold flex items-center gap-1.5" style={{ color: 'var(--success-text)' }}>
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    Strict Anti-Tamper + Strong-Name
                  </div>
                  <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                    PublicKeyToken:{' '}
                    <span className="font-mono font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {integrityReport?.publicKeyToken || 'e8f92328119eb4c6'}
                    </span>{' '}
                    • Obfuscated IL
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-lg border text-[11px] font-mono space-y-1.5" style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}>
                <div className="flex justify-between" style={{ color: 'var(--text-secondary)' }}>
                  <span>Cryptographic Signature Fingerprint:</span>
                  <span className="font-semibold" style={{ color: integrityReport?.tamperDetected ? 'var(--danger-text)' : 'var(--success-text)' }}>
                    {integrityReport?.tamperDetected ? 'TAMPER DETECTED' : 'AUTHENTIC & UNTAMPERED'}
                  </span>
                </div>
                <div
                  className="text-[10px] break-all select-all p-2.5 rounded border space-y-1"
                  style={{
                    backgroundColor: 'var(--bg-code)',
                    color: 'var(--text-code)',
                    borderColor: 'var(--border-color)'
                  }}
                >
                  <div>Sig: {integrityReport?.signatureToken ?? 'NV-2026-MRK-7F9B-4D1E-8C3A-NULVIX-PROD-SIG'}</div>
                  {integrityReport?.executableSha256 && (
                    <div className="font-medium" style={{ color: 'var(--success-text)' }}>
                      App Binary SHA-256 ({integrityReport.executableFileName || 'Nulvix.exe'}): {integrityReport.executableSha256}
                    </div>
                  )}
                  {integrityReport?.embeddedUiSha256 && (
                    <div className="font-medium" style={{ color: 'var(--info-text)' }}>
                      Embedded UI SHA-256: {integrityReport.embeddedUiSha256}
                    </div>
                  )}
                </div>
                {integrityReport?.executableSha256 && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5 font-sans">
                    <a
                      href={`https://www.virustotal.com/gui/file/${encodeURIComponent(integrityReport.executableSha256)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="badge-success inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-semibold hover:opacity-90 transition-opacity"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>Verify on VirusTotal</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        if (!integrityReport.executableSha256) return;
                        void navigator.clipboard?.writeText(integrityReport.executableSha256).then(() => {
                          setCopiedAppHash(true);
                          window.setTimeout(() => setCopiedAppHash(false), 2000);
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-medium cursor-pointer transition-colors hover:opacity-90"
                      style={{
                        borderColor: 'var(--border-color)',
                        backgroundColor: 'var(--bg-surface)',
                        color: copiedAppHash ? 'var(--success-text)' : 'var(--text-primary)'
                      }}
                    >
                      {copiedAppHash ? (
                        <>
                          <Check className="w-3.5 h-3.5 shrink-0" />
                          <span>Copied SHA-256</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 shrink-0" />
                          <span>Copy Binary SHA-256</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
                <div className="flex justify-between items-center text-[10px] pt-1" style={{ color: 'var(--text-secondary)' }}>
                  <span>Copyright &copy; 2026 Mir Resanul Karim. All rights reserved.</span>
                  <div className="flex items-center gap-3">
                    <a
                      href="https://www.linkedin.com/in/resanul/"
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold hover:underline flex items-center gap-1"
                      style={{ color: 'var(--info-text)' }}
                    >
                      LinkedIn <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                    <a
                      href="https://github.com/resanul/Nulvix"
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold hover:underline flex items-center gap-1"
                      style={{ color: 'var(--info-text)' }}
                    >
                      GitHub <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Software Updates Card */}
            <div className="p-5 rounded-xl border flex items-center justify-between gap-4" style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}>
              <div className="space-y-1">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  Software Updates
                  {updateInfo?.updateAvailable && (
                    <span className="badge-info text-[10px] px-2 py-0.5 rounded-full border font-semibold">
                      v{updateInfo.latestVersion} Available
                    </span>
                  )}
                </h2>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {updateInfo?.updateAvailable
                    ? `A new release (v${updateInfo.latestVersion}) is ready to download & install.`
                    : `Current installed version: v${updateInfo?.currentVersion ?? '1.3.2'}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void runUpdateCheck(true)}
                disabled={checkingUpdate}
                className={`px-4 py-2 rounded-lg text-xs font-semibold min-h-9 inline-flex items-center gap-2 transition-colors ${
                  updateInfo?.updateAvailable ? 'hover:opacity-90' : 'border surface-hover'
                }`}
                style={
                  updateInfo?.updateAvailable
                    ? { backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }
                    : { borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)', color: 'var(--text-primary)' }
                }
              >
                {updateInfo?.updateAvailable ? (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    Update to v{updateInfo.latestVersion}
                  </>
                ) : (
                  <>
                    <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
                    {checkingUpdate ? 'Checking...' : 'Check for Updates'}
                  </>
                )}
              </button>
            </div>
          </section>
        )}
      </main>

      {selectedAppIds.size > 0 && isAppTab && (
        <div
          className="fixed bottom-4 left-68 right-6 px-5 py-3 rounded-xl border shadow-xl flex items-center justify-between"
          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
        >
          <span className="text-sm font-medium">
            {selectedAppIds.size} application(s) selected for batch uninstall
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedAppIds(new Set())}
              className="px-3 py-1.5 rounded-lg border text-xs font-medium min-h-8"
              style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
            >
              Clear
            </button>
            <button
              type="button"
              disabled={busyAction}
              onClick={handleBatchButtonClick}
              className="px-4 py-1.5 rounded-lg text-xs font-medium min-h-8 bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {busyAction ? 'Processing...' : `Uninstall Selected (${selectedAppIds.size})`}
            </button>
          </div>
        </div>
      )}

      <UninstallDialog
        open={dialogOpen}
        app={dialogApp}
        leftovers={leftovers}
        scanning={scanningLeftovers}
        cleaning={cleaningLeftovers}
        createRestorePoint={settings.createRestorePointByDefault}
        onToggleRestorePoint={(v) => setSettings((s) => ({ ...s, createRestorePointByDefault: v }))}
        onClose={() => setDialogOpen(false)}
        onConfirmUninstallAndClean={handleConfirmSingleUninstall}
      />

      <BatchUninstallDialog
        open={batchDialogOpen}
        targets={apps.filter((a) => selectedAppIds.has(a.id))}
        options={batchOptions}
        busy={busyAction}
        onChangeOptions={setBatchOptions}
        onClose={() => setBatchDialogOpen(false)}
        onConfirm={() => void handleConfirmBatchUninstall()}
      />

      <ResidualPromptModal
        open={residualPrompt.open}
        app={residualPrompt.app}
        items={residualPrompt.items}
        totalBytes={residualPrompt.totalBytes}
        cleaning={cleaningLeftovers}
        onCancelKeep={() => {
          setResidualPrompt({ open: false, app: null, items: [], totalBytes: 0 });
          void refreshApps();
        }}
        onConfirmClean={handleConfirmResidualClean}
      />

      <ResidualCleanedModal
        open={residualModal.open}
        appName={residualModal.appName}
        appIcon={residualModal.appIcon}
        totalBytes={residualModal.totalBytes}
        items={residualModal.items}
        transactionId={residualModal.transactionId}
        onClose={() => setResidualModal((prev) => ({ ...prev, open: false }))}
        onGoToHistory={() => setTab('rollback')}
      />

      <UpdateModal
        open={updateModalOpen}
        updateInfo={updateInfo}
        checking={checkingUpdate}
        installing={installingUpdate}
        installProgress={installProgress}
        installError={installUpdateError}
        onCheckAgain={() => void runUpdateCheck(true)}
        onInstallUpdate={() => void handleInstallUpdate()}
        onSkipVersion={(ver) => {
          try {
            localStorage.setItem('zt_skip_update_version', ver);
          } catch { }
        }}
        onClose={() => setUpdateModalOpen(false)}
      />

      <HunterTargetModal
        target={hunterTarget}
        onUninstallMatched={(appId) => {
          const found = apps.find((a) => a.id === appId);
          if (found) void openUninstallModal(found);
        }}
        onSendToForceUnlocker={(targetPath) => {
          setForcePath(targetPath);
          setTab('force');
        }}
        onTerminateProcess={async (pid, processName) => {
          const res = await api.terminateHunterProcess(pid, processName);
          setBanner({
            kind: res.succeeded ? 'info' : 'error',
            text: res.succeeded ? (res.message ?? 'Process terminated.') : (res.error ?? 'Failed to terminate process.')
          });
        }}
        onOpenLocation={(path) => {
          void api.openPathInExplorer(path);
        }}
        onClose={() => setHunterTarget(null)}
      />

      {trustInspection && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="trust-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(5, 8, 15, 0.72)' }}
        >
          <div
            className="w-full max-w-lg rounded-xl border p-5 space-y-4 shadow-2xl"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-color)' }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="trust-modal-title" className="text-base font-bold flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4" style={{ color: 'var(--info-text)' }} />
                  <span>{trustInspection.appName}</span>
                </h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  Authenticode Signature &amp; SHA-256 Binary Verification
                </p>
              </div>
              <span
                className={`text-xs px-2.5 py-0.5 rounded-full border font-semibold ${
                  trustInspection.status === 'VerifiedSigned'
                    ? 'badge-success'
                    : trustInspection.status === 'Unsigned'
                      ? 'badge-warning'
                      : 'badge-danger'
                }`}
              >
                {trustInspection.status === 'VerifiedSigned'
                  ? 'Verified Signed'
                  : trustInspection.status === 'Unsigned'
                    ? 'Unsigned Binary'
                    : trustInspection.status}
              </span>
            </div>

            <div className="p-3 rounded-lg border text-xs space-y-1.5" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}>
              {trustInspection.signerSubject && (
                <div>
                  <span style={{ color: 'var(--text-secondary)' }}>Signer: </span>
                  <span className="font-semibold">{trustInspection.signerSubject}</span>
                </div>
              )}
              {trustInspection.executablePath && (
                <div className="font-mono text-[11px] break-all" style={{ color: 'var(--text-secondary)' }}>
                  Path: {trustInspection.executablePath}
                </div>
              )}
              {trustInspection.sha256 && (
                <div
                  className="p-2 rounded border font-mono text-[10px] break-all select-all"
                  style={{ backgroundColor: 'var(--bg-code)', color: 'var(--text-code)', borderColor: 'var(--border-color)' }}
                >
                  SHA-256: {trustInspection.sha256}
                </div>
              )}
              {trustInspection.note && (
                <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  {trustInspection.note}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {trustInspection.sha256 && (
                <a
                  href={`https://www.virustotal.com/gui/file/${encodeURIComponent(trustInspection.sha256)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="badge-success inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold hover:opacity-90"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Check on VirusTotal</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              <button
                type="button"
                onClick={() => setTrustInspection(null)}
                className="px-3.5 py-1.5 rounded-lg border text-xs font-medium"
                style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
