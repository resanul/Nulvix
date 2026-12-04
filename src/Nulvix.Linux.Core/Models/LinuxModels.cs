using System.Text.Json.Serialization;

namespace Nulvix.Linux.Core.Models;

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum LinuxDistroFamily
{
    Debian,
    Rhel,
    Other
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum LinuxPackageSource
{
    Apt,
    Rpm,
    Flatpak,
    Snap,
    AppImage
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum LinuxStartupSource
{
    XdgAutostart,
    SystemdUser,
    SystemdSystem
}

public sealed record LinuxToolAvailability(
    bool AptGet,
    bool DpkgQuery,
    bool Dnf,
    bool Yum,
    bool Rpm,
    bool Flatpak,
    bool Snap,
    bool Pkexec,
    bool Sudo,
    bool Systemctl,
    bool Lsof,
    bool Fuser);

public sealed record LinuxDistroInfo(
    string Id,
    IReadOnlyList<string> IdLike,
    string PrettyName,
    string VersionId,
    LinuxDistroFamily Family,
    string PrimaryPackageManager,
    LinuxToolAvailability AvailableTools);

public sealed record LinuxInstalledApp(
    string Id,
    string Name,
    string Version,
    string Publisher,
    LinuxPackageSource Source,
    long EstimatedSizeBytes,
    string InstallPath,
    string UninstallCommand);

public sealed record LinuxLeftoverItem(
    string Path,
    string Category,
    long SizeBytes,
    bool IsDirectory,
    string Confidence);

public sealed record LinuxQuarantineEntry(
    string OriginalPath,
    string QuarantinedPath,
    string Sha256,
    long SizeBytes,
    bool IsDirectory);

public sealed record LinuxQuarantineBatch(
    string BatchId,
    DateTimeOffset CreatedAtUtc,
    string AppName,
    IReadOnlyList<LinuxQuarantineEntry> Entries);

public sealed record LinuxStartupItem(
    string Id,
    string Name,
    LinuxStartupSource Source,
    string CommandOrUnit,
    bool Enabled,
    string FilePath);

public sealed record LinuxBrowserExtension(
    string Browser,
    string Profile,
    string ExtensionId,
    string Name,
    string Version,
    string InstallPath);

public sealed record LinuxLockingProcess(
    int Pid,
    string ProcessName,
    string CommandLine,
    string LockedPath);

public sealed record LinuxUninstallResult(
    bool Success,
    string PackageName,
    LinuxPackageSource Source,
    string CommandPreview,
    int ExitCode,
    string StdOut,
    string StdErr,
    bool DryRun,
    int QuarantinedLeftoversCount);

public sealed record LinuxQuarantineRestoreResult(
    bool Success,
    string BatchId,
    int RestoredCount,
    int FailedCount,
    string Message);

public sealed record LinuxCliCommandSpec(
    string Command,
    LinuxPackageSource? SourceFilter,
    string? FilterText,
    string? TargetArgument,
    string? ExportPath,
    string ExportFormat,
    bool JsonOutput,
    bool DryRun,
    bool AssumeYes,
    bool PurgeLeftovers,
    bool UseElevation,
    string? ParseError);
