namespace ZeroTrace.Core.Models;

public sealed record UpdateInfo
{
    public required string CurrentVersion { get; init; }
    public required string LatestVersion { get; init; }
    public required bool UpdateAvailable { get; init; }
    public required string ReleaseTag { get; init; }
    public required string ReleaseUrl { get; init; }
    public string? DownloadUrl { get; init; }
    public string? InstallerFileName { get; init; }
    public long InstallerSizeBytes { get; init; }
    public string? ReleaseNotes { get; init; }
    public string? PublishedAt { get; init; }
    public required DateTime CheckedAtUtc { get; init; }
    public string? Error { get; init; }
}

public sealed record UpdateInstallResult
{
    public required bool Started { get; init; }
    public string? InstallerPath { get; init; }
    public string? Error { get; init; }
}
