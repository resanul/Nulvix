namespace ZeroTrace.Core.Models;

public enum LeftoverKind
{
    File,
    Directory,
    RegistryKey,
    RegistryValue,
    WindowsService,
    ScheduledTask,
    ShellExtension,
    Shortcut
}

public enum RiskTier
{
    /// <summary>High confidence (score >= 80), verified non-system, pre-selected for cleanup.</summary>
    Safe,

    /// <summary>Medium confidence (score 40..79) or shared publisher; unchecked by default.</summary>
    Review,

    /// <summary>System/OS-protected, Microsoft-signed, or blocklisted; locked and unselectable.</summary>
    Protected
}

public sealed record LeftoverItem
{
    public required string Id { get; init; }
    public required LeftoverKind Kind { get; init; }
    public required string TargetPath { get; init; }
    public string? ValueName { get; init; }
    public long SizeBytes { get; init; }
    public int ConfidenceScore { get; init; }
    public required RiskTier Risk { get; init; }
    public required string Reason { get; init; }
    public bool FromInstallMonitor { get; init; }
    public bool IsSelectedByDefault => Risk == RiskTier.Safe;
}
