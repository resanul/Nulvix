using System.Security.Cryptography;
using Nulvix.Core.Models;
using Nulvix.Core.Safety;

namespace Nulvix.Core.SystemHygiene;

/// <summary>
/// Resolves a desktop window/process captured by Hunter Mode against Nulvix's installed app catalog
/// and computes SHA-256 fingerprint for security inspection.
/// </summary>
public static class HunterTargetResolver
{
    public static InstalledApp? MatchProcessToInstalledApp(
        string? executablePath,
        string? processName,
        string? publisher,
        IEnumerable<InstalledApp> installedApps)
    {
        var apps = installedApps as IReadOnlyList<InstalledApp> ?? installedApps.ToList();
        if (apps.Count == 0) return null;

        if (!string.IsNullOrWhiteSpace(executablePath))
        {
            var normExe = SafetyGuard.NormalizeFilePath(executablePath);

            // 1. Exact directory containment match against InstallLocation
            var dirMatch = apps
                .Where(a => !string.IsNullOrWhiteSpace(a.InstallLocation))
                .OrderByDescending(a => a.InstallLocation!.Length)
                .FirstOrDefault(a =>
                {
                    var normLoc = SafetyGuard.NormalizeFilePath(a.InstallLocation!);
                    return normLoc.Length >= 4 &&
                           normExe.StartsWith(normLoc + "\\", StringComparison.OrdinalIgnoreCase);
                });
            if (dirMatch is not null) return dirMatch;

            // 2. Match against DisplayIcon or UninstallString containing executable directory
            var exeDir = Path.GetDirectoryName(normExe);
            if (!string.IsNullOrWhiteSpace(exeDir))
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
}
