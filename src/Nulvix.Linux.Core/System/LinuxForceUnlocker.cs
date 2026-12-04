using Nulvix.Linux.Core.Models;
using Nulvix.Linux.Core.Residuals;

namespace Nulvix.Linux.Core.System;

public static class LinuxForceUnlocker
{
    public static IReadOnlyList<LinuxLockingProcess> FindLockingProcesses(string targetPath, string procRoot = "/proc")
    {
        if (string.IsNullOrWhiteSpace(targetPath) || !Directory.Exists(procRoot))
        {
            return Array.Empty<LinuxLockingProcess>();
        }

        var normalizedTarget = LinuxResidualScanner.NormalizePath(targetPath);
        var isDir = Directory.Exists(normalizedTarget);
        var dirPrefix = normalizedTarget + Path.DirectorySeparatorChar;

        var results = new List<LinuxLockingProcess>();
        var seenPids = new HashSet<int>();

        foreach (var pidDir in Directory.EnumerateDirectories(procRoot))
        {
            var leaf = Path.GetFileName(pidDir);
            if (!int.TryParse(leaf, out var pid) || pid <= 0)
            {
                continue;
            }

            var fdDir = Path.Combine(pidDir, "fd");
            if (!Directory.Exists(fdDir))
            {
                continue;
            }

            string? matchedTarget = null;
            try
            {
                foreach (var fdPath in Directory.EnumerateFileSystemEntries(fdDir))
                {
                    var linkTarget = ResolveSymlinkTargetSafe(fdPath);
                    if (string.IsNullOrWhiteSpace(linkTarget))
                    {
                        continue;
                    }

                    var cleaned = linkTarget.EndsWith(" (deleted)", StringComparison.Ordinal)
                        ? linkTarget[..^" (deleted)".Length]
                        : linkTarget;

                    if (string.Equals(cleaned, normalizedTarget, StringComparison.Ordinal) ||
                        (isDir && cleaned.StartsWith(dirPrefix, StringComparison.Ordinal)))
                    {
                        matchedTarget = linkTarget;
                        break;
                    }
                }
            }
            catch
            {
                continue;
            }

            if (matchedTarget is null || !seenPids.Add(pid))
            {
                continue;
            }

            var comm = ReadProcTextSafe(Path.Combine(pidDir, "comm")).Trim();
            var cmdline = ReadProcCmdlineSafe(Path.Combine(pidDir, "cmdline"));

            results.Add(new LinuxLockingProcess(
                Pid: pid,
                ProcessName: string.IsNullOrWhiteSpace(comm) ? $"pid-{pid}" : comm,
                CommandLine: string.IsNullOrWhiteSpace(cmdline) ? comm : cmdline,
                LockedPath: matchedTarget));
        }

        return results.OrderBy(p => p.Pid).ToArray();
    }

    private static string? ResolveSymlinkTargetSafe(string fdPath)
    {
        try
        {
            var info = new FileInfo(fdPath);
            return info.LinkTarget;
        }
        catch
        {
            return null;
        }
    }

    private static string ReadProcTextSafe(string path)
    {
        try
        {
            return File.Exists(path) ? File.ReadAllText(path) : string.Empty;
        }
        catch
        {
            return string.Empty;
        }
    }

    private static string ReadProcCmdlineSafe(string path)
    {
        try
        {
            if (!File.Exists(path))
            {
                return string.Empty;
            }

            var raw = File.ReadAllText(path);
            return raw.Replace('\0', ' ').Trim();
        }
        catch
        {
            return string.Empty;
        }
    }
}
