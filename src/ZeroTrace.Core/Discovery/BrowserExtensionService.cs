using System.Text.Json;
using ZeroTrace.Core.Abstractions;
using ZeroTrace.Core.Models;

namespace ZeroTrace.Core.Discovery;

public sealed class BrowserExtensionService
{
    private readonly IFileSystem _fs;

    public BrowserExtensionService(IFileSystem fs)
    {
        _fs = fs;
    }

    public Task<IReadOnlyList<BrowserExtension>> DiscoverAllExtensionsAsync()
    {
        return Task.Run<IReadOnlyList<BrowserExtension>>(() =>
        {
            var results = new List<BrowserExtension>();

            try { DiscoverChromiumExtensions("Google Chrome", "chrome", GetChromeUserDataPath(), results); } catch { }
            try { DiscoverChromiumExtensions("Microsoft Edge", "edge", GetEdgeUserDataPath(), results); } catch { }
            try { DiscoverChromiumExtensions("Brave", "brave", GetBraveUserDataPath(), results); } catch { }
            try { DiscoverFirefoxExtensions(results); } catch { }

            return results
                .OrderBy(e => e.Browser)
                .ThenBy(e => e.Name)
                .ToList();
        });
    }

    public Task<bool> UninstallExtensionAsync(BrowserExtension extension)
    {
        return Task.Run(() =>
        {
            try
            {
                // Create a quarantine folder for rollback safety
                var quarantineDir = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "ZeroTrace",
                    "quarantine",
                    $"ext_{extension.BrowserKey}_{extension.ExtensionId}_{DateTimeOffset.UtcNow:yyyyMMdd_HHmmss}");

                Directory.CreateDirectory(quarantineDir);

                // 1. Quarantine & Delete main extension files
                if (!string.IsNullOrWhiteSpace(extension.InstallPath) && Directory.Exists(extension.InstallPath))
                {
                    var parentExtDir = Directory.GetParent(extension.InstallPath)?.FullName;
                    var targetDir = (parentExtDir != null && Path.GetFileName(parentExtDir).Equals(extension.ExtensionId, StringComparison.OrdinalIgnoreCase))
                        ? parentExtDir
                        : extension.InstallPath;

                    try
                    {
                        var backupFiles = Path.Combine(quarantineDir, "extension_files");
                        CopyDirectory(targetDir, backupFiles);
                        Directory.Delete(targetDir, recursive: true);
                    }
                    catch
                    {
                        // Fallback: try deleting individual files/folders
                        try { Directory.Delete(targetDir, recursive: true); } catch { }
                    }
                }
                else if (!string.IsNullOrWhiteSpace(extension.InstallPath) && File.Exists(extension.InstallPath))
                {
                    // For Firefox .xpi file
                    try
                    {
                        var backupFile = Path.Combine(quarantineDir, Path.GetFileName(extension.InstallPath));
                        File.Copy(extension.InstallPath, backupFile, overwrite: true);
                        File.Delete(extension.InstallPath);
                    }
                    catch { }
                }

                // 2. Quarantine & Delete settings / data directory
                if (!string.IsNullOrWhiteSpace(extension.DataPath) && Directory.Exists(extension.DataPath))
                {
                    try
                    {
                        var backupData = Path.Combine(quarantineDir, "settings");
                        CopyDirectory(extension.DataPath, backupData);
                        Directory.Delete(extension.DataPath, recursive: true);
                    }
                    catch { }
                }

                return true;
            }
            catch
            {
                return false;
            }
        });
    }

    private static string GetChromeUserDataPath() =>
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Google", "Chrome", "User Data");

    private static string GetEdgeUserDataPath() =>
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Microsoft", "Edge", "User Data");

    private static string GetBraveUserDataPath() =>
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "BraveSoftware", "Brave-Browser", "User Data");

    private void DiscoverChromiumExtensions(
        string browserName,
        string browserKey,
        string userDataPath,
        List<BrowserExtension> list)
    {
        if (!Directory.Exists(userDataPath)) return;

        // Profile folders typically: Default, Profile 1, Profile 2, etc.
        var profileDirs = new List<DirectoryInfo>();
        var defaultDir = new DirectoryInfo(Path.Combine(userDataPath, "Default"));
        if (defaultDir.Exists) profileDirs.Add(defaultDir);

        foreach (var dir in new DirectoryInfo(userDataPath).GetDirectories("Profile *"))
        {
            profileDirs.Add(dir);
        }

        foreach (var profile in profileDirs)
        {
            var extRoot = Path.Combine(profile.FullName, "Extensions");
            if (!Directory.Exists(extRoot)) continue;

            foreach (var extDir in new DirectoryInfo(extRoot).GetDirectories())
            {
                var extId = extDir.Name;
                // Look for version folders (e.g. 1.0.0_0)
                var versionDirs = extDir.GetDirectories()
                    .OrderByDescending(d => d.LastWriteTimeUtc)
                    .ToList();

                if (versionDirs.Count == 0) continue;
                var latestVer = versionDirs[0];
                var manifestPath = Path.Combine(latestVer.FullName, "manifest.json");
                if (!File.Exists(manifestPath)) continue;

                try
                {
                    var manifestJson = File.ReadAllText(manifestPath);
                    using var doc = JsonDocument.Parse(manifestJson);
                    var root = doc.RootElement;

                    var rawName = root.TryGetProperty("name", out var nEl) ? nEl.GetString() ?? extId : extId;
                    var version = root.TryGetProperty("version", out var vEl) ? vEl.GetString() ?? latestVer.Name : latestVer.Name;
                    var rawDesc = root.TryGetProperty("description", out var dEl) ? dEl.GetString() ?? string.Empty : string.Empty;
                    var defaultLocale = root.TryGetProperty("default_locale", out var dlEl) ? dlEl.GetString() : null;

                    var resolvedName = ResolveChromiumMessage(latestVer.FullName, rawName, defaultLocale);
                    var resolvedDesc = ResolveChromiumMessage(latestVer.FullName, rawDesc, defaultLocale);

                    // Find icon
                    var iconBase64 = ExtractChromiumIcon(latestVer.FullName, root);

                    // Calculate folder size
                    long sizeBytes = 0;
                    try
                    {
                        sizeBytes = extDir.EnumerateFiles("*", SearchOption.AllDirectories).Sum(f => f.Length);
                    }
                    catch { }

                    var dataPath = Path.Combine(profile.FullName, "Local Extension Settings", extId);

                    // Filter out internal non-user components if necessary
                    var isSystem = extId.Length != 32 || resolvedName.StartsWith("Chrome ") || resolvedName.StartsWith("Edge ");

                    list.Add(new BrowserExtension
                    {
                        Id = $"{browserKey}_{profile.Name}_{extId}",
                        ExtensionId = extId,
                        Browser = browserName,
                        BrowserKey = browserKey,
                        ProfileName = profile.Name,
                        ProfilePath = profile.FullName,
                        Name = resolvedName,
                        Version = version,
                        Description = resolvedDesc,
                        IconBase64 = iconBase64,
                        InstallPath = latestVer.FullName,
                        DataPath = Directory.Exists(dataPath) ? dataPath : null,
                        EstimatedSizeBytes = sizeBytes,
                        IsEnabled = true,
                        IsSystemOrBuiltin = isSystem
                    });
                }
                catch { }
            }
        }
    }

    private static string ResolveChromiumMessage(string extensionDir, string messageOrKey, string? defaultLocale)
    {
        if (string.IsNullOrWhiteSpace(messageOrKey)) return string.Empty;
        if (!messageOrKey.StartsWith("__MSG_", StringComparison.OrdinalIgnoreCase) ||
            !messageOrKey.EndsWith("__", StringComparison.OrdinalIgnoreCase))
        {
            return messageOrKey;
        }

        var key = messageOrKey[6..^2];
        var localesDir = Path.Combine(extensionDir, "_locales");
        if (!Directory.Exists(localesDir)) return key;

        var candidateLocales = new List<string>();
        if (!string.IsNullOrWhiteSpace(defaultLocale)) candidateLocales.Add(defaultLocale);
        candidateLocales.AddRange(new[] { "en", "en_US", "en_GB" });

        foreach (var loc in candidateLocales)
        {
            var msgFile = Path.Combine(localesDir, loc, "messages.json");
            if (File.Exists(msgFile))
            {
                var resolved = ReadMessageFromFile(msgFile, key);
                if (!string.IsNullOrWhiteSpace(resolved)) return resolved;
            }
        }

        // Fallback: any locale folder
        try
        {
            foreach (var locSub in Directory.GetDirectories(localesDir))
            {
                var msgFile = Path.Combine(locSub, "messages.json");
                if (File.Exists(msgFile))
                {
                    var resolved = ReadMessageFromFile(msgFile, key);
                    if (!string.IsNullOrWhiteSpace(resolved)) return resolved;
                }
            }
        }
        catch { }

        return key;
    }

    private static string? ReadMessageFromFile(string jsonPath, string key)
    {
        try
        {
            using var doc = JsonDocument.Parse(File.ReadAllText(jsonPath));
            foreach (var prop in doc.RootElement.EnumerateObject())
            {
                if (prop.Name.Equals(key, StringComparison.OrdinalIgnoreCase))
                {
                    if (prop.Value.TryGetProperty("message", out var mEl))
                    {
                        return mEl.GetString();
                    }
                }
            }
        }
        catch { }
        return null;
    }

    private static string? ExtractChromiumIcon(string extensionDir, JsonElement manifestRoot)
    {
        try
        {
            if (!manifestRoot.TryGetProperty("icons", out var iconsEl) || iconsEl.ValueKind != JsonValueKind.Object)
            {
                return null;
            }

            // Prefer larger resolution: 128, 64, 48, 32, 16
            var sizes = new[] { "128", "96", "64", "48", "32", "16" };
            string? iconRelPath = null;
            foreach (var size in sizes)
            {
                if (iconsEl.TryGetProperty(size, out var pathEl) && pathEl.ValueKind == JsonValueKind.String)
                {
                    iconRelPath = pathEl.GetString();
                    if (!string.IsNullOrWhiteSpace(iconRelPath)) break;
                }
            }

            if (string.IsNullOrWhiteSpace(iconRelPath))
            {
                foreach (var prop in iconsEl.EnumerateObject())
                {
                    iconRelPath = prop.Value.GetString();
                    if (!string.IsNullOrWhiteSpace(iconRelPath)) break;
                }
            }

            if (string.IsNullOrWhiteSpace(iconRelPath)) return null;

            var fullPath = Path.Combine(extensionDir, iconRelPath.Replace('/', Path.DirectorySeparatorChar));
            if (!File.Exists(fullPath)) return null;

            var bytes = File.ReadAllBytes(fullPath);
            if (bytes.Length == 0) return null;

            var ext = Path.GetExtension(fullPath).ToLowerInvariant();
            var mime = ext switch
            {
                ".png" => "image/png",
                ".jpg" or ".jpeg" => "image/jpeg",
                ".webp" => "image/webp",
                ".svg" => "image/svg+xml",
                _ => "image/png"
            };

            return $"data:{mime};base64,{Convert.ToBase64String(bytes)}";
        }
        catch
        {
            return null;
        }
    }

    private void DiscoverFirefoxExtensions(List<BrowserExtension> list)
    {
        var ffProfiles = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Mozilla", "Firefox", "Profiles");
        if (!Directory.Exists(ffProfiles)) return;

        foreach (var profDir in new DirectoryInfo(ffProfiles).GetDirectories())
        {
            var extJsonPath = Path.Combine(profDir.FullName, "extensions.json");
            if (!File.Exists(extJsonPath)) continue;

            try
            {
                using var doc = JsonDocument.Parse(File.ReadAllText(extJsonPath));
                if (!doc.RootElement.TryGetProperty("addons", out var addonsEl) || addonsEl.ValueKind != JsonValueKind.Array)
                {
                    continue;
                }

                foreach (var addon in addonsEl.EnumerateArray())
                {
                    var type = addon.TryGetProperty("type", out var tEl) ? tEl.GetString() : null;
                    if (!string.Equals(type, "extension", StringComparison.OrdinalIgnoreCase)) continue;

                    var id = addon.TryGetProperty("id", out var idEl) ? idEl.GetString() : null;
                    if (string.IsNullOrWhiteSpace(id)) continue;

                    var version = addon.TryGetProperty("version", out var vEl) ? vEl.GetString() ?? string.Empty : string.Empty;
                    var location = addon.TryGetProperty("location", out var locEl) ? locEl.GetString() ?? string.Empty : string.Empty;
                    var isSystem = location.Contains("system", StringComparison.OrdinalIgnoreCase) || location.Contains("builtin", StringComparison.OrdinalIgnoreCase);

                    var name = id;
                    var description = string.Empty;

                    if (addon.TryGetProperty("defaultLocale", out var dlEl) && dlEl.ValueKind == JsonValueKind.Object)
                    {
                        if (dlEl.TryGetProperty("name", out var nEl)) name = nEl.GetString() ?? id;
                        if (dlEl.TryGetProperty("description", out var dEl)) description = dEl.GetString() ?? string.Empty;
                    }

                    // Check xpi file or unpacked directory
                    var xpiPath = Path.Combine(profDir.FullName, "extensions", $"{id}.xpi");
                    var unpackedDir = Path.Combine(profDir.FullName, "extensions", id);
                    var installPath = File.Exists(xpiPath) ? xpiPath : Directory.Exists(unpackedDir) ? unpackedDir : string.Empty;

                    long sizeBytes = 0;
                    if (File.Exists(xpiPath)) sizeBytes = new FileInfo(xpiPath).Length;
                    else if (Directory.Exists(unpackedDir))
                    {
                        try { sizeBytes = new DirectoryInfo(unpackedDir).EnumerateFiles("*", SearchOption.AllDirectories).Sum(f => f.Length); } catch { }
                    }

                    list.Add(new BrowserExtension
                    {
                        Id = $"firefox_{profDir.Name}_{id}",
                        ExtensionId = id,
                        Browser = "Mozilla Firefox",
                        BrowserKey = "firefox",
                        ProfileName = profDir.Name,
                        ProfilePath = profDir.FullName,
                        Name = name,
                        Version = version,
                        Description = description,
                        IconBase64 = null,
                        InstallPath = installPath,
                        DataPath = null,
                        EstimatedSizeBytes = sizeBytes,
                        IsEnabled = true,
                        IsSystemOrBuiltin = isSystem
                    });
                }
            }
            catch { }
        }
    }

    private static void CopyDirectory(string sourceDir, string destinationDir)
    {
        var dir = new DirectoryInfo(sourceDir);
        if (!dir.Exists) return;

        Directory.CreateDirectory(destinationDir);

        foreach (var file in dir.GetFiles())
        {
            var targetFilePath = Path.Combine(destinationDir, file.Name);
            file.CopyTo(targetFilePath, overwrite: true);
        }

        foreach (var subDir in dir.GetDirectories())
        {
            var newDestinationDir = Path.Combine(destinationDir, subDir.Name);
            CopyDirectory(subDir.FullName, newDestinationDir);
        }
    }
}
