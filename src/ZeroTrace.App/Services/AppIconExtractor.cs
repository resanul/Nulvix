using System.Collections.Concurrent;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
using ZeroTrace.Core.Models;

namespace ZeroTrace.App.Services;

public static class AppIconExtractor
{
    private static readonly ConcurrentDictionary<string, string?> Cache = new(StringComparer.OrdinalIgnoreCase);

    [DllImport("shell32.dll", CharSet = CharSet.Auto)]
    private static extern int ExtractIconEx(string lpszFile, int nIconIndex, out IntPtr phiconLarge, out IntPtr phiconSmall, int nIcons);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool DestroyIcon(IntPtr hIcon);

    /// <summary>
    /// Enriches all applications in parallel with their Base64 PNG icon.
    /// </summary>
    public static IReadOnlyList<InstalledApp> EnrichWithIcons(IReadOnlyList<InstalledApp> apps)
    {
        if (apps.Count == 0) return apps;

        var enriched = new InstalledApp[apps.Count];

        Parallel.For(0, apps.Count, new ParallelOptions { MaxDegreeOfParallelism = Environment.ProcessorCount }, i =>
        {
            var app = apps[i];
            var iconBase64 = GetOrExtractIcon(app);
            enriched[i] = app with { IconBase64 = iconBase64 };
        });

        return enriched;
    }

    public static string? GetOrExtractIcon(InstalledApp app)
    {
        // 1. Try cache by app ID
        if (Cache.TryGetValue(app.Id, out var cached))
        {
            return cached;
        }

        string? result = null;
        try
        {
            result = ExtractIconInternal(app);
        }
        catch
        {
            // Fail gracefully; never crash app enumeration
        }

        Cache[app.Id] = result;
        return result;
    }

    private static string? ExtractIconInternal(InstalledApp app)
    {
        // Path A: DisplayIcon registry value
        if (!string.IsNullOrWhiteSpace(app.DisplayIcon))
        {
            var icon = TryExtractFromDisplayIcon(app.DisplayIcon);
            if (icon != null) return icon;
        }

        // Path B: UWP / MSIX package directory
        if (app.Source == AppSource.AppxUwp && !string.IsNullOrWhiteSpace(app.InstallLocation))
        {
            var icon = TryExtractFromUwpPackage(app.InstallLocation);
            if (icon != null) return icon;
        }

        // Path C: MSI cached icons
        if (app.Source == AppSource.MsiProduct && !string.IsNullOrWhiteSpace(app.ProductCode))
        {
            var icon = TryExtractFromMsiCache(app.ProductCode);
            if (icon != null) return icon;
        }

        // Path D: Scan InstallLocation for executable
        if (!string.IsNullOrWhiteSpace(app.InstallLocation) && Directory.Exists(app.InstallLocation))
        {
            var icon = TryExtractFromInstallDir(app.InstallLocation, app.DisplayName);
            if (icon != null) return icon;
        }

        return null;
    }

    private static string? TryExtractFromDisplayIcon(string displayIconRaw)
    {
        var raw = displayIconRaw.Trim().Trim('\"', '\'');
        int iconIndex = 0;

        // E.g. "C:\Program Files\App\app.exe,0" or "C:\Program Files\App\app.exe,-1"
        var commaIdx = raw.LastIndexOf(',');
        if (commaIdx > 0 && commaIdx < raw.Length - 1)
        {
            var potentialIndex = raw[(commaIdx + 1)..].Trim();
            if (int.TryParse(potentialIndex, out var parsedIndex))
            {
                iconIndex = parsedIndex;
                raw = raw[..commaIdx].Trim().Trim('\"', '\'');
            }
        }

        if (string.IsNullOrWhiteSpace(raw) || !File.Exists(raw))
        {
            return null;
        }

        if (Cache.TryGetValue(raw, out var cachedPathIcon))
        {
            return cachedPathIcon;
        }

        string? res = null;
        var ext = Path.GetExtension(raw).ToLowerInvariant();

        if (ext == ".ico")
        {
            res = LoadIcoFileAsPngBase64(raw);
        }
        else if (ext is ".exe" or ".dll")
        {
            res = ExtractIconFromFile(raw, iconIndex);
        }

        if (res != null)
        {
            Cache[raw] = res;
        }

        return res;
    }

    private static string? ExtractIconFromFile(string filePath, int iconIndex)
    {
        // Try ExtractIconEx first if non-zero index
        if (iconIndex != 0)
        {
            try
            {
                var count = ExtractIconEx(filePath, iconIndex, out var hLarge, out var hSmall, 1);
                var handleToUse = hSmall != IntPtr.Zero ? hSmall : hLarge;
                if (handleToUse != IntPtr.Zero)
                {
                    try
                    {
                        using var ico = Icon.FromHandle(handleToUse);
                        return IconToPngBase64(ico);
                    }
                    finally
                    {
                        if (hLarge != IntPtr.Zero) DestroyIcon(hLarge);
                        if (hSmall != IntPtr.Zero && hSmall != hLarge) DestroyIcon(hSmall);
                    }
                }
            }
            catch { }
        }

        // Fallback to Icon.ExtractAssociatedIcon
        try
        {
            using var associated = Icon.ExtractAssociatedIcon(filePath);
            if (associated != null)
            {
                return IconToPngBase64(associated);
            }
        }
        catch { }

        return null;
    }

    private static string? TryExtractFromUwpPackage(string packageDir)
    {
        try
        {
            if (!Directory.Exists(packageDir)) return null;

            // Search common asset locations
            var candidates = new List<string>();
            var assetsDir = Path.Combine(packageDir, "Assets");
            if (Directory.Exists(assetsDir))
            {
                candidates.AddRange(Directory.EnumerateFiles(assetsDir, "*targetsize*.png", SearchOption.TopDirectoryOnly));
                candidates.AddRange(Directory.EnumerateFiles(assetsDir, "*Square44x44Logo*.png", SearchOption.TopDirectoryOnly));
                candidates.AddRange(Directory.EnumerateFiles(assetsDir, "*Logo*.png", SearchOption.TopDirectoryOnly));
            }
            else
            {
                candidates.AddRange(Directory.EnumerateFiles(packageDir, "*Logo*.png", SearchOption.TopDirectoryOnly));
            }

            // Prefer 32x32 or 44x44 or smallest targetsize
            var best = candidates
                .Where(f => !f.Contains("contrast-white", StringComparison.OrdinalIgnoreCase))
                .OrderBy(f => f.Contains("targetsize-32", StringComparison.OrdinalIgnoreCase) ? 0 :
                              f.Contains("targetsize-44", StringComparison.OrdinalIgnoreCase) ? 1 :
                              f.Contains("targetsize-48", StringComparison.OrdinalIgnoreCase) ? 2 :
                              f.Contains("Square44x44Logo", StringComparison.OrdinalIgnoreCase) ? 3 : 10)
                .FirstOrDefault();

            if (best != null && File.Exists(best))
            {
                var bytes = File.ReadAllBytes(best);
                return $"data:image/png;base64,{Convert.ToBase64String(bytes)}";
            }
        }
        catch { }

        return null;
    }

    private static string? TryExtractFromMsiCache(string productCode)
    {
        try
        {
            var installerDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "Installer", productCode);
            if (Directory.Exists(installerDir))
            {
                foreach (var exe in Directory.EnumerateFiles(installerDir, "*.exe", SearchOption.TopDirectoryOnly))
                {
                    var res = ExtractIconFromFile(exe, 0);
                    if (res != null) return res;
                }
            }
        }
        catch { }

        return null;
    }

    private static string? TryExtractFromInstallDir(string installLocation, string appName)
    {
        try
        {
            var exes = Directory.EnumerateFiles(installLocation, "*.exe", SearchOption.TopDirectoryOnly)
                .Where(f =>
                {
                    var name = Path.GetFileName(f).ToLowerInvariant();
                    return !name.StartsWith("unins") &&
                           !name.StartsWith("setup") &&
                           !name.StartsWith("crash") &&
                           !name.StartsWith("helper") &&
                           !name.Contains("update");
                })
                .ToList();

            // Try to match exe name with app name
            var simplifiedAppName = new string(appName.Where(char.IsLetterOrDigit).ToArray()).ToLowerInvariant();
            var matched = exes.FirstOrDefault(e =>
            {
                var fn = Path.GetFileNameWithoutExtension(e).ToLowerInvariant();
                return simplifiedAppName.Contains(fn) || fn.Contains(simplifiedAppName);
            }) ?? exes.FirstOrDefault();

            if (matched != null)
            {
                return ExtractIconFromFile(matched, 0);
            }
        }
        catch { }

        return null;
    }

    private static string? LoadIcoFileAsPngBase64(string icoPath)
    {
        try
        {
            using var ico = new Icon(icoPath);
            return IconToPngBase64(ico);
        }
        catch
        {
            return null;
        }
    }

    private static string? IconToPngBase64(Icon icon)
    {
        try
        {
            using var bmp = icon.ToBitmap();
            using var ms = new MemoryStream();
            bmp.Save(ms, ImageFormat.Png);
            return $"data:image/png;base64,{Convert.ToBase64String(ms.ToArray())}";
        }
        catch
        {
            return null;
        }
    }
}
