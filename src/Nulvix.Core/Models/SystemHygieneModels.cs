namespace Nulvix.Core.Models;

public sealed record StartupEntry
{
    public required string Id { get; init; }
    public required string Name { get; init; }
    public required string Command { get; init; }
    public string? ExecutablePath { get; init; }
    public required string Location { get; init; }
    public required string Scope { get; init; } // "HKCU" | "HKLM" | "StartupFolder"
    public required bool IsEnabled { get; init; }
    public bool TargetMissing { get; init; }
    public string? Publisher { get; init; }
    public bool IsProtected { get; init; }
    public string? RegistryKeyPath { get; init; }
    public string? ValueName { get; init; }
}

public sealed record ManagedScheduledTask
{
    public required string Id { get; init; }
    public required string TaskPath { get; init; }
    public required string Name { get; init; }
    public string? Author { get; init; }
    public required string State { get; init; }
    public required string Command { get; init; }
    public string? NextRunTime { get; init; }
    public required bool IsEnabled { get; init; }
    public bool IsSystemTask { get; init; }
    public bool IsProtected { get; init; }
}

public sealed record ContextMenuEntry
{
    public required string Id { get; init; }
    public required string Name { get; init; }
    public required string TargetScope { get; init; } // "All Files" | "Folders" | "Directory Background"
    public required string RegistryPath { get; init; }
    public string? Command { get; init; }
    public required string HandlerType { get; init; } // "Shell" | "ShellEx"
    public required bool IsEnabled { get; init; }
    public bool IsProtected { get; init; }
    public bool TargetMissing { get; init; }
}

public sealed record SystemHygieneActionResult
{
    public required bool Succeeded { get; init; }
    public string? Message { get; init; }
    public bool RequiresElevation { get; init; }
    public string? Error { get; init; }
}

public sealed record OrphanedTraceItem
{
    public required string Id { get; init; }
    public required string Kind { get; init; } // "OrphanedFolder" | "BrokenRegistryEntry"
    public required string DisplayName { get; init; }
    public required string TargetPath { get; init; }
    public required string Category { get; init; }
    public long SizeBytes { get; init; }
    public required RiskTier Confidence { get; init; }
    public required string Reason { get; init; }
}

public sealed record HunterTargetInfo
{
    public required int ProcessId { get; init; }
    public required string ProcessName { get; init; }
    public string? WindowTitle { get; init; }
    public string? ExecutablePath { get; init; }
    public string? InstallDirectory { get; init; }
    public string? Publisher { get; init; }
    public string? FileDescription { get; init; }
    public string? Sha256 { get; init; }
    public bool IsCriticalProcess { get; init; }
    public string? MatchedAppId { get; init; }
    public string? MatchedAppName { get; init; }
}
