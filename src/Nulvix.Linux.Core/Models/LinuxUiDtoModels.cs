namespace Nulvix.Linux.Core.Models;

public sealed record UiInstalledAppDto(
    string Id,
    string DisplayName,
    string Publisher,
    string Version,
    string Source,
    string Framework,
    string? InstallLocation,
    string? UninstallString,
    string? QuietUninstallString,
    string? ProductCode,
    string? PackageFullName,
    string? WingetId,
    string? IconBase64,
    long EstimatedSizeBytes,
    string? InstallDate,
    string? LastUsedDate,
    bool IsSystemComponent,
    bool IsWindowsStoreApp,
    bool HasInstallMonitorManifest,
    bool SupportsSilentUninstall);

public sealed record UiLeftoverItemDto(
    string Id,
    string Kind,
    string TargetPath,
    string? ValueName,
    long SizeBytes,
    int ConfidenceScore,
    string Risk,
    string Reason,
    bool FromInstallMonitor,
    bool IsSelectedByDefault);

public sealed record UiQuarantinedEntryDto(
    string Kind,
    string OriginalPath,
    string? QuarantinedPath,
    bool QueuedForRebootDeletion,
    long SizeBytes);

public sealed record UiRollbackTransactionDto(
    string TransactionId,
    string AppId,
    string AppName,
    string CreatedAtUtc,
    string Status,
    string? RestorePointDescription,
    string? RegistryBackupFile,
    string QuarantineDirectory,
    IReadOnlyList<UiQuarantinedEntryDto> Entries,
    IReadOnlyList<string> Errors);

public sealed record UiAppUninstallOutcomeDto(
    string AppId,
    string AppName,
    bool NativeUninstallSucceeded,
    string NativeMessage,
    int LeftoversFound,
    int LeftoversCleaned,
    bool RebootRequired,
    string? TransactionId,
    IReadOnlyList<string> Warnings);

public sealed record UiLockingProcessInfoDto(
    int ProcessId,
    string ProcessName,
    string AppTitle,
    bool IsCriticalSystemProcess,
    bool CanTerminateSafely);

public sealed record UiUnlockAndDeleteResultDto(
    bool DeletedImmediately,
    bool QueuedForReboot,
    IReadOnlyList<UiLockingProcessInfoDto> LockingProcesses,
    IReadOnlyList<string> TerminatedProcesses,
    string? Error);

public sealed record UiBrowserExtensionDto(
    string Id,
    string ExtensionId,
    string Browser,
    string BrowserKey,
    string ProfileName,
    string ProfilePath,
    string Name,
    string Version,
    string Description,
    string? IconBase64,
    string InstallPath,
    string? DataPath,
    long EstimatedSizeBytes,
    bool IsEnabled,
    bool IsSystemOrBuiltin);

public sealed record UiStartupEntryDto(
    string Id,
    string Name,
    string Command,
    string? ExecutablePath,
    string Location,
    string Scope,
    bool IsEnabled,
    bool TargetMissing,
    string? Publisher,
    bool IsProtected,
    string? RegistryKeyPath,
    string? ValueName);

public sealed record UiSystemHygieneActionResultDto(
    bool Succeeded,
    string? Message,
    bool RequiresElevation,
    string? Error);

public sealed record UiIntegrityReportDto(
    string Creator,
    string Copyright,
    string Product,
    string SignatureToken,
    string SignatureHash,
    string PublicKeyToken,
    string EmbeddedUiSha256,
    string? ExecutableSha256,
    string? ExecutableFileName,
    bool IsAuthentic,
    bool TamperDetected,
    string? FailureReason,
    string VerificationTimestamp);

public sealed record UiUpdateInfoDto(
    string CurrentVersion,
    string LatestVersion,
    bool UpdateAvailable,
    string ReleaseTag,
    string ReleaseUrl,
    string? DownloadUrl,
    string? InstallerFileName,
    long InstallerSizeBytes,
    string? ReleaseNotes,
    string? PublishedAt,
    string CheckedAtUtc,
    string? Error);

public sealed record UiExportAppListResultDto(
    bool Saved,
    string? Path,
    string Format,
    int AppCount,
    string? Error);

public sealed record UiBinaryTrustInfoDto(
    string AppId,
    string AppName,
    string? ExecutablePath,
    string Status,
    string? SignerSubject,
    string? SignerThumbprint,
    string? Sha256,
    string? Note);

public sealed record UiShellIntegrationStatusDto(
    bool IsEnabled,
    string ExecutablePath,
    string? Error);

public sealed record UiSafeHygieneItemDto(
    string Id,
    string Kind,
    string DisplayName,
    string TargetPath,
    long SizeBytes,
    string Reason);

public sealed record UiShellLaunchContextDto(
    string? Mode,
    string? TargetPath);

public sealed record UiIpcResponseDto<T>(
    string Id,
    bool Ok,
    T? Result,
    string? Error);

public sealed record UiIpcErrorDto(
    string Id,
    bool Ok,
    string Error);
