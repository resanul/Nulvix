using System.Text.Json.Serialization;

namespace Nulvix.Core.Models;

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum DebloatCategory
{
    SafeBloatware,
    OemTrialware,
    OptionalMicrosoft
}

public sealed record DebloatPresetItem(
    string Id,
    string DisplayName,
    string PackagePattern,
    DebloatCategory Category,
    string Description,
    string SafetyNote,
    bool IsInstalled,
    InstalledApp? MatchedApp);

public sealed record ExportAppListResult(
    bool Saved,
    string? Path,
    string Format,
    int AppCount,
    string? Error = null);

public sealed record ExportAppRow(
    string Id,
    string DisplayName,
    string Publisher,
    string Version,
    string Source,
    string Framework,
    long EstimatedSizeBytes,
    string? InstallLocation,
    string? WingetId,
    bool SupportsSilentUninstall);

public sealed record WingetExportPackage(string PackageIdentifier);

public sealed record WingetExportSourceDetails(string Name, string Type);

public sealed record WingetExportSource(
    IReadOnlyList<WingetExportPackage> Packages,
    WingetExportSourceDetails SourceDetails);

public sealed record WingetExportDocument(
    string Schema,
    DateTimeOffset CreationDate,
    IReadOnlyList<WingetExportSource> Sources);
