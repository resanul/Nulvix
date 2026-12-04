export type AppSource =
  | 'Win32Registry64'
  | 'Win32Registry32'
  | 'Win32UserRegistry'
  | 'MsiProduct'
  | 'AppxUwp'
  | 'Winget'
  | 'Steam'
  | 'EpicGames'
  | 'Scoop'
  | 'Chocolatey'
  | 'Portable'
  | 'Apt'
  | 'Rpm'
  | 'Flatpak'
  | 'Snap'
  | 'AppImage';

export type InstallerFramework =
  | 'Unknown'
  | 'Msi'
  | 'InnoSetup'
  | 'Nsis'
  | 'InstallShield'
  | 'WixBurn'
  | 'Squirrel'
  | 'Appx'
  | 'Winget'
  | 'Steam'
  | 'EpicGames'
  | 'Scoop'
  | 'Chocolatey'
  | 'Portable'
  | 'Apt'
  | 'Rpm'
  | 'Flatpak'
  | 'Snap'
  | 'AppImage';

export type RiskTier = 'Safe' | 'Review' | 'Protected';

export type LeftoverKind =
  | 'File'
  | 'Directory'
  | 'RegistryKey'
  | 'RegistryValue'
  | 'WindowsService'
  | 'ScheduledTask'
  | 'ShellExtension'
  | 'Shortcut';

export interface InstalledApp {
  id: string;
  displayName: string;
  publisher: string;
  version: string;
  source: AppSource;
  framework: InstallerFramework;
  installLocation?: string | null;
  uninstallString?: string | null;
  quietUninstallString?: string | null;
  productCode?: string | null;
  packageFullName?: string | null;
  wingetId?: string | null;
  iconBase64?: string | null;
  estimatedSizeBytes: number;
  installDate?: string | null;
  lastUsedDate?: string | null;
  isSystemComponent: boolean;
  isWindowsStoreApp: boolean;
  hasInstallMonitorManifest: boolean;
  supportsSilentUninstall: boolean;
}

export interface LeftoverItem {
  id: string;
  kind: LeftoverKind;
  targetPath: string;
  valueName?: string | null;
  sizeBytes: number;
  confidenceScore: number;
  risk: RiskTier;
  reason: string;
  fromInstallMonitor: boolean;
  isSelectedByDefault: boolean;
}

export interface UninstallManifest {
  manifestId: string;
  appName: string;
  publisher?: string | null;
  installerPath?: string | null;
  recordedAtUtc: string;
  createdFiles: string[];
  createdDirectories: string[];
  createdRegistryKeys: string[];
  createdServices: string[];
  createdScheduledTasks: string[];
}

export interface QuarantinedEntry {
  kind: LeftoverKind;
  originalPath: string;
  quarantinedPath?: string | null;
  queuedForRebootDeletion: boolean;
  sizeBytes: number;
}

export interface RollbackTransaction {
  transactionId: string;
  appId: string;
  appName: string;
  createdAtUtc: string;
  status: 'InProgress' | 'Completed' | 'CompletedRebootRequired' | 'Restored' | 'Failed';
  restorePointDescription?: string | null;
  registryBackupFile?: string | null;
  quarantineDirectory: string;
  entries: QuarantinedEntry[];
  errors: string[];
}

export interface AppUninstallOutcome {
  appId: string;
  appName: string;
  nativeUninstallSucceeded: boolean;
  nativeMessage: string;
  leftoversFound: number;
  leftoversCleaned: number;
  rebootRequired: boolean;
  transactionId?: string | null;
  warnings: string[];
}

export interface LockingProcessInfo {
  processId: number;
  processName: string;
  appTitle: string;
  isCriticalSystemProcess: boolean;
  canTerminateSafely: boolean;
}

export interface UnlockAndDeleteResult {
  deletedImmediately: boolean;
  queuedForReboot: boolean;
  lockingProcesses: LockingProcessInfo[];
  terminatedProcesses: string[];
  error?: string | null;
}

export interface AppSettings {
  createRestorePointByDefault: boolean;
  showSystemComponents: boolean;
  silentBatchByDefault: boolean;
  terminateLockingProcesses: boolean;
}

export interface UninstallQueueOptions {
  silentMode: boolean;
  createRestorePointBeforeBatch: boolean;
  autoCleanSafeLeftovers: boolean;
  terminateLockingProcesses: boolean;
}

export interface IntegrityReport {
  creator: string;
  copyright: string;
  product: string;
  signatureToken: string;
  signatureHash: string;
  publicKeyToken: string;
  embeddedUiSha256: string;
  executableSha256?: string;
  executableFileName?: string;
  isAuthentic: boolean;
  tamperDetected: boolean;
  failureReason?: string | null;
  verificationTimestamp: string;
}

export interface UpdateInfo {
  currentVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
  releaseTag: string;
  releaseUrl: string;
  downloadUrl?: string | null;
  installerFileName?: string | null;
  installerSizeBytes: number;
  releaseNotes?: string | null;
  publishedAt?: string | null;
  checkedAtUtc: string;
  error?: string | null;
}

export interface UpdateInstallResult {
  started: boolean;
  installerPath?: string | null;
  error?: string | null;
}

export interface UpdateDownloadProgress {
  bytesReceived: number;
  totalBytes: number;
  percent: number;
  stage: 'connecting' | 'downloading' | 'verifying' | 'launching' | string;
}


export interface BrowserExtension {
  id: string;
  extensionId: string;
  browser: string;
  browserKey: 'chrome' | 'edge' | 'brave' | 'firefox' | string;
  profileName: string;
  profilePath: string;
  name: string;
  version: string;
  description: string;
  iconBase64?: string | null;
  installPath: string;
  dataPath?: string | null;
  estimatedSizeBytes: number;
  isEnabled: boolean;
  isSystemOrBuiltin: boolean;
}

export interface StartupEntry {
  id: string;
  name: string;
  command: string;
  executablePath?: string | null;
  location: string;
  scope: 'HKCU' | 'HKLM' | 'StartupFolder' | string;
  isEnabled: boolean;
  targetMissing: boolean;
  publisher?: string | null;
  isProtected: boolean;
  registryKeyPath?: string | null;
  valueName?: string | null;
}

export interface ScheduledTaskEntry {
  id: string;
  taskPath: string;
  name: string;
  author?: string | null;
  state: string;
  command: string;
  nextRunTime?: string | null;
  isEnabled: boolean;
  isSystemTask: boolean;
  isProtected: boolean;
}

export interface ContextMenuEntry {
  id: string;
  name: string;
  targetScope: string;
  registryPath: string;
  command?: string | null;
  handlerType: 'Shell' | 'ShellEx' | string;
  isEnabled: boolean;
  isProtected: boolean;
  targetMissing: boolean;
}

export interface SystemHygieneActionResult {
  succeeded: boolean;
  message?: string | null;
  requiresElevation: boolean;
  error?: string | null;
}

export interface OrphanedTraceItem {
  id: string;
  kind: 'OrphanedFolder' | 'BrokenRegistryEntry' | string;
  displayName: string;
  targetPath: string;
  category: string;
  sizeBytes: number;
  confidence: 'Safe' | 'Review' | 'Protected';
  reason: string;
}

export interface HunterTargetInfo {
  processId: number;
  processName: string;
  windowTitle?: string | null;
  executablePath?: string | null;
  installDirectory?: string | null;
  publisher?: string | null;
  fileDescription?: string | null;
  sha256?: string | null;
  isCriticalProcess: boolean;
  matchedAppId?: string | null;
  matchedAppName?: string | null;
}

export type DebloatCategory = 'SafeBloatware' | 'OemTrialware' | 'OptionalMicrosoft';

export interface DebloatPresetItem {
  id: string;
  displayName: string;
  packagePattern: string;
  category: DebloatCategory;
  description: string;
  safetyNote: string;
  isInstalled: boolean;
  matchedApp?: InstalledApp | null;
}

export interface ExportAppListResult {
  saved: boolean;
  path?: string | null;
  format: string;
  appCount: number;
  error?: string | null;
}

export type BinaryTrustStatus = 'VerifiedSigned' | 'Unsigned' | 'MissingBinary' | 'Unknown';

export interface BinaryTrustInfo {
  appId: string;
  appName: string;
  executablePath?: string | null;
  status: BinaryTrustStatus;
  signerSubject?: string | null;
  signerThumbprint?: string | null;
  sha256?: string | null;
  note?: string | null;
}

export interface ShellIntegrationStatus {
  isEnabled: boolean;
  executablePath: string;
  error?: string | null;
}

export type SafeHygieneKind = 'BrokenShortcut' | 'EmptyFolder' | 'StaleTempFile';

export interface SafeHygieneItem {
  id: string;
  kind: SafeHygieneKind;
  displayName: string;
  targetPath: string;
  sizeBytes: number;
  reason: string;
}

export interface ShellLaunchContext {
  mode?: 'unlock' | 'uninstall' | string | null;
  targetPath?: string | null;
}
