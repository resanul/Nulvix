namespace Nulvix.Core.Models;

public enum AppSource
{
    Win32Registry64,
    Win32Registry32,
    Win32UserRegistry,
    MsiProduct,
    AppxUwp,
    Winget,
    Steam,
    EpicGames,
    Scoop,
    Chocolatey,
    Portable
}

public enum InstallerFramework
{
    Unknown,
    Msi,
    InnoSetup,
    Nsis,
    InstallShield,
    WixBurn,
    Squirrel,
    Appx,
    Winget,
    Steam,
    EpicGames,
    Scoop,
    Chocolatey,
    Portable
}

public sealed record InstalledApp
{
    public required string Id { get; init; }
    public required string DisplayName { get; init; }
    public string Publisher { get; init; } = string.Empty;
    public string Version { get; init; } = string.Empty;
    public AppSource Source { get; init; }
    public InstallerFramework Framework { get; init; } = InstallerFramework.Unknown;
    public string? InstallLocation { get; init; }
    public string? UninstallString { get; init; }
    public string? QuietUninstallString { get; init; }
    public string? DisplayIcon { get; init; }
    public string? IconBase64 { get; init; }
    public string? RegistryKeyPath { get; init; }
    public string? ProductCode { get; init; }
    public string? PackageFullName { get; init; }
    public string? PackageFamilyName { get; init; }
    public string? WingetId { get; init; }
    public long EstimatedSizeBytes { get; init; }
    public DateTimeOffset? InstallDate { get; init; }
    public DateTimeOffset? LastUsedDate { get; init; }
    public bool IsSystemComponent { get; init; }
    public bool IsWindowsStoreApp => Source == AppSource.AppxUwp;
    public bool HasInstallMonitorManifest { get; init; }
    public bool SupportsSilentUninstall =>
        !string.IsNullOrWhiteSpace(QuietUninstallString)
        || Framework is InstallerFramework.Msi
            or InstallerFramework.InnoSetup
            or InstallerFramework.Nsis
            or InstallerFramework.InstallShield
            or InstallerFramework.WixBurn
            or InstallerFramework.Squirrel
            or InstallerFramework.Appx
            or InstallerFramework.Winget
            or InstallerFramework.Scoop
            or InstallerFramework.Chocolatey;
}
