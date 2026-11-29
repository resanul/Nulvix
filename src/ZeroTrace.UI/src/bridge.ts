import type {
  AppSettings,
  AppUninstallOutcome,
  BrowserExtension,
  InstalledApp,
  LeftoverItem,
  LockingProcessInfo,
  RollbackTransaction,
  UninstallManifest,
  UnlockAndDeleteResult
} from './types';

interface PendingCall {
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
}

interface HostBridge {
  postMessage: (msg: string) => void;
  addEventListener: (event: string, listener: (ev: MessageEvent) => void) => void;
}

declare global {
  interface Window {
    chrome?: {
      webview?: HostBridge;
    };
  }
}

const pending = new Map<string, PendingCall>();
type EventListener = (data: unknown) => void;
const eventListeners = new Map<string, Set<EventListener>>();
let listenerAttached = false;

export function onHostEvent<T = unknown>(event: string, listener: (data: T) => void) {
  ensureListener();
  if (!eventListeners.has(event)) eventListeners.set(event, new Set());
  eventListeners.get(event)!.add(listener as EventListener);
  return () => { eventListeners.get(event)?.delete(listener as EventListener); };
}

function ensureListener() {
  if (listenerAttached || !window.chrome?.webview) return;
  listenerAttached = true;
  window.chrome.webview.addEventListener('message', (event: MessageEvent) => {
    try {
      const msg = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
      if (msg?.event) {
        eventListeners.get(msg.event)?.forEach((fn) => fn(msg.data));
        return;
      }
      if (!msg?.id || !pending.has(msg.id)) return;
      const entry = pending.get(msg.id)!;
      pending.delete(msg.id);
      if (msg.ok) entry.resolve(msg.result);
      else entry.reject(new Error(msg.error || 'Host error'));
    } catch {
      // ignore malformed bridge message
    }
  });
}

export function hasNativeHost(): boolean {
  return Boolean(window.chrome?.webview);
}

async function invokeHost<T>(method: string, params?: unknown): Promise<T> {
  if (window.chrome?.webview) {
    ensureListener();
    const id = crypto.randomUUID();
    return new Promise<T>((resolve, reject) => {
      pending.set(id, {
        resolve: (v) => resolve(v as T),
        reject
      });
      window.chrome!.webview!.postMessage(JSON.stringify({ id, method, params }));
    });
  }

  // Fallback preview data when running Vite dev server outside WebView2
  return mockPreviewHandler<T>(method, params);
}

const mockApps: InstalledApp[] = [
  {
    id: 'Win32Registry64:DemoStudio',
    displayName: 'Demo Studio Pro',
    publisher: 'Acme Software',
    version: '4.2.1',
    source: 'Win32Registry64',
    framework: 'InnoSetup',
    installLocation: 'C:\\Program Files\\Acme Software\\Demo Studio',
    estimatedSizeBytes: 845_000_000,
    installDate: new Date(Date.now() - 4 * 86400_000).toISOString(),
    lastUsedDate: new Date(Date.now() - 1 * 86400_000).toISOString(),
    isSystemComponent: false,
    isWindowsStoreApp: false,
    hasInstallMonitorManifest: true,
    supportsSilentUninstall: true
  },
  {
    id: 'Appx:Microsoft.ScreenSketch',
    displayName: 'Snipping Tool',
    publisher: 'Microsoft Corporation',
    version: '11.2409.25.0',
    source: 'AppxUwp',
    framework: 'Appx',
    installLocation: 'C:\\Program Files\\WindowsApps\\Microsoft.ScreenSketch',
    estimatedSizeBytes: 62_400_000,
    installDate: new Date(Date.now() - 90 * 86400_000).toISOString(),
    lastUsedDate: new Date(Date.now() - 2 * 86400_000).toISOString(),
    isSystemComponent: false,
    isWindowsStoreApp: true,
    hasInstallMonitorManifest: false,
    supportsSilentUninstall: true
  }
];

async function mockPreviewHandler<T>(method: string, params?: unknown): Promise<T> {
  switch (method) {
    case 'getApps':
      return mockApps as T;
    case 'scanLeftovers':
      return [
        {
          id: 'l1',
          kind: 'Directory',
          targetPath: 'C:\\Program Files\\Acme Software\\Demo Studio',
          sizeBytes: 12_400_000,
          confidenceScore: 95,
          risk: 'Safe',
          reason: 'Recorded by Live Install Monitor.',
          fromInstallMonitor: true,
          isSelectedByDefault: true
        },
        {
          id: 'l2',
          kind: 'RegistryKey',
          targetPath: 'HKCU\\SOFTWARE\\Acme Software\\Demo Studio',
          sizeBytes: 0,
          confidenceScore: 88,
          risk: 'Safe',
          reason: 'Matched application registry key.',
          fromInstallMonitor: false,
          isSelectedByDefault: true
        },
        {
          id: 'l3',
          kind: 'Directory',
          targetPath: 'C:\\Users\\User\\AppData\\Roaming\\Acme Software',
          sizeBytes: 420_000,
          confidenceScore: 52,
          risk: 'Review',
          reason: 'Publisher folder may be shared with other Acme Software tools.',
          fromInstallMonitor: false,
          isSelectedByDefault: false
        },
        {
          id: 'l4',
          kind: 'File',
          targetPath: 'C:\\Windows\\System32\\vcruntime140.dll',
          sizeBytes: 110_000,
          confidenceScore: 0,
          risk: 'Protected',
          reason: 'PROTECTED: Inside Windows SystemRoot & Microsoft OS signed.',
          fromInstallMonitor: false,
          isSelectedByDefault: false
        }
      ] as T;
    case 'listManifests':
      return [] as T;
    case 'listTransactions':
      return [] as T;
    case 'findLocks':
      return [] as T;
    case 'pickFile':
    case 'pickFolder':
      return null as T;
    case 'getBrowserExtensions':
      return [
        {
          id: 'cjpalhdlnbpafiamejdnhcphjbkeiagm',
          name: 'uBlock Origin',
          version: '1.58.0',
          browser: 'Google Chrome',
          browserFamily: 'Chromium',
          profileName: 'Default',
          extensionPath: 'C:\\Users\\USER\\AppData\\Local\\Google\\Chrome\\User Data\\Default\\Extensions\\cjpalhdlnbpafiamejdnhcphjbkeiagm',
          sizeBytes: 15420000,
          description: 'An efficient, wide-spectrum content blocker that is easy on CPU and memory.',
          enabled: true,
          iconBase64: null
        },
        {
          id: 'eimadpbcbfnmbkopoojfekhnkhdbieeh',
          name: 'Dark Reader',
          version: '4.9.86',
          browser: 'Microsoft Edge',
          browserFamily: 'Chromium',
          profileName: 'Default',
          extensionPath: 'C:\\Users\\USER\\AppData\\Local\\Microsoft\\Edge\\User Data\\Default\\Extensions\\eimadpbcbfnmbkopoojfekhnkhdbieeh',
          sizeBytes: 8320000,
          description: 'Dark mode for every website. Take care of your eyes, use dark theme for night and daily browsing.',
          enabled: true,
          iconBase64: null
        },
        {
          id: 'nngceckbapebfimnlniiiahkandclblb',
          name: 'Bitwarden - Free Password Manager',
          version: '2024.4.1',
          browser: 'Google Chrome',
          browserFamily: 'Chromium',
          profileName: 'Default',
          extensionPath: 'C:\\Users\\USER\\AppData\\Local\\Google\\Chrome\\User Data\\Default\\Extensions\\nngceckbapebfimnlniiiahkandclblb',
          sizeBytes: 24600000,
          description: 'A secure and free password manager for all of your devices.',
          enabled: true,
          iconBase64: null
        },
        {
          id: 'fmkadmapgofadopljbjfkapdkoienihi',
          name: 'React Developer Tools',
          version: '5.2.0',
          browser: 'Brave Browser',
          browserFamily: 'Chromium',
          profileName: 'Default',
          extensionPath: 'C:\\Users\\USER\\AppData\\Local\\BraveSoftware\\Brave-Browser\\User Data\\Default\\Extensions\\fmkadmapgofadopljbjfkapdkoienihi',
          sizeBytes: 18900000,
          description: 'Adds React debugging tools to the browser developer tools.',
          enabled: true,
          iconBase64: null
        },
        {
          id: 'uBlock0@raymondhill.net',
          name: 'uBlock Origin',
          version: '1.58.0',
          browser: 'Mozilla Firefox',
          browserFamily: 'Firefox',
          profileName: 'default-release',
          extensionPath: 'C:\\Users\\USER\\AppData\\Roaming\\Mozilla\\Firefox\\Profiles\\default-release\\extensions\\uBlock0@raymondhill.net.xpi',
          sizeBytes: 12100000,
          description: 'Finally, an efficient blocker. Easy on CPU and memory.',
          enabled: true,
          iconBase64: null
        }
      ] as T;
    case 'removeBrowserExtension':
      return true as T;
    case 'batchRemoveBrowserExtensions':
      return 1 as T;
    case 'runBatchUninstall': {
      const p = params as { targets: InstalledApp[] };
      return p.targets.map((a) => ({
        appId: a.id,
        appName: a.displayName,
        nativeUninstallSucceeded: true,
        nativeMessage: 'Preview uninstall completed.',
        leftoversFound: 3,
        leftoversCleaned: 2,
        rebootRequired: false,
        transactionId: 'preview-tx',
        warnings: []
      })) as T;
    }
    default:
      return null as T;
  }
}

export const api = {
  getApps: (includeSystemComponents: boolean) =>
    invokeHost<InstalledApp[]>('getApps', { includeSystemComponents }),
  scanLeftovers: (app: InstalledApp, allApps: InstalledApp[]) =>
    invokeHost<LeftoverItem[]>('scanLeftovers', { app, allApps }),
  runBatchUninstall: (
    targets: InstalledApp[],
    allApps: InstalledApp[],
    options: {
      silentMode: boolean;
      createRestorePointBeforeBatch: boolean;
      autoCleanSafeLeftovers: boolean;
      terminateLockingProcesses: boolean;
    }
  ) =>
    invokeHost<AppUninstallOutcome[]>('runBatchUninstall', {
      targets,
      allApps,
      options
    }),
  cleanLeftovers: (
    app: InstalledApp,
    items: LeftoverItem[],
    createRestorePoint: boolean,
    terminateLockingProcesses: boolean
  ) =>
    invokeHost<RollbackTransaction>('cleanLeftovers', {
      app,
      items,
      createRestorePoint,
      terminateLockingProcesses
    }),
  forceUninstall: (
    targetPath: string,
    appName: string,
    allApps: InstalledApp[],
    terminateLockingProcesses: boolean,
    createRestorePoint: boolean
  ) =>
    invokeHost<AppUninstallOutcome>('forceUninstall', {
      targetPath,
      appName,
      allApps,
      terminateLockingProcesses,
      createRestorePoint
    }),
  findLocks: (path: string) => invokeHost<LockingProcessInfo[]>('findLocks', { path }),
  unlockAndDelete: (path: string, terminateLockingProcesses: boolean) =>
    invokeHost<UnlockAndDeleteResult>('unlockAndDelete', {
      path,
      terminateLockingProcesses
    }),
  monitorInstall: (installerPath: string, appNameHint?: string) =>
    invokeHost<UninstallManifest>('monitorInstall', { installerPath, appNameHint }),
  listManifests: () => invokeHost<UninstallManifest[]>('listManifests'),
  listTransactions: () => invokeHost<RollbackTransaction[]>('listTransactions'),
  restoreTransaction: (transactionId: string) =>
    invokeHost<RollbackTransaction>('restoreTransaction', { transactionId }),
  purgeTransaction: (transactionId: string) =>
    invokeHost<boolean>('purgeTransaction', { transactionId }),
  pickFile: (filter?: string) => invokeHost<string | null>('pickFile', { filter }),
  pickFolder: () => invokeHost<string | null>('pickFolder'),
  saveSettings: (settings: AppSettings) => invokeHost<boolean>('saveSettings', settings),
  getBrowserExtensions: () => invokeHost<BrowserExtension[]>('getBrowserExtensions'),
  removeBrowserExtension: (ext: BrowserExtension) =>
    invokeHost<boolean>('removeBrowserExtension', ext),
  batchRemoveBrowserExtensions: (exts: BrowserExtension[]) =>
    invokeHost<number>('batchRemoveBrowserExtensions', exts)
};
