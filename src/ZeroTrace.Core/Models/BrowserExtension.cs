namespace ZeroTrace.Core.Models;

public sealed record BrowserExtension
{
    public required string Id { get; init; }
    public required string ExtensionId { get; init; }
    public required string Browser { get; init; }
    public required string BrowserKey { get; init; }
    public required string ProfileName { get; init; }
    public required string ProfilePath { get; init; }
    public required string Name { get; init; }
    public string Version { get; init; } = string.Empty;
    public string Description { get; init; } = string.Empty;
    public string? IconBase64 { get; init; }
    public string InstallPath { get; init; } = string.Empty;
    public string? DataPath { get; init; }
    public long EstimatedSizeBytes { get; init; }
    public bool IsEnabled { get; init; } = true;
    public bool IsSystemOrBuiltin { get; init; }
}
