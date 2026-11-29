namespace ZeroTrace.Core.Models;

public enum TransactionStatus
{
    InProgress,
    Completed,
    CompletedRebootRequired,
    Restored,
    Failed
}

public sealed record QuarantinedEntry
{
    public required LeftoverKind Kind { get; init; }
    public required string OriginalPath { get; init; }
    public string? QuarantinedPath { get; init; }
    public bool QueuedForRebootDeletion { get; init; }
    public long SizeBytes { get; init; }
}

public sealed record RollbackTransaction
{
    public required string TransactionId { get; init; }
    public required string AppId { get; init; }
    public required string AppName { get; init; }
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public TransactionStatus Status { get; init; } = TransactionStatus.InProgress;
    public string? RestorePointDescription { get; init; }
    public string? RegistryBackupFile { get; init; }
    public string QuarantineDirectory { get; init; } = string.Empty;
    public List<QuarantinedEntry> Entries { get; init; } = [];
    public List<string> Errors { get; init; } = [];
}
