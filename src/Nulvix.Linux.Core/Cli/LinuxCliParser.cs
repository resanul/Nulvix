using Nulvix.Linux.Core.Models;

namespace Nulvix.Linux.Core.Cli;

public static class LinuxCliParser
{
    public static LinuxCliCommandSpec Parse(string[] args)
    {
        var command = "help";
        LinuxPackageSource? sourceFilter = null;
        string? filterText = null;
        string? targetArg = null;
        string? exportPath = null;
        var exportFormat = "json";
        var jsonOutput = false;
        var dryRun = false;
        var assumeYes = false;
        var purgeLeftovers = false;
        var useElevation = false;

        for (var i = 0; i < args.Length; i++)
        {
            var arg = args[i];

            if (arg is "-h" or "--help")
            {
                command = "help";
            }
            else if (arg is "-v" or "--version")
            {
                command = "version";
            }
            else if (arg == "--distro")
            {
                command = "distro";
            }
            else if (arg == "--list")
            {
                command = "list";
            }
            else if (arg == "--quarantine-list")
            {
                command = "quarantine-list";
            }
            else if (arg == "--startup-list")
            {
                command = "startup-list";
            }
            else if (arg == "--extensions-list")
            {
                command = "extensions-list";
            }
            else if (arg == "--json")
            {
                jsonOutput = true;
            }
            else if (arg == "--dry-run")
            {
                dryRun = true;
            }
            else if (arg is "-y" or "--yes")
            {
                assumeYes = true;
            }
            else if (arg == "--purge-leftovers")
            {
                purgeLeftovers = true;
            }
            else if (arg is "--sudo" or "--elevate")
            {
                useElevation = true;
            }
            else if (TryReadFlagValue(args, ref i, "--source", out var srcVal))
            {
                if (!TryParseSource(srcVal, out sourceFilter))
                {
                    return ErrorSpec($"Invalid --source value '{srcVal}'. Expected: all, apt, rpm, flatpak, snap, appimage.");
                }
            }
            else if (TryReadFlagValue(args, ref i, "--filter", out var fltVal))
            {
                filterText = fltVal;
            }
            else if (TryReadFlagValue(args, ref i, "--export", out var expVal))
            {
                command = "export";
                exportPath = expVal;
            }
            else if (TryReadFlagValue(args, ref i, "--format", out var fmtVal))
            {
                var lower = fmtVal.ToLowerInvariant();
                if (lower is not ("json" or "csv"))
                {
                    return ErrorSpec($"Invalid --format value '{fmtVal}'. Expected: json or csv.");
                }
                exportFormat = lower;
            }
            else if (TryReadFlagValue(args, ref i, "--scan-leftovers", out var scanTarget))
            {
                command = "scan-leftovers";
                targetArg = scanTarget;
            }
            else if (TryReadFlagValue(args, ref i, "--uninstall", out var uninstTarget))
            {
                command = "uninstall";
                targetArg = uninstTarget;
            }
            else if (TryReadFlagValue(args, ref i, "--quarantine-restore", out var batchTarget))
            {
                command = "quarantine-restore";
                targetArg = batchTarget;
            }
            else if (TryReadFlagValue(args, ref i, "--who-locks", out var lockPath))
            {
                command = "who-locks";
                targetArg = lockPath;
            }
            else if (arg.StartsWith('-'))
            {
                return ErrorSpec($"Unknown flag '{arg}'. Run nulvix-cli --help for usage.");
            }
            else
            {
                return ErrorSpec($"Unexpected positional argument '{arg}'.");
            }
        }

        if (command is "scan-leftovers" or "uninstall" or "quarantine-restore" or "who-locks" &&
            string.IsNullOrWhiteSpace(targetArg))
        {
            return ErrorSpec($"Missing target argument for --{command}.");
        }

        if (command == "export" && string.IsNullOrWhiteSpace(exportPath))
        {
            return ErrorSpec("Missing output file path for --export.");
        }

        return new LinuxCliCommandSpec(
            Command: command,
            SourceFilter: sourceFilter,
            FilterText: filterText,
            TargetArgument: targetArg,
            ExportPath: exportPath,
            ExportFormat: exportFormat,
            JsonOutput: jsonOutput,
            DryRun: dryRun,
            AssumeYes: assumeYes,
            PurgeLeftovers: purgeLeftovers,
            UseElevation: useElevation,
            ParseError: null);
    }

    private static bool TryReadFlagValue(string[] args, ref int index, string flagName, out string value)
    {
        var current = args[index];
        var prefix = flagName + "=";
        if (current.StartsWith(prefix, StringComparison.Ordinal))
        {
            value = current[prefix.Length..];
            return true;
        }

        if (current == flagName)
        {
            if (index + 1 < args.Length && !args[index + 1].StartsWith('-'))
            {
                value = args[++index];
                return true;
            }

            value = string.Empty;
            return true;
        }

        value = string.Empty;
        return false;
    }

    private static bool TryParseSource(string raw, out LinuxPackageSource? parsed)
    {
        switch (raw.Trim().ToLowerInvariant())
        {
            case "all":
            case "auto":
                parsed = null;
                return true;
            case "apt":
            case "dpkg":
                parsed = LinuxPackageSource.Apt;
                return true;
            case "rpm":
            case "dnf":
            case "yum":
                parsed = LinuxPackageSource.Rpm;
                return true;
            case "flatpak":
                parsed = LinuxPackageSource.Flatpak;
                return true;
            case "snap":
                parsed = LinuxPackageSource.Snap;
                return true;
            case "appimage":
                parsed = LinuxPackageSource.AppImage;
                return true;
            default:
                parsed = null;
                return false;
        }
    }

    private static LinuxCliCommandSpec ErrorSpec(string message) =>
        new("error", null, null, null, null, "json", false, false, false, false, false, message);
}
