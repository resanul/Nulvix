using System.Runtime.InteropServices;
using System.Text;
using Windows.ApplicationModel;
using Windows.Management.Deployment;
using Nulvix.Core.Abstractions;
using Nulvix.Core.Models;

namespace Nulvix.Core.Discovery;

public sealed class MsiProductEnumerator
{
    private const uint MSIINSTALLCONTEXT_ALL = 7;

    [DllImport("msi.dll", CharSet = CharSet.Unicode)]
    private static extern uint MsiEnumProductsExW(
        string? szProductCode,
        string? szUserSid,
        uint dwContext,
        uint dwIndex,
        StringBuilder szInstalledProductCode,
        out uint pdwInstalledContext,
        StringBuilder? szSid,
        ref uint pcchSid);

    [DllImport("msi.dll", CharSet = CharSet.Unicode)]
    private static extern uint MsiGetProductInfoExW(
        string szProductCode,
        string? szUserSid,
        uint dwContext,
        string szProperty,
        StringBuilder? szValue,
        ref uint pcchValue);

    public IReadOnlyList<InstalledApp> Enumerate()
    {
        var list = new List<InstalledApp>();
        try
        {
            uint index = 0;
            var codeBuf = new StringBuilder(39);
            var sidBuf = new StringBuilder(128);

            // szUserSid = null enumerates current user (managed/unmanaged) + per-machine without requiring admin
            while (index < 50_000)
            {
                codeBuf.Clear();
                sidBuf.Clear();
                uint sidLen = (uint)sidBuf.Capacity;

                var rc = MsiEnumProductsExW(null, null, MSIINSTALLCONTEXT_ALL, index++, codeBuf, out var context, sidBuf, ref sidLen);
                if (rc == 259) break; // ERROR_NO_MORE_ITEMS
                if (rc != 0) break; // Stop on access denied / invalid param instead of spinning

                var productCode = codeBuf.ToString().ToUpperInvariant();
                var sid = sidLen > 0 ? sidBuf.ToString() : null;
                var name = GetProductProp(productCode, sid, context, "InstalledProductName");
                if (string.IsNullOrWhiteSpace(name)) continue;

                var publisher = GetProductProp(productCode, sid, context, "Publisher") ?? string.Empty;
                var version = GetProductProp(productCode, sid, context, "VersionString") ?? string.Empty;
                var installLocation = GetProductProp(productCode, sid, context, "InstallLocation")?.TrimEnd('\\');
                var installDate = Win32RegistryEnumerator.ParseInstallDate(GetProductProp(productCode, sid, context, "InstallDate"));

                list.Add(new InstalledApp
                {
                    Id = $"Msi:{productCode}",
                    DisplayName = name.Trim(),
                    Publisher = publisher.Trim(),
                    Version = version.Trim(),
                    Source = AppSource.MsiProduct,
                    Framework = InstallerFramework.Msi,
                    InstallLocation = string.IsNullOrWhiteSpace(installLocation) ? null : installLocation,
                    UninstallString = $"msiexec.exe /x {productCode}",
                    QuietUninstallString = $"msiexec.exe /x {productCode} /qn /norestart",
                    ProductCode = productCode,
                    InstallDate = installDate
                });
            }
        }
        catch
        {
            // Non-Windows or restricted MSI environment
        }
        return list;
    }

    private static string? GetProductProp(string code, string? sid, uint context, string property)
    {
        uint len = 512;
        var sb = new StringBuilder((int)len);
        var rc = MsiGetProductInfoExW(code, sid, context, property, sb, ref len);
        return rc == 0 ? sb.ToString() : null;
    }
}

public sealed class AppxPackageEnumerator
{
    public IReadOnlyList<InstalledApp> Enumerate(bool includeFrameworks = false)
    {
        var results = new List<InstalledApp>();
        try
        {
            var pm = new PackageManager();
            foreach (var pkg in pm.FindPackagesForUser(string.Empty))
            {
                try
                {
                    if (!includeFrameworks && (pkg.IsFramework || pkg.IsResourcePackage)) continue;
                    var displayName = !string.IsNullOrWhiteSpace(pkg.DisplayName)
                        ? pkg.DisplayName
                        : pkg.Id.Name;

                    if (string.IsNullOrWhiteSpace(displayName)) continue;

                    string? location = null;
                    try { location = pkg.InstalledPath; } catch { }

                    var v = pkg.Id.Version;
                    var versionStr = $"{v.Major}.{v.Minor}.{v.Build}.{v.Revision}";
                    var isSystem = pkg.SignatureKind == PackageSignatureKind.System;

                    results.Add(new InstalledApp
                    {
                        Id = $"Appx:{pkg.Id.FamilyName}",
                        DisplayName = displayName.Trim(),
                        Publisher = pkg.PublisherDisplayName?.Trim() ?? pkg.Id.Publisher,
                        Version = versionStr,
                        Source = AppSource.AppxUwp,
                        Framework = InstallerFramework.Appx,
                        InstallLocation = location,
                        PackageFullName = pkg.Id.FullName,
                        PackageFamilyName = pkg.Id.FamilyName,
                        InstallDate = pkg.InstalledDate,
                        IsSystemComponent = isSystem
                    });
                }
                catch { }
            }
        }
        catch
        {
            // WinRT PackageManager unavailable
        }
        return results;
    }
}

public sealed class WingetEnumerator
{
    private readonly IProcessRunner _runner;

    public WingetEnumerator(IProcessRunner runner) => _runner = runner;

    /// <summary>Returns a mapping of Normalized DisplayName -> Winget Package ID.</summary>
    public async Task<IReadOnlyDictionary<string, string>> GetWingetIdMapAsync(CancellationToken ct = default)
    {
        var map = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        try
        {
            var res = await _runner.RunAsync("winget.exe", "list --disable-interactivity", TimeSpan.FromSeconds(15), ct);
            if (res.TimedOut || res.ExitCode != 0 || string.IsNullOrWhiteSpace(res.StandardOutput)) return map;

            var lines = res.StandardOutput.Split(['\r', '\n'], StringSplitOptions.RemoveEmptyEntries);
            var separatorIndex = Array.FindIndex(lines, l => l.StartsWith("---", StringComparison.Ordinal));
            if (separatorIndex < 1) return map;

            var header = lines[separatorIndex - 1];
            var idCol = header.IndexOf("Id", StringComparison.OrdinalIgnoreCase);
            var verCol = header.IndexOf("Version", StringComparison.OrdinalIgnoreCase);
            if (idCol <= 0 || verCol <= idCol) return map;

            for (int i = separatorIndex + 1; i < lines.Length; i++)
            {
                var line = lines[i];
                if (line.Length <= idCol) continue;

                var name = line[..Math.Min(idCol, line.Length)].Trim();
                var idEnd = Math.Min(verCol, line.Length);
                var id = idEnd > idCol ? line[idCol..idEnd].Trim() : string.Empty;

                if (!string.IsNullOrWhiteSpace(name) && !string.IsNullOrWhiteSpace(id) && !id.Contains(' '))
                {
                    map[name] = id;
                }
            }
        }
        catch
        {
            // Winget not installed or unavailable
        }
        return map;
    }
}

public sealed class AppDiscoveryService
{
    private readonly Win32RegistryEnumerator _win32;
    private readonly MsiProductEnumerator _msi;
    private readonly AppxPackageEnumerator _appx;
    private readonly WingetEnumerator _winget;
    private readonly UnifiedPackageEnumerator _unified = new();

    public AppDiscoveryService(
        IRegistryStore registry,
        IFileSystem fs,
        IProcessRunner processRunner)
    {
        _win32 = new Win32RegistryEnumerator(registry, fs);
        _msi = new MsiProductEnumerator();
        _appx = new AppxPackageEnumerator();
        _winget = new WingetEnumerator(processRunner);
    }

    public async Task<IReadOnlyList<InstalledApp>> DiscoverAllAsync(
        bool includeSystemComponents = false,
        bool includeWingetEnrichment = true,
        CancellationToken ct = default)
    {
        var win32Task = Task.Run(() => _win32.Enumerate(includeSystemComponents), ct);
        var msiTask = Task.Run(() => _msi.Enumerate(), ct);
        var appxTask = Task.Run(() => _appx.Enumerate(includeSystemComponents), ct);
        var wingetTask = includeWingetEnrichment
            ? _winget.GetWingetIdMapAsync(ct)
            : Task.FromResult<IReadOnlyDictionary<string, string>>(new Dictionary<string, string>());

        await Task.WhenAll(win32Task, msiTask, appxTask, wingetTask);

        var merged = new Dictionary<string, InstalledApp>(StringComparer.OrdinalIgnoreCase);
        var seenProductCodes = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var app in win32Task.Result)
        {
            var key = $"{app.DisplayName}|{app.Version}|{app.Source}";
            merged[key] = app;
            if (!string.IsNullOrWhiteSpace(app.ProductCode))
            {
                seenProductCodes.Add(app.ProductCode);
            }
        }

        // Merge orphaned MSI entries not already present in Uninstall registry
        foreach (var msiApp in msiTask.Result)
        {
            if (!string.IsNullOrWhiteSpace(msiApp.ProductCode) && seenProductCodes.Contains(msiApp.ProductCode))
                continue;

            var key = $"MSI|{msiApp.ProductCode ?? msiApp.DisplayName}";
            merged.TryAdd(key, msiApp);
        }

        // Add UWP / MSIX apps
        foreach (var appxApp in appxTask.Result)
        {
            if (appxApp.IsSystemComponent && !includeSystemComponents) continue;
            merged.TryAdd($"APPX|{appxApp.PackageFamilyName}", appxApp);
        }

        // Enrich with Winget IDs & merge Steam / Epic / Scoop / Chocolatey / Portable packages
        var knownInstallDirs = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var knownNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        var wingetMap = wingetTask.Result;
        var finalList = new List<InstalledApp>(merged.Count);
        foreach (var app in merged.Values)
        {
            if (!string.IsNullOrWhiteSpace(app.InstallLocation))
            {
                knownInstallDirs.Add(app.InstallLocation.TrimEnd('\\', '/'));
            }
            knownNames.Add(app.DisplayName.Trim());

            if (wingetMap.TryGetValue(app.DisplayName, out var wingetId))
            {
                finalList.Add(app with { WingetId = wingetId });
            }
            else
            {
                finalList.Add(app);
            }
        }

        var unifiedApps = await Task.Run(() => _unified.EnumerateAll(knownInstallDirs), ct);
        foreach (var extra in unifiedApps)
        {
            var locKey = extra.InstallLocation?.TrimEnd('\\', '/');
            if (!string.IsNullOrWhiteSpace(locKey) && knownInstallDirs.Contains(locKey))
                continue;
            if (extra.Source is AppSource.Steam or AppSource.EpicGames && knownNames.Contains(extra.DisplayName.Trim()))
                continue;

            if (wingetMap.TryGetValue(extra.DisplayName, out var wingetId))
            {
                finalList.Add(extra with { WingetId = wingetId });
            }
            else
            {
                finalList.Add(extra);
            }
        }

        return finalList
            .OrderBy(a => a.DisplayName, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }
}
