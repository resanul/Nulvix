using Nulvix.Core.Models;
using Nulvix.Core.Rollback;
using Nulvix.Core.Safety;

namespace Nulvix.Core.Hygiene;

/// <summary>
/// Conservative, non-registry system hygiene scanner:
/// finds stale user temp files (&gt;7 days), empty leftover folders, and broken .lnk shortcuts,
/// backing up every removed item into Quarantine Vault for 1-click Undo.
/// </summary>
public sealed class SafeHygieneScanner
{
    private readonly SafetyGuard _safety;

    private static readonly HashSet<string> ProtectedDirNames = new(StringComparer.OrdinalIgnoreCase)
    {
        "Microsoft", "Windows", "Packages", "Temp", "D3DSCache", "ConnectedDevicesPlatform",
        "Google", "Mozilla", "BraveSoftware", "NVIDIA", "AMD", "Intel", "dotnet", "npm", "pip"
    };

    public SafeHygieneScanner(SafetyGuard safety)
    {
        _safety = safety;
    }

    public IReadOnlyList<SafeHygieneItem> Scan(
        string? tempDirOverride = null,
        IEnumerable<string>? shortcutRootsOverride = null,
        IEnumerable<string>? emptyFolderRootsOverride = null)
    {
        var items = new List<SafeHygieneItem>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        ScanStaleTempFiles(tempDirOverride ?? Path.GetTempPath(), items, seen);

        var shortcutRoots = shortcutRootsOverride?.ToList() ??
        [
            Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),
            Environment.GetFolderPath(Environment.SpecialFolder.StartMenu),
            Environment.GetFolderPath(Environment.SpecialFolder.CommonDesktopDirectory),
            Environment.GetFolderPath(Environment.SpecialFolder.CommonStartMenu)
        ];
        foreach (var root in shortcutRoots.Where(r => !string.IsNullOrWhiteSpace(r)))
        {
            ScanBrokenShortcuts(root, items, seen);
        }

        var emptyRoots = emptyFolderRootsOverride?.ToList() ??
        [
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData)
        ];
        foreach (var root in emptyRoots.Where(r => !string.IsNullOrWhiteSpace(r)))
        {
            ScanEmptyFolders(root, items, seen);
        }

        return items
            .OrderBy(i => i.Kind)
            .ThenByDescending(i => i.SizeBytes)
            .ToList();
    }

    public RollbackTransaction Clean(
        IEnumerable<SafeHygieneItem> approved,
        RollbackEngine rollback,
        bool createRestorePoint = false)
    {
        var leftovers = approved.Select(item => new LeftoverItem
        {
            Id = item.Id,
            Kind = item.Kind == SafeHygieneKind.EmptyFolder
                ? LeftoverKind.Directory
                : item.Kind == SafeHygieneKind.BrokenShortcut
                    ? LeftoverKind.Shortcut
                    : LeftoverKind.File,
            TargetPath = item.TargetPath,
            SizeBytes = item.SizeBytes,
            ConfidenceScore = 95,
            Risk = RiskTier.Safe,
            Reason = item.Reason
        });

        var pseudoApp = new InstalledApp
        {
            Id = "SafeSystemHygiene",
            DisplayName = "Safe System Hygiene",
            Source = AppSource.Win32UserRegistry
        };

        return rollback.ExecuteCleanup(pseudoApp, leftovers, createRestorePoint);
    }

    private void ScanStaleTempFiles(string tempDir, List<SafeHygieneItem> items, HashSet<string> seen)
    {
        if (string.IsNullOrWhiteSpace(tempDir) || !Directory.Exists(tempDir)) return;

        var cutoffUtc = DateTime.UtcNow.AddDays(-7);
        int scanned = 0;

        try
        {
            foreach (var file in Directory.EnumerateFiles(tempDir, "*", SearchOption.TopDirectoryOnly))
            {
                if (++scanned > 400 || items.Count > 250) break;
                try
                {
                    var fi = new FileInfo(file);
                    if ((fi.Attributes & FileAttributes.System) != 0) continue;
                    if (fi.LastWriteTimeUtc >= cutoffUtc) continue;
                    if (fi.Name.StartsWith("Nulvix", StringComparison.OrdinalIgnoreCase)) continue;

                    var eval = _safety.EvaluateFileSystemPath(file, checkAuthenticode: false);
                    if (eval.IsProtected) continue;
                    if (!seen.Add(file)) continue;

                    items.Add(new SafeHygieneItem(
                        Id: $"Temp:{file}",
                        Kind: SafeHygieneKind.StaleTempFile,
                        DisplayName: fi.Name,
                        TargetPath: file,
                        SizeBytes: fi.Length,
                        Reason: $"Unused temporary file older than 7 days (last modified {fi.LastWriteTime:yyyy-MM-dd})."));
                }
                catch { }
            }
        }
        catch { }
    }

    private void ScanEmptyFolders(string rootPath, List<SafeHygieneItem> items, HashSet<string> seen)
    {
        if (string.IsNullOrWhiteSpace(rootPath) || !Directory.Exists(rootPath)) return;

        try
        {
            foreach (var dir in Directory.EnumerateDirectories(rootPath))
            {
                if (items.Count > 350) break;
                try
                {
                    var name = Path.GetFileName(dir);
                    if (string.IsNullOrWhiteSpace(name) || name.StartsWith('.') || ProtectedDirNames.Contains(name))
                        continue;

                    var di = new DirectoryInfo(dir);
                    if ((di.Attributes & (FileAttributes.System | FileAttributes.ReparsePoint)) != 0)
                        continue;

                    if (Directory.EnumerateFileSystemEntries(dir).Any())
                        continue;

                    var eval = _safety.EvaluateFileSystemPath(dir, checkAuthenticode: false);
                    if (eval.IsProtected) continue;
                    if (!seen.Add(dir)) continue;

                    items.Add(new SafeHygieneItem(
                        Id: $"Empty:{dir}",
                        Kind: SafeHygieneKind.EmptyFolder,
                        DisplayName: name,
                        TargetPath: dir,
                        SizeBytes: 0,
                        Reason: "Empty leftover application folder with zero files or subdirectories."));
                }
                catch { }
            }
        }
        catch { }
    }

    private void ScanBrokenShortcuts(string rootPath, List<SafeHygieneItem> items, HashSet<string> seen)
    {
        if (string.IsNullOrWhiteSpace(rootPath) || !Directory.Exists(rootPath)) return;

        try
        {
            foreach (var lnkPath in Directory.EnumerateFiles(rootPath, "*.lnk", SearchOption.AllDirectories))
            {
                if (items.Count > 450) break;
                try
                {
                    var target = ResolveShortcutTarget(lnkPath);
                    if (string.IsNullOrWhiteSpace(target)) continue;

                    var expanded = Environment.ExpandEnvironmentVariables(target.Trim());
                    if (expanded.StartsWith("\\\\", StringComparison.Ordinal)) continue; // Ignore offline UNC shares
                    if (File.Exists(expanded) || Directory.Exists(expanded)) continue;

                    var eval = _safety.EvaluateFileSystemPath(lnkPath, checkAuthenticode: false);
                    if (eval.IsProtected) continue;
                    if (!seen.Add(lnkPath)) continue;

                    var fi = new FileInfo(lnkPath);
                    items.Add(new SafeHygieneItem(
                        Id: $"Lnk:{lnkPath}",
                        Kind: SafeHygieneKind.BrokenShortcut,
                        DisplayName: Path.GetFileNameWithoutExtension(lnkPath),
                        TargetPath: lnkPath,
                        SizeBytes: fi.Exists ? fi.Length : 0,
                        Reason: $"Shortcut points to missing target '{expanded}'."));
                }
                catch { }
            }
        }
        catch { }
    }

    private static string? ResolveShortcutTarget(string lnkPath)
    {
        try
        {
            var shellType = Type.GetTypeFromProgID("WScript.Shell");
            if (shellType is null) return null;
            dynamic? shell = Activator.CreateInstance(shellType);
            if (shell is null) return null;
            dynamic shortcut = shell.CreateShortcut(lnkPath);
            string? target = shortcut?.TargetPath as string;
            return string.IsNullOrWhiteSpace(target) ? null : target;
        }
        catch
        {
            return null;
        }
    }
}
