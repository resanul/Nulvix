using System.Globalization;
using System.Reflection;
using System.Text;
using System.Text.Json;
using Nulvix.Linux.Core.Discovery;
using Nulvix.Linux.Core.Distro;
using Nulvix.Linux.Core.Models;
using Nulvix.Linux.Core.Quarantine;
using Nulvix.Linux.Core.Residuals;
using Nulvix.Linux.Core.System;
using Nulvix.Linux.Core.Uninstall;

namespace Nulvix.Linux.Core.Cli;

public static class LinuxCliRunner
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = true
    };

    public static async Task<int> RunAsync(string[] args, CancellationToken ct = default)
    {
        var spec = LinuxCliParser.Parse(args);
        if (!string.IsNullOrWhiteSpace(spec.ParseError))
        {
            await Console.Error.WriteLineAsync($"Error: {spec.ParseError}").ConfigureAwait(false);
            return 2;
        }

        switch (spec.Command)
        {
            case "help":
                PrintHelp();
                return 0;

            case "version":
                var version = typeof(LinuxCliRunner).Assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion
                    ?? "2.0.0-alpha.1";
                Console.WriteLine($"nulvix-cli {version}");
                return 0;

            case "distro":
            {
                var info = LinuxDistroDetector.Detect();
                if (spec.JsonOutput)
                {
                    Console.WriteLine(JsonSerializer.Serialize(info, JsonOptions));
                }
                else
                {
                    Console.WriteLine($"Distro: {info.PrettyName} (id={info.Id}, family={info.Family})");
                    Console.WriteLine($"Primary Package Manager: {info.PrimaryPackageManager}");
                    Console.WriteLine($"Tools: apt-get={info.AvailableTools.AptGet}, dpkg={info.AvailableTools.DpkgQuery}, dnf={info.AvailableTools.Dnf}, rpm={info.AvailableTools.Rpm}, flatpak={info.AvailableTools.Flatpak}, snap={info.AvailableTools.Snap}, pkexec={info.AvailableTools.Pkexec}");
                }
                return 0;
            }

            case "list":
            {
                var apps = await FilterAppsAsync(spec, ct).ConfigureAwait(false);
                if (spec.JsonOutput)
                {
                    Console.WriteLine(JsonSerializer.Serialize(apps, JsonOptions));
                }
                else
                {
                    Console.WriteLine($"Found {apps.Count} installed package(s):");
                    foreach (var app in apps)
                    {
                        Console.WriteLine($"  [{app.Source}] {app.Name} ({app.Version}) - {FormatBytes(app.EstimatedSizeBytes)}");
                    }
                }
                return 0;
            }

            case "export":
            {
                var apps = await FilterAppsAsync(spec, ct).ConfigureAwait(false);
                var payload = spec.ExportFormat == "csv"
                    ? BuildCsv(apps)
                    : JsonSerializer.Serialize(apps, JsonOptions);

                var dir = Path.GetDirectoryName(Path.GetFullPath(spec.ExportPath!));
                if (!string.IsNullOrWhiteSpace(dir))
                {
                    Directory.CreateDirectory(dir);
                }

                await File.WriteAllTextAsync(spec.ExportPath!, payload, ct).ConfigureAwait(false);
                Console.WriteLine($"Exported {apps.Count} package(s) to {spec.ExportPath} ({spec.ExportFormat}).");
                return 0;
            }

            case "scan-leftovers":
            {
                var leftovers = LinuxResidualScanner.ScanForApp(spec.TargetArgument!);
                if (spec.JsonOutput)
                {
                    Console.WriteLine(JsonSerializer.Serialize(leftovers, JsonOptions));
                }
                else
                {
                    Console.WriteLine($"Found {leftovers.Count} residual path(s) for '{spec.TargetArgument}':");
                    foreach (var item in leftovers)
                    {
                        Console.WriteLine($"  [{item.Confidence}] ({item.Category}) {item.Path} - {FormatBytes(item.SizeBytes)}");
                    }
                }
                return 0;
            }

            case "uninstall":
            {
                if (!spec.DryRun && !spec.AssumeYes)
                {
                    await Console.Error.WriteLineAsync("Refusing destructive uninstall without --yes (or pass --dry-run to preview).").ConfigureAwait(false);
                    return 2;
                }

                var result = await LinuxUninstallEngine.UninstallAsync(
                    packageName: spec.TargetArgument!,
                    sourceOverride: spec.SourceFilter,
                    purgeLeftovers: spec.PurgeLeftovers,
                    dryRun: spec.DryRun,
                    useElevation: spec.UseElevation,
                    preferPkexec: false,
                    ct: ct).ConfigureAwait(false);

                if (spec.JsonOutput)
                {
                    Console.WriteLine(JsonSerializer.Serialize(result, JsonOptions));
                }
                else
                {
                    Console.WriteLine(result.Success ? result.StdOut : result.StdErr);
                }
                return result.Success ? 0 : (result.ExitCode == 0 ? 1 : result.ExitCode);
            }

            case "quarantine-list":
            {
                var batches = LinuxQuarantineService.ListBatches();
                if (spec.JsonOutput)
                {
                    Console.WriteLine(JsonSerializer.Serialize(batches, JsonOptions));
                }
                else
                {
                    Console.WriteLine($"Quarantine batches: {batches.Count}");
                    foreach (var b in batches)
                    {
                        Console.WriteLine($"  {b.BatchId} | {b.AppName} | {b.Entries.Count} item(s) | {b.CreatedAtUtc:O}");
                    }
                }
                return 0;
            }

            case "quarantine-restore":
            {
                var restoreResult = await LinuxQuarantineService.RestoreBatchAsync(spec.TargetArgument!, ct: ct).ConfigureAwait(false);
                if (spec.JsonOutput)
                {
                    Console.WriteLine(JsonSerializer.Serialize(restoreResult, JsonOptions));
                }
                else
                {
                    Console.WriteLine(restoreResult.Message);
                }
                return restoreResult.Success ? 0 : 1;
            }

            case "startup-list":
            {
                var items = await LinuxStartupManager.EnumerateAllAsync(ct: ct).ConfigureAwait(false);
                if (spec.JsonOutput)
                {
                    Console.WriteLine(JsonSerializer.Serialize(items, JsonOptions));
                }
                else
                {
                    Console.WriteLine($"Startup & systemd items: {items.Count}");
                    foreach (var item in items)
                    {
                        Console.WriteLine($"  [{item.Source}] {(item.Enabled ? "enabled" : "disabled")} | {item.Name} -> {item.CommandOrUnit}");
                    }
                }
                return 0;
            }

            case "extensions-list":
            {
                var exts = LinuxBrowserExtensionScanner.ScanAll();
                if (spec.JsonOutput)
                {
                    Console.WriteLine(JsonSerializer.Serialize(exts, JsonOptions));
                }
                else
                {
                    Console.WriteLine($"Browser extensions: {exts.Count}");
                    foreach (var ext in exts)
                    {
                        Console.WriteLine($"  [{ext.Browser} / {ext.Profile}] {ext.Name} ({ext.Version}) [{ext.ExtensionId}]");
                    }
                }
                return 0;
            }

            case "who-locks":
            {
                var locks = LinuxForceUnlocker.FindLockingProcesses(spec.TargetArgument!);
                if (spec.JsonOutput)
                {
                    Console.WriteLine(JsonSerializer.Serialize(locks, JsonOptions));
                }
                else
                {
                    Console.WriteLine($"Processes holding '{spec.TargetArgument}': {locks.Count}");
                    foreach (var proc in locks)
                    {
                        Console.WriteLine($"  PID {proc.Pid} ({proc.ProcessName}): {proc.LockedPath}");
                    }
                }
                return 0;
            }

            default:
                PrintHelp();
                return 0;
        }
    }

    private static async Task<IReadOnlyList<LinuxInstalledApp>> FilterAppsAsync(LinuxCliCommandSpec spec, CancellationToken ct)
    {
        var apps = await LinuxPackageEnumerator.EnumerateAllAsync(spec.SourceFilter, ct).ConfigureAwait(false);
        if (string.IsNullOrWhiteSpace(spec.FilterText))
        {
            return apps;
        }

        return apps
            .Where(a => a.Name.Contains(spec.FilterText, StringComparison.OrdinalIgnoreCase) ||
                        a.Publisher.Contains(spec.FilterText, StringComparison.OrdinalIgnoreCase))
            .ToArray();
    }

    private static string BuildCsv(IReadOnlyList<LinuxInstalledApp> apps)
    {
        var sb = new StringBuilder();
        sb.AppendLine("Id,Name,Version,Publisher,Source,EstimatedSizeBytes,InstallPath");
        foreach (var a in apps)
        {
            sb.AppendLine(string.Join(',',
                EscapeCsv(a.Id),
                EscapeCsv(a.Name),
                EscapeCsv(a.Version),
                EscapeCsv(a.Publisher),
                a.Source.ToString(),
                a.EstimatedSizeBytes.ToString(CultureInfo.InvariantCulture),
                EscapeCsv(a.InstallPath)));
        }
        return sb.ToString();
    }

    private static string EscapeCsv(string val)
    {
        if (val.Contains('"') || val.Contains(',') || val.Contains('\n'))
        {
            return $"\"{val.Replace("\"", "\"\"")}\"";
        }
        return val;
    }

    private static string FormatBytes(long bytes)
    {
        if (bytes >= 1024L * 1024L * 1024L)
        {
            return $"{bytes / (1024.0 * 1024.0 * 1024.0):F2} GB";
        }
        if (bytes >= 1024L * 1024L)
        {
            return $"{bytes / (1024.0 * 1024.0):F1} MB";
        }
        if (bytes >= 1024L)
        {
            return $"{bytes / 1024.0:F0} KB";
        }
        return $"{bytes} B";
    }

    private static void PrintHelp()
    {
        Console.WriteLine("""
Nulvix Uninstaller CLI (Linux Edition — Debian/Ubuntu/Mint + Rocky/RHEL/Fedora)

Usage:
  nulvix-cli [command] [options]

Commands:
  --help, -h                        Show this help message
  --version, -v                     Show Nulvix CLI version
  --distro [--json]                 Detect Linux distribution & available package managers
  --list [--source=...] [--filter=q] [--json]
                                    List installed packages (apt, rpm, flatpak, snap, appimage)
  --export <path> [--format=json|csv] [--source=...] [--filter=q]
                                    Export installed package inventory
  --scan-leftovers <app> [--json]   Scan user XDG & system residual paths safely
  --uninstall <pkg> [--source=...] [--purge-leftovers] [--dry-run] [--yes] [--sudo] [--json]
                                    Purge package and optionally quarantine residuals
  --quarantine-list [--json]        List recoverable quarantine batches
  --quarantine-restore <batchId> [--json]
                                    Restore quarantined files back to original paths
  --startup-list [--json]           List XDG autostart entries & systemd service units
  --extensions-list [--json]        List Chrome, Chromium, Brave, Edge & Firefox extensions
  --who-locks <path> [--json]       Find Linux PIDs holding open file descriptors via /proc
""");
    }
}
