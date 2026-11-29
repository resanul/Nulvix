using System.Globalization;
using ZeroTrace.Core.Abstractions;
using ZeroTrace.Core.Installers;
using ZeroTrace.Core.Models;

namespace ZeroTrace.Core.Discovery;

public sealed class Win32RegistryEnumerator
{
    private const string UninstallSubKey = @"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall";

    private readonly IRegistryStore _registry;
    private readonly IFileSystem _fs;

    public Win32RegistryEnumerator(IRegistryStore registry, IFileSystem fs)
    {
        _registry = registry;
        _fs = fs;
    }

    public IReadOnlyList<InstalledApp> Enumerate(bool includeSystemComponents = false)
    {
        var apps = new List<InstalledApp>();

        ScanHive(RegistryHiveKind.LocalMachine, RegistryViewKind.Registry64, AppSource.Win32Registry64, includeSystemComponents, apps);
        ScanHive(RegistryHiveKind.LocalMachine, RegistryViewKind.Registry32, AppSource.Win32Registry32, includeSystemComponents, apps);
        ScanHive(RegistryHiveKind.CurrentUser, RegistryViewKind.Default, AppSource.Win32UserRegistry, includeSystemComponents, apps);

        return apps;
    }

    private void ScanHive(
        RegistryHiveKind hive,
        RegistryViewKind view,
        AppSource source,
        bool includeSystemComponents,
        List<InstalledApp> output)
    {
        foreach (var subKeyName in _registry.GetSubKeyNames(hive, UninstallSubKey, view))
        {
            var fullSubPath = $"{UninstallSubKey}\\{subKeyName}";
            var snap = _registry.ReadKey(hive, fullSubPath, view);
            if (snap is null) continue;

            var displayName = GetString(snap, "DisplayName");
            if (string.IsNullOrWhiteSpace(displayName)) continue;

            var isSystem = GetInt(snap, "SystemComponent") == 1
                || !string.IsNullOrWhiteSpace(GetString(snap, "ParentKeyName"))
                || !string.IsNullOrWhiteSpace(GetString(snap, "ParentDisplayName"));

            if (isSystem && !includeSystemComponents) continue;

            var uninstallString = GetString(snap, "UninstallString");
            var quietUninstallString = GetString(snap, "QuietUninstallString");
            if (string.IsNullOrWhiteSpace(uninstallString) && string.IsNullOrWhiteSpace(quietUninstallString))
            {
                if (!includeSystemComponents) continue;
            }

            var installLocation = NormalizePath(GetString(snap, "InstallLocation"));
            var displayIcon = GetString(snap, "DisplayIcon");
            var productCode = InstallerDetector.ExtractProductCode(uninstallString, subKeyName);
            var framework = InstallerDetector.DetectFramework(uninstallString, quietUninstallString, productCode, source);

            // Registry EstimatedSize is stored in KB
            var estimatedKb = GetLong(snap, "EstimatedSize");
            var sizeBytes = estimatedKb > 0 ? estimatedKb * 1024L : 0L;

            var installDate = ParseInstallDate(GetString(snap, "InstallDate"));
            if (installDate is null && !string.IsNullOrWhiteSpace(installLocation))
            {
                installDate = _fs.GetLastWriteTimeUtc(installLocation);
            }

            DateTimeOffset? lastUsed = null;
            var exeCandidate = ExtractIconExecutable(displayIcon);
            if (!string.IsNullOrWhiteSpace(exeCandidate) && _fs.FileExists(exeCandidate))
            {
                lastUsed = _fs.GetLastAccessTimeUtc(exeCandidate);
            }

            output.Add(new InstalledApp
            {
                Id = $"{source}:{subKeyName}",
                DisplayName = displayName.Trim(),
                Publisher = GetString(snap, "Publisher")?.Trim() ?? string.Empty,
                Version = GetString(snap, "DisplayVersion")?.Trim() ?? string.Empty,
                Source = source,
                Framework = framework,
                InstallLocation = installLocation,
                UninstallString = uninstallString,
                QuietUninstallString = quietUninstallString,
                DisplayIcon = displayIcon,
                RegistryKeyPath = snap.FullPath,
                ProductCode = productCode,
                EstimatedSizeBytes = sizeBytes,
                InstallDate = installDate,
                LastUsedDate = lastUsed,
                IsSystemComponent = isSystem
            });
        }
    }

    private static string? GetString(RegistryKeySnapshot snap, string name) =>
        snap.Values.TryGetValue(name, out var v) ? v?.ToString() : null;

    private static int GetInt(RegistryKeySnapshot snap, string name) =>
        snap.Values.TryGetValue(name, out var v) && v is not null && int.TryParse(v.ToString(), out var i) ? i : 0;

    private static long GetLong(RegistryKeySnapshot snap, string name) =>
        snap.Values.TryGetValue(name, out var v) && v is not null && long.TryParse(v.ToString(), out var l) ? l : 0L;

    private static string? NormalizePath(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;
        var clean = Environment.ExpandEnvironmentVariables(raw.Trim().Trim('"')).TrimEnd('\\');
        return string.IsNullOrWhiteSpace(clean) ? null : clean;
    }

    private static string? ExtractIconExecutable(string? displayIcon)
    {
        if (string.IsNullOrWhiteSpace(displayIcon)) return null;
        var s = displayIcon.Trim();
        var comma = s.LastIndexOf(',');
        if (comma > 0) s = s[..comma];
        s = s.Trim().Trim('"');
        return s.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) ? s : null;
    }

    public static DateTimeOffset? ParseInstallDate(string? yyyymmdd)
    {
        if (string.IsNullOrWhiteSpace(yyyymmdd)) return null;
        if (DateTime.TryParseExact(
            yyyymmdd.Trim(),
            "yyyyMMdd",
            CultureInfo.InvariantCulture,
            DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal,
            out var dt))
        {
            return new DateTimeOffset(dt, TimeSpan.Zero);
        }
        return null;
    }
}
