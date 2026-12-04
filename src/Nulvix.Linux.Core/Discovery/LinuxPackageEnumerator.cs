using System.Globalization;
using Nulvix.Linux.Core.Distro;
using Nulvix.Linux.Core.Models;
using Nulvix.Linux.Core.Utilities;

namespace Nulvix.Linux.Core.Discovery;

public static class LinuxPackageEnumerator
{
    public static async Task<IReadOnlyList<LinuxInstalledApp>> EnumerateAllAsync(
        LinuxPackageSource? filterSource = null,
        CancellationToken ct = default)
    {
        var distro = LinuxDistroDetector.Detect();
        var results = new List<LinuxInstalledApp>();

        if ((filterSource is null || filterSource == LinuxPackageSource.Apt) && distro.AvailableTools.DpkgQuery)
        {
            var output = await ProcessCommandRunner.RunAsync(
                "dpkg-query",
                ["-W", "-f=${Package}\\t${Version}\\t${Installed-Size}\\t${Maintainer}\\t${Status}\\n"],
                ct).ConfigureAwait(false);
            if (output.ExitCode == 0)
            {
                results.AddRange(ParseDpkgOutput(output.StdOut));
            }
        }

        if ((filterSource is null || filterSource == LinuxPackageSource.Rpm) && distro.AvailableTools.Rpm)
        {
            var output = await ProcessCommandRunner.RunAsync(
                "rpm",
                ["-qa", "--qf", "%{NAME}\\t%{VERSION}-%{RELEASE}\\t%{SIZE}\\t%{VENDOR}\\t%{INSTALLTIME}\\n"],
                ct).ConfigureAwait(false);
            if (output.ExitCode == 0)
            {
                results.AddRange(ParseRpmOutput(output.StdOut));
            }
        }

        if ((filterSource is null || filterSource == LinuxPackageSource.Flatpak) && distro.AvailableTools.Flatpak)
        {
            var output = await ProcessCommandRunner.RunAsync(
                "flatpak",
                ["list", "--app", "--columns=application,name,version,origin,size"],
                ct).ConfigureAwait(false);
            if (output.ExitCode == 0)
            {
                results.AddRange(ParseFlatpakOutput(output.StdOut));
            }
        }

        if ((filterSource is null || filterSource == LinuxPackageSource.Snap) && distro.AvailableTools.Snap)
        {
            var output = await ProcessCommandRunner.RunAsync("snap", ["list"], ct).ConfigureAwait(false);
            if (output.ExitCode == 0)
            {
                results.AddRange(ParseSnapOutput(output.StdOut));
            }
        }

        if (filterSource is null || filterSource == LinuxPackageSource.AppImage)
        {
            var home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
            var roots = new[]
            {
                Path.Combine(home, "Applications"),
                Path.Combine(home, ".local", "bin"),
                "/opt"
            };
            results.AddRange(ScanAppImages(roots));
        }

        return results
            .OrderBy(a => a.Name, StringComparer.OrdinalIgnoreCase)
            .ThenBy(a => a.Source)
            .ToArray();
    }

    public static IReadOnlyList<LinuxInstalledApp> ParseDpkgOutput(string stdout)
    {
        var apps = new List<LinuxInstalledApp>();
        foreach (var line in SplitLines(stdout))
        {
            var cols = line.Split('\t');
            if (cols.Length < 5)
            {
                continue;
            }

            var pkg = cols[0].Trim();
            var version = cols[1].Trim();
            var sizeKbStr = cols[2].Trim();
            var maintainer = cols[3].Trim();
            var status = cols[4].Trim();

            if (string.IsNullOrWhiteSpace(pkg) ||
                !status.Equals("install ok installed", StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            long sizeBytes = long.TryParse(sizeKbStr, NumberStyles.Integer, CultureInfo.InvariantCulture, out var kb)
                ? kb * 1024L
                : 0L;

            apps.Add(new LinuxInstalledApp(
                Id: $"apt:{pkg}",
                Name: pkg,
                Version: version,
                Publisher: CleanPublisher(maintainer),
                Source: LinuxPackageSource.Apt,
                EstimatedSizeBytes: sizeBytes,
                InstallPath: $"/var/lib/dpkg/info/{pkg}.list",
                UninstallCommand: $"apt-get purge -y --auto-remove {pkg}"));
        }

        return apps;
    }

    public static IReadOnlyList<LinuxInstalledApp> ParseRpmOutput(string stdout)
    {
        var apps = new List<LinuxInstalledApp>();
        foreach (var line in SplitLines(stdout))
        {
            var cols = line.Split('\t');
            if (cols.Length < 4)
            {
                continue;
            }

            var name = cols[0].Trim();
            var version = cols[1].Trim();
            var sizeStr = cols[2].Trim();
            var vendor = cols[3].Trim();

            if (string.IsNullOrWhiteSpace(name))
            {
                continue;
            }

            long sizeBytes = long.TryParse(sizeStr, NumberStyles.Integer, CultureInfo.InvariantCulture, out var bytes)
                ? bytes
                : 0L;

            apps.Add(new LinuxInstalledApp(
                Id: $"rpm:{name}",
                Name: name,
                Version: version,
                Publisher: CleanPublisher(vendor),
                Source: LinuxPackageSource.Rpm,
                EstimatedSizeBytes: sizeBytes,
                InstallPath: "/var/lib/rpm",
                UninstallCommand: $"dnf remove -y {name}"));
        }

        return apps;
    }

    public static IReadOnlyList<LinuxInstalledApp> ParseFlatpakOutput(string stdout)
    {
        var apps = new List<LinuxInstalledApp>();
        foreach (var line in SplitLines(stdout))
        {
            var cols = line.Split('\t');
            if (cols.Length < 2)
            {
                continue;
            }

            var appId = cols[0].Trim();
            var name = cols[1].Trim();
            var version = cols.Length > 2 ? cols[2].Trim() : string.Empty;
            var origin = cols.Length > 3 ? cols[3].Trim() : "flatpak";
            var sizeText = cols.Length > 4 ? cols[4].Trim() : string.Empty;

            if (string.IsNullOrWhiteSpace(appId))
            {
                continue;
            }

            apps.Add(new LinuxInstalledApp(
                Id: $"flatpak:{appId}",
                Name: string.IsNullOrWhiteSpace(name) ? appId : name,
                Version: string.IsNullOrWhiteSpace(version) ? "latest" : version,
                Publisher: origin,
                Source: LinuxPackageSource.Flatpak,
                EstimatedSizeBytes: ParseHumanSizeToBytes(sizeText),
                InstallPath: $"/var/lib/flatpak/app/{appId}",
                UninstallCommand: $"flatpak uninstall -y --delete-data {appId}"));
        }

        return apps;
    }

    public static IReadOnlyList<LinuxInstalledApp> ParseSnapOutput(string stdout)
    {
        var apps = new List<LinuxInstalledApp>();
        var lines = SplitLines(stdout);
        for (var i = 0; i < lines.Count; i++)
        {
            var line = lines[i];
            if (i == 0 && line.StartsWith("Name", StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            var cols = line.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
            if (cols.Length < 5)
            {
                continue;
            }

            var name = cols[0].Trim();
            var version = cols[1].Trim();
            var publisher = cols[4].Trim();

            apps.Add(new LinuxInstalledApp(
                Id: $"snap:{name}",
                Name: name,
                Version: version,
                Publisher: publisher == "-" ? "Snapcraft" : publisher,
                Source: LinuxPackageSource.Snap,
                EstimatedSizeBytes: 0L,
                InstallPath: $"/snap/{name}",
                UninstallCommand: $"snap remove --purge {name}"));
        }

        return apps;
    }

    public static IReadOnlyList<LinuxInstalledApp> ScanAppImages(IEnumerable<string> searchRoots)
    {
        var apps = new List<LinuxInstalledApp>();
        var seen = new HashSet<string>(StringComparer.Ordinal);

        foreach (var root in searchRoots.Where(r => !string.IsNullOrWhiteSpace(r) && Directory.Exists(r)))
        {
            try
            {
                var options = new EnumerationOptions
                {
                    RecurseSubdirectories = true,
                    MaxRecursionDepth = 2,
                    IgnoreInaccessible = true
                };

                foreach (var file in Directory.EnumerateFiles(root, "*.AppImage", options))
                {
                    var full = Path.GetFullPath(file);
                    if (!seen.Add(full))
                    {
                        continue;
                    }

                    long size = 0;
                    try
                    {
                        size = new FileInfo(full).Length;
                    }
                    catch
                    {
                        // Ignore unreadable size metadata
                    }

                    var appName = Path.GetFileNameWithoutExtension(full);
                    apps.Add(new LinuxInstalledApp(
                        Id: $"appimage:{full}",
                        Name: appName,
                        Version: "AppImage",
                        Publisher: "Portable AppImage",
                        Source: LinuxPackageSource.AppImage,
                        EstimatedSizeBytes: size,
                        InstallPath: full,
                        UninstallCommand: $"quarantine {full}"));
                }
            }
            catch
            {
                // Ignore inaccessible search roots
            }
        }

        return apps;
    }

    public static long ParseHumanSizeToBytes(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return 0L;
        }

        var cleaned = raw.Replace('\u00A0', ' ').Trim();
        var parts = cleaned.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length == 0 ||
            !double.TryParse(parts[0], NumberStyles.Float, CultureInfo.InvariantCulture, out var val))
        {
            return 0L;
        }

        var unit = parts.Length > 1 ? parts[1].ToUpperInvariant() : "B";
        return unit switch
        {
            "KB" or "KIB" => (long)(val * 1024),
            "MB" or "MIB" => (long)(val * 1024 * 1024),
            "GB" or "GIB" => (long)(val * 1024 * 1024 * 1024),
            _ => (long)val
        };
    }

    private static IReadOnlyList<string> SplitLines(string stdout) =>
        (stdout ?? string.Empty).Split(['\r', '\n'], StringSplitOptions.RemoveEmptyEntries);

    private static string CleanPublisher(string raw)
    {
        if (string.IsNullOrWhiteSpace(raw) || raw == "(none)")
        {
            return "Unknown";
        }

        var emailStart = raw.IndexOf('<');
        return emailStart > 0 ? raw[..emailStart].Trim() : raw.Trim();
    }
}
