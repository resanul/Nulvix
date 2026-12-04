using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Nulvix.Core.Models;

namespace Nulvix.Core.Cli;

public enum NulvixCliCommand
{
    None,
    Help,
    List,
    Export,
    ScanOrphans,
    Uninstall
}

public sealed record NulvixCliOptions(
    NulvixCliCommand Command,
    string? Pattern = null,
    string? ExportPath = null,
    string Format = "json",
    bool Silent = false,
    bool CleanSafe = false,
    bool JsonOutput = false);

/// <summary>
/// Parses headless automation flags and produces JSON, CSV, or Winget-compatible app inventory exports.
/// </summary>
public static class NulvixCliParser
{
    private static readonly JsonSerializerOptions JsonPretty = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        WriteIndented = true
    };

    public static NulvixCliOptions Parse(string[] args)
    {
        if (args is null || args.Length == 0)
            return new NulvixCliOptions(NulvixCliCommand.None);

        var command = NulvixCliCommand.None;
        string? pattern = null;
        string? exportPath = null;
        string format = "json";
        bool silent = false;
        bool cleanSafe = false;
        bool jsonOutput = false;

        for (int i = 0; i < args.Length; i++)
        {
            var arg = args[i].Trim();
            if (arg.Equals("--help", StringComparison.OrdinalIgnoreCase) ||
                arg.Equals("-h", StringComparison.OrdinalIgnoreCase) ||
                arg.Equals("/?", StringComparison.OrdinalIgnoreCase))
            {
                return new NulvixCliOptions(NulvixCliCommand.Help);
            }

            if (arg.Equals("--list", StringComparison.OrdinalIgnoreCase) ||
                arg.Equals("list", StringComparison.OrdinalIgnoreCase))
            {
                command = NulvixCliCommand.List;
            }
            else if (arg.Equals("--scan-orphans", StringComparison.OrdinalIgnoreCase))
            {
                command = NulvixCliCommand.ScanOrphans;
            }
            else if (arg.Equals("--export", StringComparison.OrdinalIgnoreCase) ||
                     arg.Equals("export", StringComparison.OrdinalIgnoreCase))
            {
                command = NulvixCliCommand.Export;
                if (i + 1 < args.Length && !args[i + 1].StartsWith('-'))
                {
                    exportPath = args[++i];
                }
            }
            else if (arg.Equals("--uninstall", StringComparison.OrdinalIgnoreCase) ||
                     arg.Equals("uninstall", StringComparison.OrdinalIgnoreCase))
            {
                command = NulvixCliCommand.Uninstall;
                if (i + 1 < args.Length && !args[i + 1].StartsWith('-'))
                {
                    pattern = args[++i];
                }
            }
            else if (arg.Equals("--format", StringComparison.OrdinalIgnoreCase) && i + 1 < args.Length)
            {
                format = args[++i].Trim().ToLowerInvariant();
            }
            else if (arg.Equals("--silent", StringComparison.OrdinalIgnoreCase))
            {
                silent = true;
            }
            else if (arg.Equals("--clean-safe", StringComparison.OrdinalIgnoreCase))
            {
                cleanSafe = true;
            }
            else if (arg.Equals("--json", StringComparison.OrdinalIgnoreCase))
            {
                jsonOutput = true;
            }
        }

        if (format is not ("json" or "csv" or "winget"))
        {
            format = "json";
        }

        return new NulvixCliOptions(command, pattern, exportPath, format, silent, cleanSafe, jsonOutput);
    }

    public static bool MatchesWildcard(string? value, string pattern)
    {
        if (string.IsNullOrWhiteSpace(value) || string.IsNullOrWhiteSpace(pattern))
            return false;

        var regexPattern = "^" + Regex.Escape(pattern.Trim())
            .Replace(@"\*", ".*")
            .Replace(@"\?", ".") + "$";
        return Regex.IsMatch(value, regexPattern, RegexOptions.IgnoreCase);
    }

    public static string FormatAppExport(IReadOnlyList<InstalledApp> apps, string format)
    {
        var normalized = (format ?? "json").Trim().ToLowerInvariant();
        if (normalized == "csv")
        {
            var sb = new StringBuilder();
            sb.AppendLine("Id,DisplayName,Publisher,Version,Source,Framework,EstimatedSizeBytes,InstallLocation,WingetId");
            foreach (var app in apps)
            {
                sb.AppendLine(string.Join(",",
                    CsvCell(app.Id),
                    CsvCell(app.DisplayName),
                    CsvCell(app.Publisher),
                    CsvCell(app.Version),
                    CsvCell(app.Source.ToString()),
                    CsvCell(app.Framework.ToString()),
                    app.EstimatedSizeBytes.ToString(),
                    CsvCell(app.InstallLocation),
                    CsvCell(app.WingetId)));
            }
            return sb.ToString();
        }

        if (normalized == "winget")
        {
            var packages = apps
                .Select(a => !string.IsNullOrWhiteSpace(a.WingetId)
                    ? a.WingetId!
                    : !string.IsNullOrWhiteSpace(a.PackageFamilyName)
                        ? a.PackageFamilyName!
                        : a.DisplayName)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .Select(id => new WingetExportPackage(id))
                .ToList();

            var payload = new WingetExportDocument(
                Schema: "https://aka.ms/winget-packages.schema.2.0.json",
                CreationDate: DateTimeOffset.UtcNow,
                Sources:
                [
                    new WingetExportSource(
                        Packages: packages,
                        SourceDetails: new WingetExportSourceDetails("winget", "Microsoft.PreIndexed.Package"))
                ]);
            return JsonSerializer.Serialize(payload, JsonPretty);
        }

        var exportRows = apps.Select(a => new ExportAppRow(
            a.Id,
            a.DisplayName,
            a.Publisher,
            a.Version,
            a.Source.ToString(),
            a.Framework.ToString(),
            a.EstimatedSizeBytes,
            a.InstallLocation,
            a.WingetId,
            a.SupportsSilentUninstall)).ToList();
        return JsonSerializer.Serialize(exportRows, JsonPretty);
    }

    private static string CsvCell(string? value)
    {
        if (string.IsNullOrEmpty(value)) return "";
        if (value.IndexOfAny([',', '"', '\r', '\n']) >= 0)
        {
            return $"\"{value.Replace("\"", "\"\"")}\"";
        }
        return value;
    }
}
