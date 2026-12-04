using System.Text.RegularExpressions;
using Nulvix.Core.Models;

namespace Nulvix.Core.Installers;

public sealed record UninstallCommand(string FileName, string Arguments, bool IsSilent);

public static partial class InstallerDetector
{
    [GeneratedRegex(@"\{[0-9A-Fa-f]{8}-(?:[0-9A-Fa-f]{4}-){3}[0-9A-Fa-f]{12}\}", RegexOptions.Compiled)]
    private static partial Regex GuidRegex();

    public static InstallerFramework DetectFramework(
        string? uninstallString,
        string? quietUninstallString,
        string? productCode,
        AppSource source,
        string? wingetId = null)
    {
        if (source == AppSource.AppxUwp) return InstallerFramework.Appx;

        var combined = $"{uninstallString} {quietUninstallString}".Trim();

        if (!string.IsNullOrWhiteSpace(productCode)
            || combined.Contains("msiexec", StringComparison.OrdinalIgnoreCase))
        {
            return InstallerFramework.Msi;
        }

        if (combined.Contains("unins000", StringComparison.OrdinalIgnoreCase)
            || combined.Contains("inno", StringComparison.OrdinalIgnoreCase)
            || combined.Contains("/VERYSILENT", StringComparison.OrdinalIgnoreCase))
        {
            return InstallerFramework.InnoSetup;
        }

        if (combined.Contains("Update.exe", StringComparison.OrdinalIgnoreCase)
            && combined.Contains("--uninstall", StringComparison.OrdinalIgnoreCase))
        {
            return InstallerFramework.Squirrel;
        }

        if (combined.Contains("InstallShield", StringComparison.OrdinalIgnoreCase)
            || combined.Contains("ISSetup", StringComparison.OrdinalIgnoreCase))
        {
            return InstallerFramework.InstallShield;
        }

        if (combined.Contains("Package Cache", StringComparison.OrdinalIgnoreCase)
            && combined.Contains("/uninstall", StringComparison.OrdinalIgnoreCase))
        {
            return InstallerFramework.WixBurn;
        }

        if (combined.Contains("uninst.exe", StringComparison.OrdinalIgnoreCase)
            || combined.Contains("uninstall.exe", StringComparison.OrdinalIgnoreCase)
            || combined.Contains("NSIS", StringComparison.OrdinalIgnoreCase))
        {
            return InstallerFramework.Nsis;
        }

        if (!string.IsNullOrWhiteSpace(wingetId))
        {
            return InstallerFramework.Winget;
        }

        return InstallerFramework.Unknown;
    }

    public static string? ExtractProductCode(string? uninstallString, string? keyName)
    {
        if (!string.IsNullOrWhiteSpace(keyName))
        {
            var m = GuidRegex().Match(keyName);
            if (m.Success) return m.Value.ToUpperInvariant();
        }
        if (!string.IsNullOrWhiteSpace(uninstallString))
        {
            var m = GuidRegex().Match(uninstallString);
            if (m.Success) return m.Value.ToUpperInvariant();
        }
        return null;
    }

    public static UninstallCommand? BuildCommand(InstalledApp app, bool silent)
    {
        if (app.Source == AppSource.AppxUwp) return null; // Handled via WinRT PackageManager

        if (silent && !string.IsNullOrWhiteSpace(app.QuietUninstallString))
        {
            var (exe, args) = SplitCommandLine(app.QuietUninstallString);
            if (!string.IsNullOrWhiteSpace(exe)) return new UninstallCommand(exe, args, IsSilent: true);
        }

        if (app.Framework == InstallerFramework.Msi && !string.IsNullOrWhiteSpace(app.ProductCode))
        {
            var args = silent
                ? $"/x {app.ProductCode} /qn /norestart"
                : $"/x {app.ProductCode}";
            return new UninstallCommand("msiexec.exe", args, silent);
        }

        if (!string.IsNullOrWhiteSpace(app.UninstallString))
        {
            var raw = app.UninstallString.Trim();
            if (raw.StartsWith("steam://", StringComparison.OrdinalIgnoreCase) ||
                raw.StartsWith("com.epicgames.launcher://", StringComparison.OrdinalIgnoreCase))
            {
                return new UninstallCommand("cmd.exe", $"/c start \"\" \"{raw}\"", IsSilent: false);
            }

            if (app.Source == AppSource.Scoop)
            {
                return new UninstallCommand("cmd.exe", $"/c {raw}", IsSilent: silent);
            }

            var (exe, baseArgs) = SplitCommandLine(raw);
            if (string.IsNullOrWhiteSpace(exe)) return null;

            if (!silent)
            {
                return new UninstallCommand(exe, baseArgs, IsSilent: false);
            }

            var silentSuffix = app.Framework switch
            {
                InstallerFramework.InnoSetup => "/VERYSILENT /SUPPRESSMSGBOXES /NORESTART",
                InstallerFramework.Nsis => "/S",
                InstallerFramework.InstallShield => "/s /v\"/qn /norestart\"",
                InstallerFramework.WixBurn => "/uninstall /quiet /norestart",
                InstallerFramework.Squirrel => baseArgs.Contains("--uninstall", StringComparison.OrdinalIgnoreCase)
                    ? "-s"
                    : "--uninstall -s",
                _ => string.Empty
            };

            var finalArgs = string.IsNullOrWhiteSpace(baseArgs)
                ? silentSuffix
                : string.IsNullOrWhiteSpace(silentSuffix)
                    ? baseArgs
                    : $"{baseArgs} {silentSuffix}";

            return new UninstallCommand(exe, finalArgs.Trim(), !string.IsNullOrWhiteSpace(silentSuffix));
        }

        if (silent && !string.IsNullOrWhiteSpace(app.WingetId))
        {
            return new UninstallCommand(
                "winget.exe",
                $"uninstall --id \"{app.WingetId}\" --silent --accept-source-agreements",
                IsSilent: true);
        }

        return null;
    }

    public static (string Executable, string Arguments) SplitCommandLine(string commandLine)
    {
        var trimmed = commandLine.Trim();
        if (string.IsNullOrEmpty(trimmed)) return (string.Empty, string.Empty);

        if (trimmed.StartsWith('"'))
        {
            var endQuote = trimmed.IndexOf('"', 1);
            if (endQuote > 1)
            {
                var exe = trimmed[1..endQuote].Trim();
                var args = trimmed[(endQuote + 1)..].Trim();
                return (exe, args);
            }
        }

        // Handle unquoted paths containing spaces by locating .exe / .msi / .bat / .cmd
        var extMatch = Regex.Match(trimmed, @"^(.+?\.(?:exe|msi|bat|cmd))(?:\s+(.*))?$", RegexOptions.IgnoreCase);
        if (extMatch.Success)
        {
            return (extMatch.Groups[1].Value.Trim(), extMatch.Groups[2].Value.Trim());
        }

        var firstSpace = trimmed.IndexOf(' ');
        return firstSpace < 0
            ? (trimmed, string.Empty)
            : (trimmed[..firstSpace].Trim(), trimmed[(firstSpace + 1)..].Trim());
    }
}
