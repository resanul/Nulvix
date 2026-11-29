namespace ZeroTrace.Core.Models;

public sealed record UninstallManifest
{
    public required string ManifestId { get; init; }
    public required string AppName { get; init; }
    public string? Publisher { get; init; }
    public string? InstallerPath { get; init; }
    public DateTimeOffset RecordedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public List<string> CreatedFiles { get; init; } = [];
    public List<string> CreatedDirectories { get; init; } = [];
    public List<string> CreatedRegistryKeys { get; init; } = [];
    public List<string> CreatedServices { get; init; } = [];
    public List<string> CreatedScheduledTasks { get; init; } = [];
}
