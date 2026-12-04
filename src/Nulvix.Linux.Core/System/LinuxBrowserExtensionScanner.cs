using System.Text.Json;
using Nulvix.Linux.Core.Models;

namespace Nulvix.Linux.Core.System;

public static class LinuxBrowserExtensionScanner
{
    public static IReadOnlyList<LinuxBrowserExtension> ScanAll(string? homeOverride = null)
    {
        var home = string.IsNullOrWhiteSpace(homeOverride)
            ? Environment.GetFolderPath(Environment.SpecialFolder.UserProfile)
            : homeOverride;

        var results = new List<LinuxBrowserExtension>();

        var chromiumRoots = new (string Browser, string ConfigSubPath)[]
        {
            ("Google Chrome", Path.Combine(".config", "google-chrome")),
            ("Chromium", Path.Combine(".config", "chromium")),
            ("Brave", Path.Combine(".config", "BraveSoftware", "Brave-Browser")),
            ("Microsoft Edge", Path.Combine(".config", "microsoft-edge"))
        };

        foreach (var (browser, subPath) in chromiumRoots)
        {
            ScanChromiumRoot(browser, Path.Combine(home, subPath), results);
        }

        ScanFirefoxRoot(Path.Combine(home, ".mozilla", "firefox"), results);

        return results
            .OrderBy(e => e.Browser, StringComparer.OrdinalIgnoreCase)
            .ThenBy(e => e.Name, StringComparer.OrdinalIgnoreCase)
            .ToArray();
    }

    private static void ScanChromiumRoot(string browserName, string browserRoot, List<LinuxBrowserExtension> results)
    {
        if (!Directory.Exists(browserRoot))
        {
            return;
        }

        var profileDirs = Directory.EnumerateDirectories(browserRoot)
            .Where(d =>
            {
                var name = Path.GetFileName(d);
                return name.Equals("Default", StringComparison.Ordinal) ||
                       name.StartsWith("Profile ", StringComparison.Ordinal);
            });

        foreach (var profileDir in profileDirs)
        {
            var profileName = Path.GetFileName(profileDir);
            var extRoot = Path.Combine(profileDir, "Extensions");
            if (!Directory.Exists(extRoot))
            {
                continue;
            }

            foreach (var extDir in Directory.EnumerateDirectories(extRoot))
            {
                var extId = Path.GetFileName(extDir);
                var versionDir = Directory.EnumerateDirectories(extDir)
                    .OrderByDescending(Path.GetFileName, StringComparer.Ordinal)
                    .FirstOrDefault();

                if (versionDir is null)
                {
                    continue;
                }

                var manifestPath = Path.Combine(versionDir, "manifest.json");
                if (!File.Exists(manifestPath))
                {
                    continue;
                }

                try
                {
                    using var doc = JsonDocument.Parse(File.ReadAllText(manifestPath));
                    var root = doc.RootElement;
                    var rawName = root.TryGetProperty("name", out var nEl) ? nEl.GetString() ?? extId : extId;
                    var version = root.TryGetProperty("version", out var vEl) ? vEl.GetString() ?? "0.0" : "0.0";
                    var resolvedName = ResolveChromiumLocalizedName(rawName, versionDir, root);

                    results.Add(new LinuxBrowserExtension(
                        Browser: browserName,
                        Profile: profileName,
                        ExtensionId: extId,
                        Name: resolvedName,
                        Version: version,
                        InstallPath: extDir));
                }
                catch
                {
                    // Skip unreadable or malformed extension manifest
                }
            }
        }
    }

    private static string ResolveChromiumLocalizedName(string rawName, string versionDir, JsonElement manifestRoot)
    {
        if (!rawName.StartsWith("__MSG_", StringComparison.Ordinal) || !rawName.EndsWith("__", StringComparison.Ordinal))
        {
            return rawName;
        }

        var key = rawName[6..^2];
        var defaultLocale = manifestRoot.TryGetProperty("default_locale", out var locEl)
            ? locEl.GetString() ?? "en"
            : "en";

        var candidates = new[]
        {
            Path.Combine(versionDir, "_locales", defaultLocale, "messages.json"),
            Path.Combine(versionDir, "_locales", "en", "messages.json"),
            Path.Combine(versionDir, "_locales", "en_US", "messages.json")
        };

        foreach (var path in candidates)
        {
            if (!File.Exists(path))
            {
                continue;
            }

            try
            {
                using var doc = JsonDocument.Parse(File.ReadAllText(path));
                foreach (var prop in doc.RootElement.EnumerateObject())
                {
                    if (prop.Name.Equals(key, StringComparison.OrdinalIgnoreCase) &&
                        prop.Value.TryGetProperty("message", out var msgEl))
                    {
                        var localized = msgEl.GetString();
                        if (!string.IsNullOrWhiteSpace(localized))
                        {
                            return localized;
                        }
                    }
                }
            }
            catch
            {
                // Ignore malformed locale catalog
            }
        }

        return rawName;
    }

    private static void ScanFirefoxRoot(string firefoxRoot, List<LinuxBrowserExtension> results)
    {
        if (!Directory.Exists(firefoxRoot))
        {
            return;
        }

        foreach (var profileDir in Directory.EnumerateDirectories(firefoxRoot))
        {
            var extJson = Path.Combine(profileDir, "extensions.json");
            if (!File.Exists(extJson))
            {
                continue;
            }

            try
            {
                using var doc = JsonDocument.Parse(File.ReadAllText(extJson));
                if (!doc.RootElement.TryGetProperty("addons", out var addons) || addons.ValueKind != JsonValueKind.Array)
                {
                    continue;
                }

                var profileName = Path.GetFileName(profileDir);
                foreach (var addon in addons.EnumerateArray())
                {
                    var type = addon.TryGetProperty("type", out var tEl) ? tEl.GetString() : null;
                    if (!string.Equals(type, "extension", StringComparison.OrdinalIgnoreCase))
                    {
                        continue;
                    }

                    var id = addon.TryGetProperty("id", out var idEl) ? idEl.GetString() ?? string.Empty : string.Empty;
                    var version = addon.TryGetProperty("version", out var vEl) ? vEl.GetString() ?? "0.0" : "0.0";
                    var path = addon.TryGetProperty("path", out var pEl) ? pEl.GetString() ?? profileDir : profileDir;

                    var name = id;
                    if (addon.TryGetProperty("defaultLocale", out var dlEl) &&
                        dlEl.TryGetProperty("name", out var dnEl) &&
                        !string.IsNullOrWhiteSpace(dnEl.GetString()))
                    {
                        name = dnEl.GetString()!;
                    }

                    if (string.IsNullOrWhiteSpace(id))
                    {
                        continue;
                    }

                    results.Add(new LinuxBrowserExtension(
                        Browser: "Firefox",
                        Profile: profileName,
                        ExtensionId: id,
                        Name: name,
                        Version: version,
                        InstallPath: path));
                }
            }
            catch
            {
                // Ignore malformed extensions.json
            }
        }
    }
}
