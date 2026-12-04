using Nulvix.Linux.Core.Models;

namespace Nulvix.Linux.Core.Residuals;

public static class LinuxResidualScanner
{
    private static readonly string[] ProtectedSystemRoots =
    [
        "/",
        "/bin",
        "/boot",
        "/dev",
        "/etc",
        "/home",
        "/lib",
        "/lib64",
        "/media",
        "/mnt",
        "/opt",
        "/proc",
        "/root",
        "/run",
        "/sbin",
        "/srv",
        "/sys",
        "/tmp",
        "/usr",
        "/var",
        "/var/lib",
        "/var/log"
    ];

    public static bool IsProtectedPath(string path, string? homeOverride = null)
    {
        if (string.IsNullOrWhiteSpace(path))
        {
            return true;
        }

        string normalized;
        try
        {
            normalized = NormalizePath(path);
        }
        catch
        {
            return true;
        }

        if (ProtectedSystemRoots.Any(r => string.Equals(normalized, NormalizePath(r), StringComparison.Ordinal)))
        {
            return true;
        }

        var home = ResolveHome(homeOverride);
        var protectedUserDirs = new[]
        {
            home,
            Path.Combine(home, ".config"),
            Path.Combine(home, ".local"),
            Path.Combine(home, ".local", "share"),
            Path.Combine(home, ".local", "state"),
            Path.Combine(home, ".cache"),
            Path.Combine(home, ".var"),
            Path.Combine(home, ".var", "app"),
            Path.Combine(home, "snap"),
            Path.Combine(home, ".ssh"),
            Path.Combine(home, ".gnupg"),
            Path.Combine(home, ".local", "share", "nulvix"),
            Path.Combine(home, ".local", "share", "applications")
        };

        foreach (var dir in protectedUserDirs)
        {
            var normDir = NormalizePath(dir);
            if (string.Equals(normalized, normDir, StringComparison.Ordinal))
            {
                return true;
            }
        }

        // Block anything inside .ssh, .gnupg, or Nulvix quarantine itself
        var sshPrefix = NormalizePath(Path.Combine(home, ".ssh")) + Path.DirectorySeparatorChar;
        var gnupgPrefix = NormalizePath(Path.Combine(home, ".gnupg")) + Path.DirectorySeparatorChar;
        var nulvixPrefix = NormalizePath(Path.Combine(home, ".local", "share", "nulvix")) + Path.DirectorySeparatorChar;

        return normalized.StartsWith(sshPrefix, StringComparison.Ordinal) ||
               normalized.StartsWith(gnupgPrefix, StringComparison.Ordinal) ||
               normalized.StartsWith(nulvixPrefix, StringComparison.Ordinal);
    }

    public static IReadOnlyList<LinuxLeftoverItem> ScanForApp(
        string appName,
        string? homeOverride = null,
        IEnumerable<string>? systemRootsOverride = null)
    {
        var tokens = BuildMatchTokens(appName);
        if (tokens.Count == 0)
        {
            return Array.Empty<LinuxLeftoverItem>();
        }

        var home = ResolveHome(homeOverride);
        var results = new List<LinuxLeftoverItem>();
        var seen = new HashSet<string>(StringComparer.Ordinal);

        var userSearchRoots = new (string Path, string Category)[]
        {
            (Path.Combine(home, ".config"), "User Config"),
            (Path.Combine(home, ".local", "share"), "User Data"),
            (Path.Combine(home, ".local", "state"), "User State"),
            (Path.Combine(home, ".cache"), "User Cache"),
            (Path.Combine(home, ".var", "app"), "Flatpak User Data"),
            (Path.Combine(home, "snap"), "Snap User Data"),
            (Path.Combine(home, ".local", "share", "applications"), "Desktop Entry")
        };

        foreach (var (root, category) in userSearchRoots)
        {
            ScanDirectoryChildren(root, category, tokens, home, seen, results);
        }

        var systemRoots = systemRootsOverride is not null
            ? systemRootsOverride.Select(p => (Path: p, Category: "System Residual")).ToArray()
            : new (string Path, string Category)[]
            {
                ("/etc", "System Config"),
                ("/var/lib", "System Data"),
                ("/var/log", "System Log"),
                ("/opt", "Opt Package")
            };

        foreach (var (root, category) in systemRoots)
        {
            ScanDirectoryChildren(root, category, tokens, home, seen, results);
        }

        return results
            .OrderByDescending(i => i.SizeBytes)
            .ThenBy(i => i.Path, StringComparer.Ordinal)
            .ToArray();
    }

    private static void ScanDirectoryChildren(
        string root,
        string category,
        IReadOnlyList<string> tokens,
        string home,
        HashSet<string> seen,
        List<LinuxLeftoverItem> results)
    {
        if (string.IsNullOrWhiteSpace(root) || !Directory.Exists(root))
        {
            return;
        }

        IEnumerable<string> entries;
        try
        {
            entries = Directory.EnumerateFileSystemEntries(root);
        }
        catch
        {
            return;
        }

        foreach (var entry in entries)
        {
            var full = NormalizePath(entry);
            if (IsProtectedPath(full, home) || !seen.Add(full))
            {
                continue;
            }

            var leaf = Path.GetFileName(full);
            if (!MatchesAnyToken(leaf, tokens))
            {
                continue;
            }

            var isDir = Directory.Exists(full);
            var size = isDir ? ComputeDirectorySize(full) : SafeFileLength(full);
            var confidence = IsExactTokenMatch(leaf, tokens) ? "High" : "Medium";

            results.Add(new LinuxLeftoverItem(
                Path: full,
                Category: category,
                SizeBytes: size,
                IsDirectory: isDir,
                Confidence: confidence));
        }
    }

    internal static IReadOnlyList<string> BuildMatchTokens(string appName)
    {
        if (string.IsNullOrWhiteSpace(appName))
        {
            return Array.Empty<string>();
        }

        var tokens = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var trimmed = appName.Trim();
        if (trimmed.Length >= 3)
        {
            tokens.Add(trimmed);
        }

        // For reverse-DNS Flatpak IDs like org.videolan.VLC, add the final segment as well
        var dotParts = trimmed.Split('.', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        if (dotParts.Length >= 2)
        {
            var last = dotParts[^1];
            if (last.Length >= 3)
            {
                tokens.Add(last);
            }
        }

        return tokens.ToArray();
    }

    private static bool MatchesAnyToken(string leaf, IReadOnlyList<string> tokens)
    {
        foreach (var token in tokens)
        {
            if (IsBoundaryMatch(leaf, token))
            {
                return true;
            }
        }

        return false;
    }

    private static bool IsExactTokenMatch(string leaf, IReadOnlyList<string> tokens)
    {
        var stem = Path.GetFileNameWithoutExtension(leaf);
        return tokens.Any(t =>
            leaf.Equals(t, StringComparison.OrdinalIgnoreCase) ||
            stem.Equals(t, StringComparison.OrdinalIgnoreCase));
    }

    private static bool IsBoundaryMatch(string leaf, string token)
    {
        if (leaf.Equals(token, StringComparison.OrdinalIgnoreCase))
        {
            return true;
        }

        var idx = leaf.IndexOf(token, StringComparison.OrdinalIgnoreCase);
        while (idx >= 0)
        {
            var beforeOk = idx == 0 || !char.IsLetterOrDigit(leaf[idx - 1]);
            var afterIdx = idx + token.Length;
            var afterOk = afterIdx == leaf.Length || !char.IsLetterOrDigit(leaf[afterIdx]);
            if (beforeOk && afterOk)
            {
                return true;
            }

            idx = leaf.IndexOf(token, idx + 1, StringComparison.OrdinalIgnoreCase);
        }

        return false;
    }

    internal static long ComputeDirectorySize(string dirPath)
    {
        long total = 0;
        try
        {
            var opts = new EnumerationOptions
            {
                RecurseSubdirectories = true,
                IgnoreInaccessible = true,
                AttributesToSkip = FileAttributes.ReparsePoint
            };

            foreach (var file in Directory.EnumerateFiles(dirPath, "*", opts))
            {
                total += SafeFileLength(file);
            }
        }
        catch
        {
            // Ignore unreadable directory subtrees
        }

        return total;
    }

    private static long SafeFileLength(string filePath)
    {
        try
        {
            return new FileInfo(filePath).Length;
        }
        catch
        {
            return 0;
        }
    }

    private static string ResolveHome(string? homeOverride) =>
        NormalizePath(string.IsNullOrWhiteSpace(homeOverride)
            ? Environment.GetFolderPath(Environment.SpecialFolder.UserProfile)
            : homeOverride);

    internal static string NormalizePath(string path)
    {
        var full = Path.GetFullPath(path);
        return full.Length > 1 ? full.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar) : full;
    }
}
