using System.Security.Cryptography;
using Nulvix.Core.Models;
using Nulvix.Core.Safety;

namespace Nulvix.Core.SystemHygiene;

/// <summary>
/// Resolves a desktop window, process, or desktop shortcut captured by Hunter Mode against
/// Nulvix's installed app catalog and computes SHA-256 fingerprints for security inspection.
/// </summary>
public static class HunterTargetResolver
{
    private static readonly HashSet<string> OsShellProcesses = new(StringComparer.OrdinalIgnoreCase)
    {
        "explorer",
        "dwm",
        "shellexperiencehost",
        "startmenuexperiencehost",
        "searchhost",
        "searchapp",
        "applicationframehost",
        "taskmgr",
        "csrss",
        "winlogon",
        "svchost",
        "lsass",
        "services",
        "smss",
        "runtimebroker",
        "sihost",
        "ctfmon",
        "conhost",
        "openconsole",
        "cmd",
        "powershell",
        "pwsh",
        "msiexec",
        "rundll32",
        "dllhost"
    };

    public static bool IsOsShellOrGenericProcess(string? processName)
    {
        if (string.IsNullOrWhiteSpace(processName)) return false;
        var clean = Path.GetFileNameWithoutExtension(processName.Trim());
        return OsShellProcesses.Contains(clean);
    }

    public static bool IsGenericSystemDirectory(string? dirPath)
    {
        if (string.IsNullOrWhiteSpace(dirPath)) return true;
        var norm = SafetyGuard.NormalizeFilePath(dirPath);
        if (norm.Length <= 3 && norm.EndsWith(':')) return true; // Drive root like C:

        var winDir = SafetyGuard.NormalizeFilePath(Environment.GetFolderPath(Environment.SpecialFolder.Windows));
        if (string.IsNullOrWhiteSpace(winDir)) winDir = @"C:\Windows";

        if (norm.Equals(winDir, StringComparison.OrdinalIgnoreCase) ||
            norm.StartsWith(winDir + @"\", StringComparison.OrdinalIgnoreCase))
        {
            return true;
        }

        var genericDirs = new[]
        {
            Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
            Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),
            Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData),
            Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
            Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),
            Environment.GetFolderPath(Environment.SpecialFolder.CommonDesktopDirectory),
            Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs"),
            @"C:\Program Files",
            @"C:\Program Files (x86)",
            @"C:\ProgramData",
            @"C:\Users"
        };

        return genericDirs
            .Where(d => !string.IsNullOrWhiteSpace(d))
            .Select(SafetyGuard.NormalizeFilePath)
            .Any(g => norm.Equals(g, StringComparison.OrdinalIgnoreCase));
    }

    public static InstalledApp? MatchProcessToInstalledApp(
        string? executablePath,
        string? processName,
        string? publisher,
        IEnumerable<InstalledApp> installedApps)
    {
        var apps = installedApps as IReadOnlyList<InstalledApp> ?? installedApps.ToList();
        if (apps.Count == 0) return null;

        if (IsOsShellOrGenericProcess(processName))
        {
            return null;
        }

        if (!string.IsNullOrWhiteSpace(executablePath))
        {
            var normExe = SafetyGuard.NormalizeFilePath(executablePath);
            var exeFileName = Path.GetFileName(normExe);
            if (exeFileName.Equals("explorer.exe", StringComparison.OrdinalIgnoreCase))
            {
                return null;
            }

            // 1. Exact directory containment match against non-generic InstallLocation
            var dirMatch = apps
                .Where(a => !string.IsNullOrWhiteSpace(a.InstallLocation))
                .OrderByDescending(a => a.InstallLocation!.Length)
                .FirstOrDefault(a =>
                {
                    var normLoc = SafetyGuard.NormalizeFilePath(a.InstallLocation!);
                    return normLoc.Length >= 4 &&
                           !IsGenericSystemDirectory(normLoc) &&
                           normExe.StartsWith(normLoc + @"\", StringComparison.OrdinalIgnoreCase);
                });
            if (dirMatch is not null) return dirMatch;

            // 2. Match exact executable path against DisplayIcon/UninstallString; only use exeDir when non-generic
            var exactExeMatch = apps.FirstOrDefault(a =>
                (!string.IsNullOrWhiteSpace(a.DisplayIcon) &&
                 a.DisplayIcon.Contains(normExe, StringComparison.OrdinalIgnoreCase)) ||
                (!string.IsNullOrWhiteSpace(a.UninstallString) &&
                 a.UninstallString.Contains(normExe, StringComparison.OrdinalIgnoreCase)));
            if (exactExeMatch is not null) return exactExeMatch;

            var exeDir = Path.GetDirectoryName(normExe);
            if (!string.IsNullOrWhiteSpace(exeDir) && !IsGenericSystemDirectory(exeDir))
            {
                var pathMatch = apps.FirstOrDefault(a =>
                    (!string.IsNullOrWhiteSpace(a.DisplayIcon) &&
                     a.DisplayIcon.Contains(exeDir, StringComparison.OrdinalIgnoreCase)) ||
                    (!string.IsNullOrWhiteSpace(a.UninstallString) &&
                     a.UninstallString.Contains(exeDir, StringComparison.OrdinalIgnoreCase)));
                if (pathMatch is not null) return pathMatch;
            }
        }

        // 3. Fallback match by process name + publisher
        if (!string.IsNullOrWhiteSpace(processName) && processName.Length >= 3)
        {
            var cleanProc = Path.GetFileNameWithoutExtension(processName);
            if (IsOsShellOrGenericProcess(cleanProc)) return null;

            var nameMatch = apps.FirstOrDefault(a =>
                a.DisplayName.Contains(cleanProc, StringComparison.OrdinalIgnoreCase) &&
                (string.IsNullOrWhiteSpace(publisher) ||
                 string.IsNullOrWhiteSpace(a.Publisher) ||
                 a.Publisher.Contains(publisher, StringComparison.OrdinalIgnoreCase) ||
                 publisher.Contains(a.Publisher, StringComparison.OrdinalIgnoreCase)));
            if (nameMatch is not null) return nameMatch;
        }

        return null;
    }

    public static InstalledApp? MatchShortcutOrFileToInstalledApp(
        string? targetPath,
        string? shortcutDisplayName,
        string? publisher,
        IEnumerable<InstalledApp> installedApps)
    {
        var apps = installedApps as IReadOnlyList<InstalledApp> ?? installedApps.ToList();
        if (apps.Count == 0) return null;

        if (!string.IsNullOrWhiteSpace(targetPath))
        {
            var targetProc = Path.GetFileNameWithoutExtension(targetPath);
            var byTarget = MatchProcessToInstalledApp(targetPath, targetProc, publisher, apps);
            if (byTarget is not null) return byTarget;
        }

        if (!string.IsNullOrWhiteSpace(shortcutDisplayName) && shortcutDisplayName.Trim().Length >= 3)
        {
            var cleanLabel = NormalizeLabel(shortcutDisplayName);

            var exact = apps.FirstOrDefault(a =>
                a.DisplayName.Equals(shortcutDisplayName.Trim(), StringComparison.OrdinalIgnoreCase) ||
                NormalizeLabel(a.DisplayName).Equals(cleanLabel, StringComparison.OrdinalIgnoreCase));
            if (exact is not null) return exact;

            var fuzzy = apps
                .Where(a =>
                    a.DisplayName.Contains(shortcutDisplayName.Trim(), StringComparison.OrdinalIgnoreCase) ||
                    shortcutDisplayName.Trim().Contains(a.DisplayName, StringComparison.OrdinalIgnoreCase) ||
                    (cleanLabel.Length >= 4 && NormalizeLabel(a.DisplayName).Contains(cleanLabel, StringComparison.OrdinalIgnoreCase)))
                .OrderBy(a => Math.Abs(a.DisplayName.Length - shortcutDisplayName.Trim().Length))
                .FirstOrDefault();
            if (fuzzy is not null) return fuzzy;
        }

        return null;
    }

    public static string? ResolveDesktopShortcutFile(string iconLabel, IEnumerable<string>? desktopDirsOverride = null)
    {
        if (string.IsNullOrWhiteSpace(iconLabel)) return null;
        var label = iconLabel.Trim();

        var dirs = desktopDirsOverride?.ToArray() ??
        [
            Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),
            Environment.GetFolderPath(Environment.SpecialFolder.CommonDesktopDirectory)
        ];

        string[] candidates =
        [
            $"{label}.lnk",
            $"{label}.url",
            $"{label}.exe",
            label
        ];

        foreach (var dir in dirs.Where(d => !string.IsNullOrWhiteSpace(d) && Directory.Exists(d)))
        {
            foreach (var fileName in candidates)
            {
                try
                {
                    var full = Path.Combine(dir, fileName);
                    if (File.Exists(full)) return full;
                }
                catch { }
            }

            try
            {
                var match = Directory.EnumerateFiles(dir)
                    .FirstOrDefault(f => Path.GetFileNameWithoutExtension(f).Equals(label, StringComparison.OrdinalIgnoreCase));
                if (match is not null) return match;
            }
            catch { }
        }

        return null;
    }

    public static string? ResolveShortcutTarget(string? shortcutFilePath)
    {
        if (string.IsNullOrWhiteSpace(shortcutFilePath) || !File.Exists(shortcutFilePath))
            return null;

        var ext = Path.GetExtension(shortcutFilePath);
        if (ext.Equals(".exe", StringComparison.OrdinalIgnoreCase))
        {
            return shortcutFilePath;
        }

        if (ext.Equals(".url", StringComparison.OrdinalIgnoreCase))
        {
            try
            {
                string? iconFile = null;
                string? urlTarget = null;
                foreach (var line in File.ReadLines(shortcutFilePath))
                {
                    if (line.StartsWith("IconFile=", StringComparison.OrdinalIgnoreCase))
                    {
                        var val = line["IconFile=".Length..].Trim();
                        if (!string.IsNullOrWhiteSpace(val)) iconFile = val;
                    }
                    else if (line.StartsWith("URL=", StringComparison.OrdinalIgnoreCase))
                    {
                        var val = line["URL=".Length..].Trim();
                        if (!string.IsNullOrWhiteSpace(val)) urlTarget = val;
                    }
                }
                return iconFile ?? urlTarget;
            }
            catch
            {
                return null;
            }
        }

        if (ext.Equals(".lnk", StringComparison.OrdinalIgnoreCase))
        {
            try
            {
                var shellType = Type.GetTypeFromProgID("WScript.Shell");
                if (shellType is null) return null;
                dynamic? shell = Activator.CreateInstance(shellType);
                if (shell is null) return null;
                dynamic shortcut = shell.CreateShortcut(shortcutFilePath);
                string? target = shortcut?.TargetPath as string;
                return string.IsNullOrWhiteSpace(target) ? null : target;
            }
            catch
            {
                return null;
            }
        }

        return shortcutFilePath;
    }

    public static string? ComputeFileSha256(string? executablePath)
    {
        if (string.IsNullOrWhiteSpace(executablePath) || !File.Exists(executablePath))
            return null;
        try
        {
            using var fs = new FileStream(executablePath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite);
            var hash = SHA256.HashData(fs);
            return Convert.ToHexString(hash).ToLowerInvariant();
        }
        catch
        {
            return null;
        }
    }

    private static string NormalizeLabel(string raw) =>
        new string(raw.Where(char.IsLetterOrDigit).ToArray()).ToLowerInvariant();
}
