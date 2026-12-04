using System.Text.Json;
using System.Text.RegularExpressions;
using System.Xml.Linq;
using Microsoft.Win32;
using Nulvix.Core.Models;

namespace Nulvix.Core.Discovery;

/// <summary>
/// Discovers software outside standard Windows Uninstall registry hives:
/// Steam library manifests, Epic Games Launcher manifests, Scoop shims,
/// Chocolatey packages, and standalone Portable app folders.
/// </summary>
public sealed partial class UnifiedPackageEnumerator
{
    [GeneratedRegex(@"""(?<k>[^""]+)""\s+""(?<v>[^""]*)""", RegexOptions.Compiled)]
    private static partial Regex VdfKeyValueRegex();

    public IReadOnlyList<InstalledApp> EnumerateAll(IReadOnlySet<string> knownInstallPaths)
    {
        var results = new List<InstalledApp>();
        results.AddRange(EnumerateSteamGames());
        results.AddRange(EnumerateEpicGames());
        results.AddRange(EnumerateScoopApps());
        results.AddRange(EnumerateChocolateyApps());

        var combinedKnown = new HashSet<string>(knownInstallPaths, StringComparer.OrdinalIgnoreCase);
        foreach (var item in results)
        {
            if (!string.IsNullOrWhiteSpace(item.InstallLocation))
            {
                combinedKnown.Add(NormalizePath(item.InstallLocation));
            }
        }

        results.AddRange(EnumeratePortableApps(combinedKnown));
        return results;
    }

    public IReadOnlyList<InstalledApp> EnumerateSteamGames(string? steamRootOverride = null)
    {
        var apps = new List<InstalledApp>();
        try
        {
            var steamRoot = steamRootOverride ?? ResolveSteamRoot();
            if (string.IsNullOrWhiteSpace(steamRoot) || !Directory.Exists(steamRoot))
                return apps;

            var libraryRoots = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { steamRoot };
            var libraryVdf = Path.Combine(steamRoot, "steamapps", "libraryfolders.vdf");
            if (File.Exists(libraryVdf))
            {
                var content = File.ReadAllText(libraryVdf);
                foreach (Match m in VdfKeyValueRegex().Matches(content))
                {
                    if (m.Groups["k"].Value.Equals("path", StringComparison.OrdinalIgnoreCase))
                    {
                        var libPath = m.Groups["v"].Value.Replace(@"\\", @"\").Trim();
                        if (Directory.Exists(libPath)) libraryRoots.Add(libPath);
                    }
                }
            }

            var seenAppIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var lib in libraryRoots)
            {
                var steamAppsDir = Path.Combine(lib, "steamapps");
                if (!Directory.Exists(steamAppsDir)) continue;

                foreach (var acfPath in Directory.EnumerateFiles(steamAppsDir, "appmanifest_*.acf"))
                {
                    try
                    {
                        var kv = ParseAcfPairs(File.ReadAllText(acfPath));
                        if (!kv.TryGetValue("appid", out var appId) || string.IsNullOrWhiteSpace(appId))
                            continue;
                        if (!kv.TryGetValue("name", out var name) || string.IsNullOrWhiteSpace(name))
                            continue;
                        // Skip Steamworks Common Redistributables
                        if (appId == "228980" || !seenAppIds.Add(appId))
                            continue;

                        kv.TryGetValue("installdir", out var installDirName);
                        var installDir = !string.IsNullOrWhiteSpace(installDirName)
                            ? Path.Combine(steamAppsDir, "common", installDirName)
                            : null;
                        long sizeBytes = 0;
                        if (kv.TryGetValue("SizeOnDisk", out var sizeRaw))
                            long.TryParse(sizeRaw, out sizeBytes);

                        apps.Add(new InstalledApp
                        {
                            Id = $"Steam:{appId}",
                            DisplayName = name.Trim(),
                            Publisher = "Valve / Steam",
                            Version = kv.TryGetValue("buildid", out var buildId) ? $"Build {buildId}" : string.Empty,
                            Source = AppSource.Steam,
                            Framework = InstallerFramework.Steam,
                            InstallLocation = installDir is not null && Directory.Exists(installDir) ? installDir : null,
                            UninstallString = $"steam://uninstall/{appId}",
                            EstimatedSizeBytes = sizeBytes
                        });
                    }
                    catch
                    {
                        // Skip malformed manifest
                    }
                }
            }
        }
        catch
        {
            // Ignore Steam enumeration issues
        }
        return apps;
    }

    public IReadOnlyList<InstalledApp> EnumerateEpicGames(string? manifestsDirOverride = null)
    {
        var apps = new List<InstalledApp>();
        try
        {
            var manifestsDir = manifestsDirOverride ?? Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData),
                "Epic", "EpicGamesLauncher", "Data", "Manifests");

            if (!Directory.Exists(manifestsDir)) return apps;

            var seenCatalog = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var itemFile in Directory.EnumerateFiles(manifestsDir, "*.item"))
            {
                try
                {
                    using var doc = JsonDocument.Parse(File.ReadAllText(itemFile));
                    var root = doc.RootElement;
                    if (!root.TryGetProperty("DisplayName", out var nameEl)) continue;
                    var displayName = nameEl.GetString()?.Trim();
                    if (string.IsNullOrWhiteSpace(displayName)) continue;

                    var catalogId = root.TryGetProperty("CatalogItemId", out var catEl)
                        ? (catEl.GetString() ?? Path.GetFileNameWithoutExtension(itemFile))
                        : Path.GetFileNameWithoutExtension(itemFile);

                    if (!seenCatalog.Add(catalogId)) continue;

                    var installLoc = root.TryGetProperty("InstallLocation", out var locEl)
                        ? locEl.GetString()?.TrimEnd('\\')
                        : null;
                    var version = root.TryGetProperty("AppVersionString", out var verEl)
                        ? (verEl.GetString() ?? string.Empty).Trim()
                        : string.Empty;
                    long installSize = root.TryGetProperty("InstallSize", out var sizeEl) && sizeEl.TryGetInt64(out var s)
                        ? s
                        : 0;
                    var appName = root.TryGetProperty("AppName", out var appNameEl)
                        ? (appNameEl.GetString() ?? catalogId)
                        : catalogId;

                    apps.Add(new InstalledApp
                    {
                        Id = $"Epic:{catalogId}",
                        DisplayName = displayName,
                        Publisher = "Epic Games",
                        Version = version,
                        Source = AppSource.EpicGames,
                        Framework = InstallerFramework.EpicGames,
                        InstallLocation = installLoc,
                        UninstallString = $"com.epicgames.launcher://apps/{Uri.EscapeDataString(appName)}?action=uninstall",
                        EstimatedSizeBytes = installSize
                    });
                }
                catch
                {
                    // Skip malformed item file
                }
            }
        }
        catch
        {
            // Ignore Epic enumeration issues
        }
        return apps;
    }

    public IReadOnlyList<InstalledApp> EnumerateScoopApps(string? scoopAppsDirOverride = null)
    {
        var apps = new List<InstalledApp>();
        try
        {
            var roots = new List<string>();
            if (!string.IsNullOrWhiteSpace(scoopAppsDirOverride))
            {
                roots.Add(scoopAppsDirOverride);
            }
            else
            {
                var userProfile = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
                if (!string.IsNullOrWhiteSpace(userProfile))
                    roots.Add(Path.Combine(userProfile, "scoop", "apps"));
                var programData = Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData);
                if (!string.IsNullOrWhiteSpace(programData))
                    roots.Add(Path.Combine(programData, "scoop", "apps"));
            }

            var seenNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var root in roots)
            {
                if (!Directory.Exists(root)) continue;
                foreach (var pkgDir in Directory.EnumerateDirectories(root))
                {
                    var pkgName = Path.GetFileName(pkgDir);
                    if (string.IsNullOrWhiteSpace(pkgName) || pkgName.Equals("scoop", StringComparison.OrdinalIgnoreCase))
                        continue;
                    if (!seenNames.Add(pkgName)) continue;

                    var currentDir = Path.Combine(pkgDir, "current");
                    var manifestPath = Path.Combine(currentDir, "manifest.json");
                    var version = string.Empty;
                    var description = string.Empty;
                    if (File.Exists(manifestPath))
                    {
                        try
                        {
                            using var doc = JsonDocument.Parse(File.ReadAllText(manifestPath));
                            if (doc.RootElement.TryGetProperty("version", out var v))
                                version = v.GetString() ?? string.Empty;
                            if (doc.RootElement.TryGetProperty("description", out var d))
                                description = d.GetString() ?? string.Empty;
                        }
                        catch { }
                    }

                    var targetDir = Directory.Exists(currentDir) ? currentDir : pkgDir;
                    apps.Add(new InstalledApp
                    {
                        Id = $"Scoop:{pkgName}",
                        DisplayName = pkgName,
                        Publisher = string.IsNullOrWhiteSpace(description) ? "Scoop Package" : "Scoop",
                        Version = version,
                        Source = AppSource.Scoop,
                        Framework = InstallerFramework.Scoop,
                        InstallLocation = targetDir,
                        UninstallString = $"scoop uninstall {pkgName}",
                        QuietUninstallString = $"scoop uninstall {pkgName}",
                        EstimatedSizeBytes = EstimateDirSize(targetDir)
                    });
                }
            }
        }
        catch
        {
            // Ignore Scoop enumeration issues
        }
        return apps;
    }

    public IReadOnlyList<InstalledApp> EnumerateChocolateyApps(string? chocoLibDirOverride = null)
    {
        var apps = new List<InstalledApp>();
        try
        {
            var libDir = chocoLibDirOverride ?? Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData),
                "chocolatey", "lib");

            if (!Directory.Exists(libDir)) return apps;

            foreach (var pkgDir in Directory.EnumerateDirectories(libDir))
            {
                try
                {
                    var nuspec = Directory.EnumerateFiles(pkgDir, "*.nuspec", SearchOption.TopDirectoryOnly).FirstOrDefault();
                    var dirName = Path.GetFileName(pkgDir);
                    if (string.IsNullOrWhiteSpace(dirName)) continue;

                    var id = dirName;
                    var title = dirName;
                    var version = string.Empty;
                    var authors = "Chocolatey";

                    if (nuspec is not null)
                    {
                        var xdoc = XDocument.Load(nuspec);
                        var ns = xdoc.Root?.GetDefaultNamespace() ?? XNamespace.None;
                        var meta = xdoc.Root?.Element(ns + "metadata");
                        if (meta is not null)
                        {
                            id = meta.Element(ns + "id")?.Value.Trim() ?? dirName;
                            title = meta.Element(ns + "title")?.Value.Trim();
                            if (string.IsNullOrWhiteSpace(title)) title = id;
                            version = meta.Element(ns + "version")?.Value.Trim() ?? string.Empty;
                            authors = meta.Element(ns + "authors")?.Value.Trim() ?? "Chocolatey";
                        }
                    }

                    // Skip internal meta-packages ending in .install / .portable if the main id exists cleanly
                    if (id.EndsWith(".install", StringComparison.OrdinalIgnoreCase) &&
                        Directory.Exists(Path.Combine(libDir, id[..^8])))
                        continue;

                    apps.Add(new InstalledApp
                    {
                        Id = $"Chocolatey:{id}",
                        DisplayName = title!,
                        Publisher = authors,
                        Version = version,
                        Source = AppSource.Chocolatey,
                        Framework = InstallerFramework.Chocolatey,
                        InstallLocation = pkgDir,
                        UninstallString = $"choco uninstall {id} -y",
                        QuietUninstallString = $"choco uninstall {id} -y",
                        EstimatedSizeBytes = EstimateDirSize(pkgDir)
                    });
                }
                catch
                {
                    // Skip malformed nuspec
                }
            }
        }
        catch
        {
            // Ignore Chocolatey enumeration issues
        }
        return apps;
    }

    public IReadOnlyList<InstalledApp> EnumeratePortableApps(
        IReadOnlySet<string> knownInstallPaths,
        IEnumerable<string>? rootsOverride = null)
    {
        var apps = new List<InstalledApp>();
        try
        {
            var roots = rootsOverride?.ToList() ?? new List<string>
            {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "PortableApps"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PortableApps")
            };

            foreach (var root in roots)
            {
                if (string.IsNullOrWhiteSpace(root) || !Directory.Exists(root)) continue;
                foreach (var appDir in Directory.EnumerateDirectories(root))
                {
                    var normDir = NormalizePath(appDir);
                    if (knownInstallPaths.Contains(normDir)) continue;

                    var dirName = Path.GetFileName(appDir);
                    if (string.IsNullOrWhiteSpace(dirName)) continue;

                    var exeFiles = Directory.EnumerateFiles(appDir, "*.exe", SearchOption.TopDirectoryOnly)
                        .Where(p =>
                        {
                            var name = Path.GetFileName(p);
                            return !name.Contains("unins", StringComparison.OrdinalIgnoreCase)
                                && !name.Contains("setup", StringComparison.OrdinalIgnoreCase);
                        })
                        .ToList();

                    if (exeFiles.Count == 0) continue;

                    apps.Add(new InstalledApp
                    {
                        Id = $"Portable:{dirName}",
                        DisplayName = dirName,
                        Publisher = "Portable App",
                        Source = AppSource.Portable,
                        Framework = InstallerFramework.Portable,
                        InstallLocation = appDir,
                        DisplayIcon = exeFiles[0],
                        EstimatedSizeBytes = EstimateDirSize(appDir)
                    });
                }
            }
        }
        catch
        {
            // Ignore portable directory scan issues
        }
        return apps;
    }

    private static string? ResolveSteamRoot()
    {
        try
        {
            using var key = Registry.CurrentUser.OpenSubKey(@"Software\Valve\Steam");
            var steamPath = key?.GetValue("SteamPath") as string;
            if (!string.IsNullOrWhiteSpace(steamPath))
            {
                var normalized = steamPath.Replace('/', '\\').Trim();
                if (Directory.Exists(normalized)) return normalized;
            }
        }
        catch { }

        var defaultPath = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),
            "Steam");
        return Directory.Exists(defaultPath) ? defaultPath : null;
    }

    private static Dictionary<string, string> ParseAcfPairs(string content)
    {
        var dict = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        foreach (Match m in VdfKeyValueRegex().Matches(content))
        {
            dict[m.Groups["k"].Value] = m.Groups["v"].Value;
        }
        return dict;
    }

    private static long EstimateDirSize(string dir)
    {
        try
        {
            long sum = 0;
            int count = 0;
            foreach (var file in Directory.EnumerateFiles(dir, "*", SearchOption.AllDirectories))
            {
                try
                {
                    sum += new FileInfo(file).Length;
                }
                catch { }
                if (++count >= 500) break;
            }
            return sum;
        }
        catch
        {
            return 0;
        }
    }

    private static string NormalizePath(string path) =>
        path.Trim().TrimEnd('\\', '/').ToLowerInvariant();
}
