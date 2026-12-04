using System.Diagnostics;
using Nulvix.Core.Models;
using Nulvix.Core.Safety;
using Nulvix.Core.SystemHygiene;

namespace Nulvix.Core.Scanner;

/// <summary>
/// Discovers broken/ghost ARP registry uninstall entries and orphaned AppData/ProgramData folders
/// left behind by previously uninstalled software, strictly guarded by SafetyGuard.
/// </summary>
public sealed class OrphanedTracesScanner
{
    private readonly SafetyGuard _safetyGuard;

    private static readonly HashSet<string> ProtectedFolderNames = new(StringComparer.OrdinalIgnoreCase)
    {
        "Microsoft", "Windows", "WindowsApps", "Packages", "Temp", "Cache", "Caches",
        "D3DSCache", "NVIDIA", "NVIDIA Corporation", "AMD", "Intel", "Realtek",
        "Google", "Mozilla", "BraveSoftware", "Opera Software", "Chromium",
        "Package Cache", "Common Files", "NuGet", "dotnet", "npm", "npm-cache", "yarn",
        "pnpm", "pip", "Python", "Programs", "CrashDumps", "ElevatedDiagnostics",
        "ConnectedDevicesPlatform", "Nulvix", "SquirrelTemp", "CEF", "Diagnostics",
        "FontCache", "Speech", "WMI", "USOShared", "USOPrivate", "ssh", "git",
        "Docker", "WSL", "Identities", "Comms", "Publishers", "PeerDistRepub",
        "History", "Temporary Internet Files", "INetCache", "INetCookies",
        "Application Data", "Local Settings", "Low", "VirtualStore", "Start Menu",
        "Templates", "SendTo", "Recent", "NetHood", "PrintHood", "Cookies",
        "Windows Defender", "Windows Security", "WindowsPowerShell", "PowerShell",
        "Regid.1991-06.com.microsoft", "SoftwareDistribution", "Logs", "SystemCertificates",
        "IconCache", "ThumbCache", "Media Player", "Credentials", "Vault", "Protect"
    };

    public OrphanedTracesScanner(SafetyGuard safetyGuard)
    {
        _safetyGuard = safetyGuard;
    }

    public IReadOnlyList<OrphanedTraceItem> Scan(IReadOnlyList<InstalledApp> installedApps)
    {
        var results = new List<OrphanedTraceItem>();
        var seenPaths = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        // 1. Broken / Ghost Uninstall Registry entries
        ScanBrokenRegistryEntries(installedApps, results, seenPaths);

        // 2. Orphaned AppData / LocalAppData / ProgramData folders
        var knownTokens = BuildKnownAppTokens(installedApps);
        AddRunningProcessTokens(knownTokens);

        var roots = new (string Path, string Category)[]
        {
            (Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "LocalAppData"),
            (Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "AppData (Roaming)"),
            (Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData), "ProgramData")
        };

        foreach (var (rootPath, category) in roots)
        {
            ScanOrphanedFoldersInRoot(rootPath, category, knownTokens, results, seenPaths);
        }

        return results
            .OrderBy(r => r.Confidence)
            .ThenByDescending(r => r.SizeBytes)
            .ThenBy(r => r.DisplayName, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    private void ScanBrokenRegistryEntries(
        IReadOnlyList<InstalledApp> installedApps,
        List<OrphanedTraceItem> results,
        HashSet<string> seenPaths)
    {
        foreach (var app in installedApps)
        {
            if (app.IsSystemComponent) continue;
            if (app.Source is not (AppSource.Win32Registry64 or AppSource.Win32Registry32 or AppSource.Win32UserRegistry))
                continue;
            if (string.IsNullOrWhiteSpace(app.RegistryKeyPath)) continue;

            var hasInstallLoc = !string.IsNullOrWhiteSpace(app.InstallLocation);
            var installLocMissing = hasInstallLoc && !Directory.Exists(app.InstallLocation);

            var uninstExe = StartupManagerService.ExtractExecutablePath(app.UninstallString);
            var isMsi = uninstExe?.EndsWith("msiexec.exe", StringComparison.OrdinalIgnoreCase) == true;
            var uninstMissing = !string.IsNullOrWhiteSpace(uninstExe) && !isMsi && !File.Exists(uninstExe);

            var iconExe = StartupManagerService.ExtractExecutablePath(app.DisplayIcon);
            var iconMissing = !string.IsNullOrWhiteSpace(iconExe) && !File.Exists(iconExe);

            var isBroken = (installLocMissing && (uninstMissing || iconMissing || isMsi))
                || (!hasInstallLoc && uninstMissing && iconMissing);

            if (!isBroken) continue;

            var regEval = _safetyGuard.EvaluateRegistryPath(app.RegistryKeyPath);
            if (regEval.IsProtected) continue;

            if (!seenPaths.Add(app.RegistryKeyPath)) continue;

            results.Add(new OrphanedTraceItem
            {
                Id = $"GhostReg:{app.RegistryKeyPath}",
                Kind = "BrokenRegistryEntry",
                DisplayName = $"{app.DisplayName} (Broken Entry)",
                TargetPath = app.RegistryKeyPath,
                Category = "Uninstall Registry",
                SizeBytes = 0,
                Confidence = RiskTier.Safe,
                Reason = installLocMissing
                    ? $"Install folder '{app.InstallLocation}' no longer exists on disk."
                    : "Uninstaller executable and icon binary no longer exist on disk."
            });
        }
    }

    private void ScanOrphanedFoldersInRoot(
        string rootPath,
        string category,
        HashSet<string> knownTokens,
        List<OrphanedTraceItem> results,
        HashSet<string> seenPaths)
    {
        if (string.IsNullOrWhiteSpace(rootPath) || !Directory.Exists(rootPath)) return;

        var staleThresholdUtc = DateTime.UtcNow.AddDays(-14);

        IEnumerable<string> subDirs;
        try
        {
            subDirs = Directory.EnumerateDirectories(rootPath);
        }
        catch
        {
            return;
        }

        foreach (var dir in subDirs)
        {
            try
            {
                var name = Path.GetFileName(dir);
                if (string.IsNullOrWhiteSpace(name) || name.StartsWith('.') || name.StartsWith('{'))
                    continue;
                if (ProtectedFolderNames.Contains(name))
                    continue;
                if (MatchesKnownTokens(name, knownTokens))
                    continue;

                var eval = _safetyGuard.EvaluateFileSystemPath(dir, checkAuthenticode: false);
                if (eval.IsProtected) continue;

                var dirInfo = new DirectoryInfo(dir);
                if ((dirInfo.Attributes & (FileAttributes.System | FileAttributes.ReparsePoint)) != 0)
                    continue;

                var (fileCount, sizeBytes, latestWriteUtc) = MeasureFolderQuick(dirInfo, maxFiles: 1500);

                var isEmpty = fileCount == 0;
                var isStale = latestWriteUtc < staleThresholdUtc;
                if (!isEmpty && !isStale) continue;

                if (!seenPaths.Add(dir)) continue;

                results.Add(new OrphanedTraceItem
                {
                    Id = $"OrphanDir:{dir}",
                    Kind = "OrphanedFolder",
                    DisplayName = name,
                    TargetPath = dir,
                    Category = category,
                    SizeBytes = sizeBytes,
                    Confidence = isEmpty ? RiskTier.Safe : RiskTier.Review,
                    Reason = isEmpty
                        ? "Empty folder with no matching installed application."
                        : $"Unmatched folder untouched since {latestWriteUtc:yyyy-MM-dd} ({fileCount} file(s))."
                });
            }
            catch
            {
                // Ignore protected/unreadable directories
            }
        }
    }

    public static HashSet<string> BuildKnownAppTokens(IEnumerable<InstalledApp> apps)
    {
        var tokens = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var app in apps)
        {
            AddTokensFromString(app.DisplayName, tokens);
            AddTokensFromString(app.Publisher, tokens);
            if (!string.IsNullOrWhiteSpace(app.InstallLocation))
            {
                var folder = Path.GetFileName(app.InstallLocation.TrimEnd('\\', '/'));
                AddTokensFromString(folder, tokens);
            }
        }
        return tokens;
    }

    private static void AddRunningProcessTokens(HashSet<string> tokens)
    {
        try
        {
            foreach (var proc in Process.GetProcesses())
            {
                try
                {
                    AddTokensFromString(proc.ProcessName, tokens);
                }
                finally
                {
                    proc.Dispose();
                }
            }
        }
        catch
        {
            // Best-effort running process check
        }
    }

    private static void AddTokensFromString(string? input, HashSet<string> tokens)
    {
        if (string.IsNullOrWhiteSpace(input)) return;
        var compact = NormalizeCompact(input);
        if (compact.Length >= 3) tokens.Add(compact);

        foreach (var part in input.Split([' ', '-', '_', '.', '(', ')', '/', '\\', ','], StringSplitOptions.RemoveEmptyEntries))
        {
            var clean = NormalizeCompact(part);
            if (clean.Length >= 3 && !SafetyGuard.IsGenericStopWord(clean))
                tokens.Add(clean);
        }
    }

    public static bool MatchesKnownTokens(string folderName, HashSet<string> knownTokens)
    {
        var compact = NormalizeCompact(folderName);
        if (compact.Length < 3) return true;
        if (knownTokens.Contains(compact)) return true;

        foreach (var part in folderName.Split([' ', '-', '_', '.'], StringSplitOptions.RemoveEmptyEntries))
        {
            var clean = NormalizeCompact(part);
            if (clean.Length >= 4 && knownTokens.Contains(clean))
                return true;
        }
        return false;
    }

    private static string NormalizeCompact(string s)
    {
        var chars = s.Where(char.IsLetterOrDigit).ToArray();
        return new string(chars).ToLowerInvariant();
    }

    private static (int FileCount, long SizeBytes, DateTime LatestWriteUtc) MeasureFolderQuick(DirectoryInfo root, int maxFiles)
    {
        var count = 0;
        long bytes = 0;
        var latest = root.LastWriteTimeUtc;

        var stack = new Stack<DirectoryInfo>();
        stack.Push(root);

        while (stack.Count > 0 && count < maxFiles)
        {
            var current = stack.Pop();
            try
            {
                if (current.LastWriteTimeUtc > latest) latest = current.LastWriteTimeUtc;

                foreach (var f in current.EnumerateFiles())
                {
                    count++;
                    bytes += f.Length;
                    if (f.LastWriteTimeUtc > latest) latest = f.LastWriteTimeUtc;
                    if (count >= maxFiles) break;
                }

                foreach (var sub in current.EnumerateDirectories())
                {
                    if ((sub.Attributes & FileAttributes.ReparsePoint) == 0)
                        stack.Push(sub);
                }
            }
            catch
            {
                // Ignore inaccessible subdirectories
            }
        }

        return (count, bytes, latest);
    }
}
