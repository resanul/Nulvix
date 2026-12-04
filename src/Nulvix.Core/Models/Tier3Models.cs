using System.Text.Json.Serialization;

namespace Nulvix.Core.Models;

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum BinaryTrustStatus
{
    VerifiedSigned,
    Unsigned,
    MissingBinary,
    Unknown
}

public sealed record BinaryTrustInfo(
    string AppId,
    string AppName,
    string? ExecutablePath,
    BinaryTrustStatus Status,
    string? SignerSubject,
    string? SignerThumbprint,
    string? Sha256,
    string? Note = null);

public sealed record ShellIntegrationStatus(
    bool IsEnabled,
    string ExecutablePath,
    string? Error = null);

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum SafeHygieneKind
{
    BrokenShortcut,
    EmptyFolder,
    StaleTempFile
}

public sealed record SafeHygieneItem(
    string Id,
    SafeHygieneKind Kind,
    string DisplayName,
    string TargetPath,
    long SizeBytes,
    string Reason);

public sealed record ShellLaunchContext(
    string? Mode,
    string? TargetPath);
