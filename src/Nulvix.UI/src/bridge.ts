import type {
  AppSettings,
  AppUninstallOutcome,
  BinaryTrustInfo,
  BrowserExtension,
  ContextMenuEntry,
  DebloatPresetItem,
  ExportAppListResult,
  HunterTargetInfo,
  InstalledApp,
  IntegrityReport,
  LeftoverItem,
  LockingProcessInfo,
  OrphanedTraceItem,
  RollbackTransaction,
  SafeHygieneItem,
  ScheduledTaskEntry,
  ShellIntegrationStatus,
  ShellLaunchContext,
  StartupEntry,
  SystemHygieneActionResult,
  UninstallManifest,
  UnlockAndDeleteResult,
  UpdateDownloadProgress,
  UpdateInfo,
  UpdateInstallResult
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
  interface External {
    sendMessage?: (msg: string) => void;
    receiveMessage?: (listener: (msg: string) => void) => void;
  }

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

function handleIncomingMessage(rawData: unknown) {
  try {
    const msg = typeof rawData === 'string' ? JSON.parse(rawData) : rawData;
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
}

function ensureListener() {
  if (listenerAttached) return;

  if (window.chrome?.webview) {
    listenerAttached = true;
    window.chrome.webview.addEventListener('message', (event: MessageEvent) => {
      handleIncomingMessage(event.data);
    });
    return;
  }

  if (window.external?.receiveMessage) {
    listenerAttached = true;
    window.external.receiveMessage((msg: string) => {
      handleIncomingMessage(msg);
    });
  }
}

export function hasNativeHost(): boolean {
  return Boolean(window.chrome?.webview || window.external?.sendMessage);
}

export function isLinuxHost(): boolean {
  return Boolean(typeof window !== 'undefined' && !window.chrome?.webview && window.external?.sendMessage);
}

async function invokeHost<T>(method: string, params?: unknown): Promise<T> {
  if (window.chrome?.webview || window.external?.sendMessage) {
    ensureListener();
    const id = crypto.randomUUID();
    const payload = JSON.stringify({ id, method, params });
    return new Promise<T>((resolve, reject) => {
      pending.set(id, {
        resolve: (v) => resolve(v as T),
        reject
      });
      if (window.chrome?.webview) {
        window.chrome.webview.postMessage(payload);
      } else {
        window.external!.sendMessage!(payload);
      }
    });
  }

  // Fallback preview data when running Vite dev server outside native host
  return mockPreviewHandler<T>(method, params);
}

export const mockApps: InstalledApp[] = [
  {
    id: 'Win32Registry64:VSCode',
    displayName: 'Visual Studio Code',
    publisher: 'Microsoft Corporation',
    version: '1.89.1',
    source: 'Win32Registry64',
    framework: 'InnoSetup',
    installLocation: 'C:\\Users\\User\\AppData\\Local\\Programs\\Microsoft VS Code',
    estimatedSizeBytes: 412_000_000,
    installDate: new Date(Date.now() - 14 * 86400_000).toISOString(),
    lastUsedDate: new Date(Date.now() - 1 * 86400_000).toISOString(),
    isSystemComponent: false,
    isWindowsStoreApp: false,
    hasInstallMonitorManifest: true,
    supportsSilentUninstall: true
  },
  {
    id: 'Win32Registry64:Git',
    displayName: 'Git',
    publisher: 'The Git Development Community',
    version: '2.44.0',
    source: 'Win32Registry64',
    framework: 'InnoSetup',
    installLocation: 'C:\\Program Files\\Git',
    estimatedSizeBytes: 325_000_000,
    installDate: new Date(Date.now() - 30 * 86400_000).toISOString(),
    lastUsedDate: new Date(Date.now() - 1 * 86400_000).toISOString(),
    isSystemComponent: false,
    isWindowsStoreApp: false,
    hasInstallMonitorManifest: false,
    supportsSilentUninstall: true
  },
  {
    id: 'Win32Registry64:Blender',
    displayName: 'Blender 4.1',
    publisher: 'Blender Foundation',
    version: '4.1.1',
    source: 'MsiProduct',
    framework: 'Msi',
    installLocation: 'C:\\Program Files\\Blender Foundation\\Blender 4.1',
    estimatedSizeBytes: 1_280_000_000,
    installDate: new Date(Date.now() - 5 * 86400_000).toISOString(),
    lastUsedDate: new Date(Date.now() - 2 * 86400_000).toISOString(),
    isSystemComponent: false,
    isWindowsStoreApp: false,
    hasInstallMonitorManifest: true,
    supportsSilentUninstall: true
  },
  {
    id: 'Win32Registry64:OBSStudio',
    displayName: 'OBS Studio',
    publisher: 'OBS Project',
    version: '30.1.2',
    source: 'Win32Registry64',
    framework: 'Nsis',
    installLocation: 'C:\\Program Files\\obs-studio',
    estimatedSizeBytes: 490_000_000,
    installDate: new Date(Date.now() - 45 * 86400_000).toISOString(),
    lastUsedDate: new Date(Date.now() - 3 * 86400_000).toISOString(),
    isSystemComponent: false,
    isWindowsStoreApp: false,
    hasInstallMonitorManifest: false,
    supportsSilentUninstall: true
  },
  {
    id: 'Win32Registry64:Discord',
    displayName: 'Discord',
    publisher: 'Discord Inc.',
    version: '1.0.9142',
    source: 'Win32Registry32',
    framework: 'InnoSetup',
    installLocation: 'C:\\Users\\User\\AppData\\Local\\Discord',
    estimatedSizeBytes: 280_000_000,
    installDate: new Date(Date.now() - 60 * 86400_000).toISOString(),
    lastUsedDate: new Date(Date.now() - 1 * 86400_000).toISOString(),
    isSystemComponent: false,
    isWindowsStoreApp: false,
    hasInstallMonitorManifest: false,
    supportsSilentUninstall: true
  },
  {
    id: 'Win32Registry64:VLC',
    displayName: 'VLC media player',
    publisher: 'VideoLAN',
    version: '3.0.20',
    source: 'Win32Registry64',
    framework: 'Nsis',
    installLocation: 'C:\\Program Files\\VideoLAN\\VLC',
    estimatedSizeBytes: 168_000_000,
    installDate: new Date(Date.now() - 120 * 86400_000).toISOString(),
    lastUsedDate: new Date(Date.now() - 7 * 86400_000).toISOString(),
    isSystemComponent: false,
    isWindowsStoreApp: false,
    hasInstallMonitorManifest: false,
    supportsSilentUninstall: true
  },
  {
    id: 'Appx:Microsoft.PowerToys',
    displayName: 'Microsoft PowerToys',
    publisher: 'Microsoft Corporation',
    version: '0.81.0',
    source: 'AppxUwp',
    framework: 'Appx',
    installLocation: 'C:\\Program Files\\PowerToys',
    estimatedSizeBytes: 210_000_000,
    installDate: new Date(Date.now() - 20 * 86400_000).toISOString(),
    lastUsedDate: new Date(Date.now() - 1 * 86400_000).toISOString(),
    isSystemComponent: false,
    isWindowsStoreApp: true,
    hasInstallMonitorManifest: false,
    supportsSilentUninstall: true
  },
  {
    id: 'Appx:Microsoft.WindowsTerminal',
    displayName: 'Windows Terminal',
    publisher: 'Microsoft Corporation',
    version: '1.19.10573.0',
    source: 'AppxUwp',
    framework: 'Appx',
    installLocation: 'C:\\Program Files\\WindowsApps\\Microsoft.WindowsTerminal',
    estimatedSizeBytes: 85_000_000,
    installDate: new Date(Date.now() - 50 * 86400_000).toISOString(),
    lastUsedDate: new Date(Date.now() - 1 * 86400_000).toISOString(),
    isSystemComponent: false,
    isWindowsStoreApp: true,
    hasInstallMonitorManifest: false,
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
  },
  {
    id: 'Appx:WhatsApp',
    displayName: 'WhatsApp',
    publisher: 'Meta Platforms, Inc.',
    version: '2.2415.5.0',
    source: 'AppxUwp',
    framework: 'Appx',
    installLocation: 'C:\\Program Files\\WindowsApps\\5319275A.WhatsAppDesktop',
    estimatedSizeBytes: 195_000_000,
    installDate: new Date(Date.now() - 40 * 86400_000).toISOString(),
    lastUsedDate: new Date(Date.now() - 1 * 86400_000).toISOString(),
    isSystemComponent: false,
    isWindowsStoreApp: true,
    hasInstallMonitorManifest: false,
    supportsSilentUninstall: true
  },
  {
    id: 'Steam:730',
    displayName: 'Counter-Strike 2',
    publisher: 'Valve / Steam',
    version: 'Build 16492014',
    source: 'Steam',
    framework: 'Steam',
    installLocation: 'C:\\Program Files (x86)\\Steam\\steamapps\\common\\Counter-Strike Global Offensive',
    uninstallString: 'steam://uninstall/730',
    estimatedSizeBytes: 34_800_000_000,
    installDate: new Date(Date.now() - 18 * 86400_000).toISOString(),
    lastUsedDate: new Date(Date.now() - 2 * 86400_000).toISOString(),
    isSystemComponent: false,
    isWindowsStoreApp: false,
    hasInstallMonitorManifest: false,
    supportsSilentUninstall: false
  },
  {
    id: 'Scoop:ripgrep',
    displayName: 'ripgrep',
    publisher: 'Scoop',
    version: '14.1.1',
    source: 'Scoop',
    framework: 'Scoop',
    installLocation: 'C:\\Users\\User\\scoop\\apps\\ripgrep\\current',
    uninstallString: 'scoop uninstall ripgrep',
    quietUninstallString: 'scoop uninstall ripgrep',
    estimatedSizeBytes: 6_200_000,
    installDate: new Date(Date.now() - 12 * 86400_000).toISOString(),
    lastUsedDate: new Date(Date.now() - 1 * 86400_000).toISOString(),
    isSystemComponent: false,
    isWindowsStoreApp: false,
    hasInstallMonitorManifest: false,
    supportsSilentUninstall: true
  },
  {
    id: 'Chocolatey:7zip',
    displayName: '7-Zip',
    publisher: 'Igor Pavlov (Chocolatey)',
    version: '24.08',
    source: 'Chocolatey',
    framework: 'Chocolatey',
    installLocation: 'C:\\ProgramData\\chocolatey\\lib\\7zip',
    uninstallString: 'choco uninstall 7zip -y',
    quietUninstallString: 'choco uninstall 7zip -y',
    estimatedSizeBytes: 5_400_000,
    installDate: new Date(Date.now() - 45 * 86400_000).toISOString(),
    lastUsedDate: new Date(Date.now() - 3 * 86400_000).toISOString(),
    isSystemComponent: false,
    isWindowsStoreApp: false,
    hasInstallMonitorManifest: false,
    supportsSilentUninstall: true
  },
  {
    id: 'Appx:Clipchamp.Clipchamp',
    displayName: 'Microsoft Clipchamp',
    publisher: 'Microsoft Corporation',
    version: '3.1.11620.0',
    source: 'AppxUwp',
    framework: 'Appx',
    packageFullName: 'Clipchamp.Clipchamp_3.1.11620.0_neutral__yxz26nhyzhsrt',
    estimatedSizeBytes: 142_000_000,
    installDate: new Date(Date.now() - 180 * 86400_000).toISOString(),
    lastUsedDate: null,
    isSystemComponent: false,
    isWindowsStoreApp: true,
    hasInstallMonitorManifest: false,
    supportsSilentUninstall: true
  },
  {
    id: 'Appx:Microsoft.BingNews',
    displayName: 'Microsoft News',
    publisher: 'Microsoft Corporation',
    version: '4.8.11001.0',
    source: 'AppxUwp',
    framework: 'Appx',
    packageFullName: 'Microsoft.BingNews_4.8.11001.0_x64__8wekyb3d8bbwe',
    estimatedSizeBytes: 54_000_000,
    installDate: new Date(Date.now() - 180 * 86400_000).toISOString(),
    lastUsedDate: null,
    isSystemComponent: false,
    isWindowsStoreApp: true,
    hasInstallMonitorManifest: false,
    supportsSilentUninstall: true
  },
  {
    id: 'Appx:Microsoft.MicrosoftSolitaireCollection',
    displayName: 'Microsoft Solitaire Collection',
    publisher: 'Microsoft Studios',
    version: '4.20.9120.0',
    source: 'AppxUwp',
    framework: 'Appx',
    packageFullName: 'Microsoft.MicrosoftSolitaireCollection_4.20.9120.0_x64__8wekyb3d8bbwe',
    estimatedSizeBytes: 165_000_000,
    installDate: new Date(Date.now() - 180 * 86400_000).toISOString(),
    lastUsedDate: null,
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
      return [
        {
          manifestId: 'manifest-01',
          appName: 'Blender 4.1',
          publisher: 'Blender Foundation',
          installerPath: 'C:\\Users\\User\\Downloads\\blender-4.1.1-windows-x64.msi',
          recordedAtUtc: new Date(Date.now() - 3 * 86400_000).toISOString(),
          createdFiles: [
            'C:\\Program Files\\Blender Foundation\\Blender 4.1\\blender.exe',
            'C:\\Program Files\\Blender Foundation\\Blender 4.1\\blender.crt',
            'C:\\Program Files\\Blender Foundation\\Blender 4.1\\python\\python.exe'
          ],
          createdDirectories: [
            'C:\\Program Files\\Blender Foundation\\Blender 4.1',
            'C:\\Users\\User\\AppData\\Roaming\\Blender Foundation\\Blender\\4.1'
          ],
          createdRegistryKeys: [
            'HKLM\\SOFTWARE\\Blender Foundation',
            'HKCU\\SOFTWARE\\Blender Foundation'
          ],
          createdServices: [],
          createdScheduledTasks: []
        }
      ] as T;
    case 'listTransactions':
      return [
        {
          transactionId: 'tx-20261128-001',
          appId: 'Win32Registry64:DemoStudio',
          appName: 'Demo Studio Pro',
          createdAtUtc: new Date(Date.now() - 2 * 3600_000).toISOString(),
          status: 'Completed',
          restorePointDescription: 'Nulvix_RestorePoint_Demo_Studio_Pro',
          registryBackupFile: 'C:\\ProgramData\\Nulvix\\Quarantine\\tx-20261128-001\\registry_backup.reg',
          quarantineDirectory: 'C:\\ProgramData\\Nulvix\\Quarantine\\tx-20261128-001',
          entries: [
            {
              id: 'e1',
              originalPath: 'C:\\Program Files\\Acme Software\\Demo Studio',
              quarantinePath: 'C:\\ProgramData\\Nulvix\\Quarantine\\tx-20261128-001\\files\\Demo Studio',
              kind: 'Directory',
              sizeBytes: 12400000,
              timestampUtc: new Date().toISOString()
            },
            {
              id: 'e2',
              originalPath: 'HKCU\\SOFTWARE\\Acme Software\\Demo Studio',
              quarantinePath: 'C:\\ProgramData\\Nulvix\\Quarantine\\tx-20261128-001\\reg\\reg_0.reg',
              kind: 'RegistryKey',
              sizeBytes: 0,
              timestampUtc: new Date().toISOString()
            }
          ],
          errors: []
        }
      ] as T;
    case 'findLocks':
      return [] as T;
    case 'pickFile':
    case 'pickFolder':
      return null as T;
    case 'getBrowserExtensions':
      return [
        {
          id: 'chrome-Default-cjpalhdlnbpafiamejdnhcphjbkeiagm',
          extensionId: 'cjpalhdlnbpafiamejdnhcphjbkeiagm',
          browser: 'Google Chrome',
          browserKey: 'chrome',
          profileName: 'Default',
          profilePath: 'C:\\Users\\USER\\AppData\\Local\\Google\\Chrome\\User Data\\Default',
          name: 'uBlock Origin',
          version: '1.58.0',
          description: 'An efficient, wide-spectrum content blocker that is easy on CPU and memory.',
          iconBase64: null,
          installPath: 'C:\\Users\\USER\\AppData\\Local\\Google\\Chrome\\User Data\\Default\\Extensions\\cjpalhdlnbpafiamejdnhcphjbkeiagm',
          dataPath: null,
          estimatedSizeBytes: 15420000,
          isEnabled: true,
          isSystemOrBuiltin: false
        },
        {
          id: 'edge-Default-eimadpbcbfnmbkopoojfekhnkhdbieeh',
          extensionId: 'eimadpbcbfnmbkopoojfekhnkhdbieeh',
          browser: 'Microsoft Edge',
          browserKey: 'edge',
          profileName: 'Default',
          profilePath: 'C:\\Users\\USER\\AppData\\Local\\Microsoft\\Edge\\User Data\\Default',
          name: 'Dark Reader',
          version: '4.9.86',
          description: 'Dark mode for every website. Take care of your eyes, use dark theme for night and daily browsing.',
          iconBase64: null,
          installPath: 'C:\\Users\\USER\\AppData\\Local\\Microsoft\\Edge\\User Data\\Default\\Extensions\\eimadpbcbfnmbkopoojfekhnkhdbieeh',
          dataPath: null,
          estimatedSizeBytes: 8320000,
          isEnabled: true,
          isSystemOrBuiltin: false
        },
        {
          id: 'chrome-Default-nngceckbapebfimnlniiiahkandclblb',
          extensionId: 'nngceckbapebfimnlniiiahkandclblb',
          browser: 'Google Chrome',
          browserKey: 'chrome',
          profileName: 'Default',
          profilePath: 'C:\\Users\\USER\\AppData\\Local\\Google\\Chrome\\User Data\\Default',
          name: 'Bitwarden - Free Password Manager',
          version: '2024.4.1',
          description: 'A secure and free password manager for all of your devices.',
          iconBase64: null,
          installPath: 'C:\\Users\\USER\\AppData\\Local\\Google\\Chrome\\User Data\\Default\\Extensions\\nngceckbapebfimnlniiiahkandclblb',
          dataPath: null,
          estimatedSizeBytes: 24600000,
          isEnabled: true,
          isSystemOrBuiltin: false
        },
        {
          id: 'brave-Default-fmkadmapgofadopljbjfkapdkoienihi',
          extensionId: 'fmkadmapgofadopljbjfkapdkoienihi',
          browser: 'Brave Browser',
          browserKey: 'brave',
          profileName: 'Default',
          profilePath: 'C:\\Users\\USER\\AppData\\Local\\BraveSoftware\\Brave-Browser\\User Data\\Default',
          name: 'React Developer Tools',
          version: '5.2.0',
          description: 'Adds React debugging tools to the browser developer tools.',
          iconBase64: null,
          installPath: 'C:\\Users\\USER\\AppData\\Local\\BraveSoftware\\Brave-Browser\\User Data\\Default\\Extensions\\fmkadmapgofadopljbjfkapdkoienihi',
          dataPath: null,
          estimatedSizeBytes: 18900000,
          isEnabled: true,
          isSystemOrBuiltin: false
        },
        {
          id: 'firefox-default-uBlock0@raymondhill.net',
          extensionId: 'uBlock0@raymondhill.net',
          browser: 'Mozilla Firefox',
          browserKey: 'firefox',
          profileName: 'default-release',
          profilePath: 'C:\\Users\\USER\\AppData\\Roaming\\Mozilla\\Firefox\\Profiles\\default-release',
          name: 'uBlock Origin',
          version: '1.58.0',
          description: 'Finally, an efficient blocker. Easy on CPU and memory.',
          iconBase64: null,
          installPath: 'C:\\Users\\USER\\AppData\\Roaming\\Mozilla\\Firefox\\Profiles\\default-release\\extensions\\uBlock0@raymondhill.net.xpi',
          dataPath: null,
          estimatedSizeBytes: 12100000,
          isEnabled: true,
          isSystemOrBuiltin: false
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
    case 'getIntegrityReport':
      return {
        creator: 'Mir Resanul Karim',
        copyright: 'Copyright © 2026 Mir Resanul Karim. All rights reserved.',
        product: 'Nulvix Uninstaller',
        signatureToken: 'NV-2026-MRK-7F9B-4D1E-8C3A-NULVIX-PROD-SIG',
        signatureHash: '5C1D89A432B84FE38892A7F7C2B4B2197F9B4D1E8C3A',
        publicKeyToken: 'e8f92328119eb4c6',
        embeddedUiSha256: '007EFEA3E41BB8019CC41AD71F60B88625F85ED2940FB32AA2231131BFBA18C7',
        executableSha256: '035461a9167419ff31278223ff653e4baa15920d6759d8dc7ccf556f4fcbe25b',
        executableFileName: 'Nulvix.exe',
        isAuthentic: true,
        tamperDetected: false,
        failureReason: null,
        verificationTimestamp: new Date().toISOString()
      } as T;
    case 'checkForUpdates':
      return {
        currentVersion: '1.3.1',
        latestVersion: '1.3.1',
        updateAvailable: false,
        releaseTag: 'v1.3.1',
        releaseUrl: 'https://github.com/resanul/Nulvix/releases/latest',
        downloadUrl: 'https://github.com/resanul/Nulvix/releases/download/v1.3.1/Nulvix-Setup-v1.3.1.exe',
        installerFileName: 'Nulvix-Setup-v1.3.1.exe',
        installerSizeBytes: 57917575,
        releaseNotes: 'Browser Preview Mode: App is up to date.',
        publishedAt: new Date().toISOString(),
        checkedAtUtc: new Date().toISOString(),
        error: null
      } as T;
    case 'installUpdate': {
      const total = 58154995;
      const stages: UpdateDownloadProgress[] = [
        { bytesReceived: 0, totalBytes: total, percent: 0, stage: 'connecting' },
        { bytesReceived: Math.round(total * 0.28), totalBytes: total, percent: 28, stage: 'downloading' },
        { bytesReceived: Math.round(total * 0.64), totalBytes: total, percent: 64, stage: 'downloading' },
        { bytesReceived: total, totalBytes: total, percent: 100, stage: 'verifying' },
        { bytesReceived: total, totalBytes: total, percent: 100, stage: 'launching' }
      ];
      for (const step of stages) {
        eventListeners.get('updateDownloadProgress')?.forEach((fn) => fn(step));
        await new Promise((r) => setTimeout(r, 180));
      }
      return {
        started: true,
        installerPath: 'C:\\Temp\\Nulvix-Setup.exe',
        error: null
      } as T;
    }
    case 'getStartupEntries':
      return [
        {
          id: 'HKCU:Run:Discord',
          name: 'Discord',
          command: '"C:\\Users\\User\\AppData\\Local\\Discord\\Update.exe" --processStart Discord.exe',
          executablePath: 'C:\\Users\\User\\AppData\\Local\\Discord\\Update.exe',
          location: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
          scope: 'HKCU',
          isEnabled: true,
          targetMissing: false,
          publisher: 'Discord Inc.',
          isProtected: false,
          registryKeyPath: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
          valueName: 'Discord'
        },
        {
          id: 'HKCU:Run:OldUpdater',
          name: 'AdobeGCInvoker-1.0',
          command: '"C:\\Program Files (x86)\\Common Files\\Adobe\\AdobeGCClient\\AGCInvokerUtility.exe"',
          executablePath: 'C:\\Program Files (x86)\\Common Files\\Adobe\\AdobeGCClient\\AGCInvokerUtility.exe',
          location: 'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run',
          scope: 'HKLM',
          isEnabled: true,
          targetMissing: true,
          publisher: 'Adobe Inc.',
          isProtected: false,
          registryKeyPath: 'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run',
          valueName: 'AdobeGCInvoker-1.0'
        },
        {
          id: 'HKLM:Run:SecurityHealth',
          name: 'SecurityHealth',
          command: '%windir%\\system32\\SecurityHealthSystray.exe',
          executablePath: 'C:\\Windows\\System32\\SecurityHealthSystray.exe',
          location: 'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run',
          scope: 'HKLM',
          isEnabled: true,
          targetMissing: false,
          publisher: 'Microsoft Corporation',
          isProtected: true,
          registryKeyPath: 'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run',
          valueName: 'SecurityHealth'
        }
      ] as T;
    case 'getScheduledTasks':
      return [
        {
          id: 'Task:\\Adobe Acrobat Update Task',
          taskPath: '\\Adobe Acrobat Update Task',
          name: 'Adobe Acrobat Update Task',
          author: 'Adobe Inc.',
          state: 'Ready',
          command: 'C:\\Program Files (x86)\\Common Files\\Adobe\\ARM\\1.0\\AdobeARM.exe',
          nextRunTime: 'Daily 10:00 AM',
          isEnabled: true,
          isSystemTask: false,
          isProtected: false
        },
        {
          id: 'Task:\\GoogleSystem\\GoogleUpdater\\GoogleUpdaterTaskUser',
          taskPath: '\\GoogleSystem\\GoogleUpdater\\GoogleUpdaterTaskUser',
          name: 'GoogleUpdaterTaskUser',
          author: 'Google LLC',
          state: 'Disabled',
          command: '%LocalAppData%\\Google\\GoogleUpdater\\updater.exe --wake',
          nextRunTime: 'N/A',
          isEnabled: false,
          isSystemTask: false,
          isProtected: false
        }
      ] as T;
    case 'getContextMenuEntries':
      return [
        {
          id: 'HKLM:Classes:VSCode',
          name: 'Open with Code',
          targetScope: 'Directory Background',
          registryPath: 'HKCU\\Software\\Classes\\Directory\\Background\\shell\\VSCode',
          command: '"C:\\Users\\User\\AppData\\Local\\Programs\\Microsoft VS Code\\Code.exe" "%V"',
          handlerType: 'Shell',
          isEnabled: true,
          isProtected: false,
          targetMissing: false
        },
        {
          id: 'HKLM:Classes:OldWinRAR',
          name: 'Add to Archive (Orphaned)',
          targetScope: 'All Files',
          registryPath: 'HKLM\\SOFTWARE\\Classes\\*\\shell\\OldArchiver',
          command: '"C:\\Program Files\\OldArchiver\\arch.exe" "%1"',
          handlerType: 'Shell',
          isEnabled: true,
          isProtected: false,
          targetMissing: true
        }
      ] as T;
    case 'setStartupEnabled':
    case 'deleteStartupEntry':
    case 'setScheduledTaskEnabled':
    case 'deleteScheduledTask':
    case 'setContextMenuEnabled':
    case 'deleteContextMenuEntry':
    case 'terminateHunterProcess':
      return { succeeded: true, message: 'Preview action completed.', requiresElevation: false, error: null } as T;
    case 'scanOrphanedTraces':
      return [
        {
          id: 'GhostReg:HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\OldApp',
          kind: 'BrokenRegistryEntry',
          displayName: 'Legacy Media Converter (Broken Entry)',
          targetPath: 'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\OldApp',
          category: 'Uninstall Registry',
          sizeBytes: 0,
          confidence: 'Safe',
          reason: "Install folder 'C:\\Program Files\\LegacyMedia' no longer exists on disk."
        },
        {
          id: 'OrphanDir:C:\\Users\\User\\AppData\\Local\\OldGameLauncher',
          kind: 'OrphanedFolder',
          displayName: 'OldGameLauncher',
          targetPath: 'C:\\Users\\User\\AppData\\Local\\OldGameLauncher',
          category: 'LocalAppData',
          sizeBytes: 42819584,
          confidence: 'Review',
          reason: 'Unmatched folder untouched since 2026-09-12 (148 file(s)).'
        }
      ] as T;
    case 'cleanOrphanedTraces':
      return {
        transactionId: `orphan-${Date.now()}`,
        appId: 'OrphanCleanup',
        appName: 'Orphaned Traces Cleanup',
        createdAtUtc: new Date().toISOString(),
        status: 'Completed',
        quarantineDirectory: 'C:\\Users\\User\\AppData\\Local\\Nulvix\\Quarantine\\orphan',
        entries: [],
        errors: []
      } as T;
    case 'launchHunterMode':
      return {
        processId: 14288,
        processName: 'Code',
        windowTitle: 'Visual Studio Code',
        executablePath: 'C:\\Users\\User\\AppData\\Local\\Programs\\Microsoft VS Code\\Code.exe',
        installDirectory: 'C:\\Users\\User\\AppData\\Local\\Programs\\Microsoft VS Code',
        publisher: 'Microsoft Corporation',
        fileDescription: 'Visual Studio Code',
        sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        isCriticalProcess: false,
        matchedAppId: 'Win32Registry64:VSCode',
        matchedAppName: 'Microsoft Visual Studio Code'
      } as T;
    case 'openPathInExplorer':
      return true as T;
    case 'getDebloatPresets': {
      const p = params as { allApps?: InstalledApp[] } | undefined;
      const all = p?.allApps ?? mockApps;
      const findMatch = (tokens: string[]) =>
        all.find((a) =>
          tokens.some((t) => `${a.displayName}|${a.id}|${a.packageFullName ?? ''}`.toLowerCase().includes(t.toLowerCase()))
        ) ?? null;

      const definitions: Array<{
        id: string;
        displayName: string;
        packagePattern: string;
        category: DebloatPresetItem['category'];
        description: string;
        safetyNote: string;
        tokens: string[];
      }> = [
        {
          id: 'clipchamp',
          displayName: 'Microsoft Clipchamp',
          packagePattern: 'Clipchamp.Clipchamp',
          category: 'SafeBloatware',
          description: 'Bundled cloud video editor pre-installed on Windows 11.',
          safetyNote: 'Safe to remove unless you edit videos in Clipchamp.',
          tokens: ['Clipchamp']
        },
        {
          id: 'bing-news',
          displayName: 'Microsoft News (Bing News)',
          packagePattern: 'Microsoft.BingNews',
          category: 'SafeBloatware',
          description: 'Background news feed and Windows Widget data fetcher.',
          safetyNote: 'Safe to remove; eliminates background news polling.',
          tokens: ['BingNews', 'Microsoft News']
        },
        {
          id: 'solitaire',
          displayName: 'Microsoft Solitaire Collection',
          packagePattern: 'Microsoft.MicrosoftSolitaireCollection',
          category: 'SafeBloatware',
          description: 'Ad-supported bundled card game suite.',
          safetyNote: '100% safe to remove; does not affect Xbox sign-in.',
          tokens: ['Solitaire']
        },
        {
          id: 'teams-consumer',
          displayName: 'Microsoft Teams (Personal Chat)',
          packagePattern: 'MicrosoftTeams',
          category: 'SafeBloatware',
          description: 'Pre-installed consumer Chat / Teams Store package on Windows 11.',
          safetyNote: 'Safe to remove if you do not use Personal Teams.',
          tokens: ['MicrosoftTeams', 'MSTeams']
        },
        {
          id: 'mcafee-oem',
          displayName: 'McAfee LiveSafe / OEM Trialware',
          packagePattern: '*McAfee*',
          category: 'OemTrialware',
          description: 'Pre-installed OEM antivirus trialware with renewal popups.',
          safetyNote: 'Recommended removal when using built-in Windows Defender.',
          tokens: ['McAfee']
        },
        {
          id: 'feedback-hub',
          displayName: 'Feedback Hub',
          packagePattern: 'Microsoft.WindowsFeedbackHub',
          category: 'OptionalMicrosoft',
          description: 'Microsoft diagnostic feedback reporting tool.',
          safetyNote: 'Safe to remove unless participating in Insider feedback.',
          tokens: ['WindowsFeedbackHub', 'Feedback Hub']
        }
      ];

      return definitions.map((d) => {
        const matched = findMatch(d.tokens);
        return {
          id: d.id,
          displayName: d.displayName,
          packagePattern: d.packagePattern,
          category: d.category,
          description: d.description,
          safetyNote: d.safetyNote,
          isInstalled: Boolean(matched),
          matchedApp: matched
        };
      }) as T;
    }
    case 'exportAppList': {
      const p = params as { apps?: InstalledApp[]; format?: string } | undefined;
      return {
        saved: true,
        path: `C:\\Users\\User\\Documents\\nulvix-installed-apps.${p?.format === 'csv' ? 'csv' : 'json'}`,
        format: p?.format ?? 'json',
        appCount: p?.apps?.length ?? 0
      } as T;
    }
    case 'inspectAppTrust': {
      const p = params as { app?: InstalledApp } | undefined;
      const app = p?.app;
      const isSigned = !(app?.displayName ?? '').toLowerCase().includes('portable');
      return {
        appId: app?.id ?? 'unknown',
        appName: app?.displayName ?? 'Unknown Application',
        executablePath: app?.installLocation
          ? `${app.installLocation}\\app.exe`
          : 'C:\\Program Files\\Application\\app.exe',
        status: isSigned ? 'VerifiedSigned' : 'Unsigned',
        signerSubject: isSigned ? (app?.publisher || 'Verified Software Publisher') : null,
        signerThumbprint: isSigned ? '3F8B9C12A40E7761D2E9B45C0871A2F49D6C0E11' : null,
        sha256: '062587e7b61017bea740d56acdc1e2ce8a516928804384e9db9d085bd8a3e5cc',
        note: isSigned
          ? 'Embedded Authenticode digital signature found.'
          : 'No Authenticode signature embedded in executable.'
      } as T;
    }
    case 'getShellIntegrationStatus':
      return {
        isEnabled: false,
        executablePath: 'C:\\Program Files\\Nulvix\\Nulvix.exe'
      } as T;
    case 'setShellIntegrationEnabled': {
      const p = params as { enabled?: boolean } | undefined;
      return {
        isEnabled: Boolean(p?.enabled),
        executablePath: 'C:\\Program Files\\Nulvix\\Nulvix.exe'
      } as T;
    }
    case 'scanSafeHygiene':
      return [
        {
          id: 'Lnk:OldInstaller',
          kind: 'BrokenShortcut',
          displayName: 'Old App Studio Launcher',
          targetPath: 'C:\\Users\\User\\Desktop\\Old App Studio.lnk',
          sizeBytes: 2048,
          reason: "Shortcut points to missing target 'C:\\Program Files\\Old App\\studio.exe'."
        },
        {
          id: 'Empty:LegacyVendor',
          kind: 'EmptyFolder',
          displayName: 'LegacyVendorEmptyDir',
          targetPath: 'C:\\Users\\User\\AppData\\Local\\LegacyVendorEmptyDir',
          sizeBytes: 0,
          reason: 'Empty leftover application folder with zero files or subdirectories.'
        },
        {
          id: 'Temp:StaleSetup',
          kind: 'StaleTempFile',
          displayName: 'setup-cache-20261101.tmp',
          targetPath: 'C:\\Users\\User\\AppData\\Local\\Temp\\setup-cache-20261101.tmp',
          sizeBytes: 48_234_496,
          reason: 'Unused temporary file older than 7 days (last modified 2026-11-01).'
        },
        {
          id: 'Temp:CrashDump',
          kind: 'StaleTempFile',
          displayName: 'updater-installer.msi.tmp',
          targetPath: 'C:\\Users\\User\\AppData\\Local\\Temp\\updater-installer.msi.tmp',
          sizeBytes: 19_400_000,
          reason: 'Unused temporary file older than 7 days (last modified 2026-11-12).'
        }
      ] as T;
    case 'cleanSafeHygiene':
      return {
        transactionId: `hygiene-${Date.now()}`,
        appId: 'SafeSystemHygiene',
        appName: 'Safe System Hygiene',
        createdAtUtc: new Date().toISOString(),
        status: 'Completed',
        quarantineDirectory: 'C:\\Users\\User\\AppData\\Local\\Nulvix\\Quarantine\\hygiene',
        entries: [],
        errors: []
      } as T;
    case 'getLaunchContext':
      return { mode: null, targetPath: null } as T;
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
    invokeHost<number>('batchRemoveBrowserExtensions', exts),
  getIntegrityReport: () => invokeHost<IntegrityReport>('getIntegrityReport'),
  checkForUpdates: () => invokeHost<UpdateInfo>('checkForUpdates'),
  installUpdate: (downloadUrl: string, installerFileName?: string | null) =>
    invokeHost<UpdateInstallResult>('installUpdate', { downloadUrl, installerFileName }),
  getStartupEntries: () => invokeHost<StartupEntry[]>('getStartupEntries'),
  setStartupEnabled: (entry: StartupEntry, enabled: boolean) =>
    invokeHost<SystemHygieneActionResult>('setStartupEnabled', { entry, enabled }),
  deleteStartupEntry: (entry: StartupEntry) =>
    invokeHost<SystemHygieneActionResult>('deleteStartupEntry', { entry }),
  getScheduledTasks: (includeSystem = false) =>
    invokeHost<ScheduledTaskEntry[]>('getScheduledTasks', { includeSystem }),
  setScheduledTaskEnabled: (taskPath: string, enabled: boolean) =>
    invokeHost<SystemHygieneActionResult>('setScheduledTaskEnabled', { taskPath, enabled }),
  deleteScheduledTask: (taskPath: string) =>
    invokeHost<SystemHygieneActionResult>('deleteScheduledTask', { taskPath }),
  getContextMenuEntries: () => invokeHost<ContextMenuEntry[]>('getContextMenuEntries'),
  setContextMenuEnabled: (entry: ContextMenuEntry, enabled: boolean) =>
    invokeHost<SystemHygieneActionResult>('setContextMenuEnabled', { entry, enabled }),
  deleteContextMenuEntry: (entry: ContextMenuEntry) =>
    invokeHost<SystemHygieneActionResult>('deleteContextMenuEntry', { entry }),
  scanOrphanedTraces: (allApps: InstalledApp[]) =>
    invokeHost<OrphanedTraceItem[]>('scanOrphanedTraces', { allApps }),
  cleanOrphanedTraces: (items: OrphanedTraceItem[], createRestorePoint: boolean) =>
    invokeHost<RollbackTransaction>('cleanOrphanedTraces', { items, createRestorePoint }),
  launchHunterMode: (allApps: InstalledApp[]) =>
    invokeHost<HunterTargetInfo | null>('launchHunterMode', { allApps }),
  terminateHunterProcess: (processId: number, processName: string) =>
    invokeHost<SystemHygieneActionResult>('terminateHunterProcess', { processId, processName }),
  openPathInExplorer: (path: string) => invokeHost<boolean>('openPathInExplorer', { path }),
  getDebloatPresets: (allApps: InstalledApp[]) =>
    invokeHost<DebloatPresetItem[]>('getDebloatPresets', { allApps }),
  exportAppList: (apps: InstalledApp[], format: 'json' | 'csv' | 'winget') =>
    invokeHost<ExportAppListResult>('exportAppList', { apps, format }),
  inspectAppTrust: (app: InstalledApp) =>
    invokeHost<BinaryTrustInfo>('inspectAppTrust', { app }),
  getShellIntegrationStatus: () =>
    invokeHost<ShellIntegrationStatus>('getShellIntegrationStatus'),
  setShellIntegrationEnabled: (enabled: boolean) =>
    invokeHost<ShellIntegrationStatus>('setShellIntegrationEnabled', { enabled }),
  scanSafeHygiene: () => invokeHost<SafeHygieneItem[]>('scanSafeHygiene'),
  cleanSafeHygiene: (items: SafeHygieneItem[], createRestorePoint: boolean) =>
    invokeHost<RollbackTransaction>('cleanSafeHygiene', { items, createRestorePoint }),
  getLaunchContext: () => invokeHost<ShellLaunchContext>('getLaunchContext')
};
