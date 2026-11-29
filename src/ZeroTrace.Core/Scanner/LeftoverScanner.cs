using ZeroTrace.Core.Abstractions;
using ZeroTrace.Core.Models;
using ZeroTrace.Core.Safety;

namespace ZeroTrace.Core.Scanner;

public sealed class LeftoverScanner
{
    private readonly IFileSystem _fs;
    private readonly IRegistryStore _registry;
    private readonly IServiceInspector _services;
    private readonly IScheduledTaskInspector _tasks;
    private readonly SafetyGuard _safety;

    public LeftoverScanner(
        IFileSystem fs,
        IRegistryStore registry,
        IServiceInspector services,
        IScheduledTaskInspector tasks,
        SafetyGuard safety)
    {
        _fs = fs;
        _registry = registry;
        _services = services;
        _tasks = tasks;
        _safety = safety;
    }

    public IReadOnlyList<LeftoverItem> Scan(
        InstalledApp app,
        IReadOnlyList<InstalledApp> allInstalledApps,
        UninstallManifest? manifest = null,
        CancellationToken ct = default)
    {
        var found = new Dictionary<string, LeftoverItem>(StringComparer.OrdinalIgnoreCase);
        var publisherShared = SafetyGuard.IsPublisherSharedByOtherApps(app.Publisher, app.Id, allInstalledApps);

        // Stage 1: Deterministic leftovers from Live Install Monitor manifest
        if (manifest is not null)
        {
            ScanFromManifest(manifest, found, ct);
        }

        // Stage 2: Exact InstallLocation remnants
        if (!string.IsNullOrWhiteSpace(app.InstallLocation) && _fs.DirectoryExists(app.InstallLocation))
        {
            AddCandidate(
                found,
                LeftoverKind.Directory,
                app.InstallLocation,
                baseScore: 92,
                reason: "Remaining installation directory.",
                fromManifest: false,
                sizeBytes: _fs.GetDirectorySize(app.InstallLocation, ct));
        }

        // Stage 3: Multi-anchor filesystem search (AppData, LocalAppData, ProgramData, ProgramFiles)
        var appTokens = BuildAnchorTokens(app.DisplayName);
        var publisherTokens = BuildAnchorTokens(app.Publisher);

        ScanFilesystemContainers(app, appTokens, publisherTokens, publisherShared, found, ct);

        // Stage 4: Shortcuts (.lnk) pointing into InstallLocation
        if (!string.IsNullOrWhiteSpace(app.InstallLocation))
        {
            ScanShortcuts(app.InstallLocation, found, ct);
        }

        // Stage 5: Registry leftovers (Software\<Publisher>\<App>, Uninstall remnant, Run keys)
        ScanRegistry(app, appTokens, publisherTokens, publisherShared, found, ct);

        // Stage 6: Windows Services & Scheduled Tasks pointing into InstallLocation
        if (!string.IsNullOrWhiteSpace(app.InstallLocation))
        {
            ScanServicesAndTasks(app.InstallLocation, found, ct);
        }

        return found.Values
            .OrderBy(i => i.Risk)
            .ThenByDescending(i => i.ConfidenceScore)
            .ThenBy(i => i.TargetPath, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    private void ScanFromManifest(UninstallManifest manifest, Dictionary<string, LeftoverItem> found, CancellationToken ct)
    {
        foreach (var dir in manifest.CreatedDirectories)
        {
            ct.ThrowIfCancellationRequested();
            if (_fs.DirectoryExists(dir))
            {
                AddCandidate(found, LeftoverKind.Directory, dir, 96,
                    "Recorded by Live Install Monitor.", fromManifest: true, _fs.GetDirectorySize(dir, ct));
            }
        }

        foreach (var file in manifest.CreatedFiles)
        {
            ct.ThrowIfCancellationRequested();
            if (_fs.FileExists(file))
            {
                AddCandidate(found, LeftoverKind.File, file, 95,
                    "Recorded by Live Install Monitor.", fromManifest: true, _fs.GetFileSize(file));
            }
        }

        foreach (var regKey in manifest.CreatedRegistryKeys)
        {
            ct.ThrowIfCancellationRequested();
            if (Platform.WindowsRegistryStore.TryParseRegistryPath(regKey, out var hive, out var sub)
                && _registry.KeyExists(hive, sub))
            {
                AddCandidate(found, LeftoverKind.RegistryKey, regKey, 95,
                    "Registry key recorded by Live Install Monitor.", fromManifest: true, 0);
            }
        }
    }

    private void ScanFilesystemContainers(
        InstalledApp app,
        IReadOnlyList<string> appTokens,
        IReadOnlyList<string> publisherTokens,
        bool publisherShared,
        Dictionary<string, LeftoverItem> found,
        CancellationToken ct)
    {
        var containers = new[]
        {
            _fs.GetFolderPath(Environment.SpecialFolder.ApplicationData),
            _fs.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            _fs.GetFolderPath(Environment.SpecialFolder.CommonApplicationData),
            _fs.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
            _fs.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86)
        }
        .Where(p => !string.IsNullOrWhiteSpace(p))
        .Distinct(StringComparer.OrdinalIgnoreCase);

        foreach (var container in containers)
        {
            ct.ThrowIfCancellationRequested();
            if (!_fs.DirectoryExists(container!)) continue;

            foreach (var dir in _fs.EnumerateDirectories(container!))
            {
                ct.ThrowIfCancellationRequested();
                var folderName = Path.GetFileName(dir);
                if (string.IsNullOrWhiteSpace(folderName)) continue;

                // Exact app-name folder match
                if (MatchesExactOrNormalized(folderName, app.DisplayName, appTokens))
                {
                    AddCandidate(found, LeftoverKind.Directory, dir, 82,
                        $"Exact application folder match in {Path.GetFileName(container)}.",
                        fromManifest: false, _fs.GetDirectorySize(dir, ct));
                    continue;
                }

                // Publisher folder: check child app subfolder first; otherwise flag publisher folder carefully
                if (!string.IsNullOrWhiteSpace(app.Publisher) && MatchesExactOrNormalized(folderName, app.Publisher, publisherTokens))
                {
                    var matchedChild = false;
                    foreach (var subDir in _fs.EnumerateDirectories(dir))
                    {
                        var subName = Path.GetFileName(subDir);
                        if (MatchesExactOrNormalized(subName, app.DisplayName, appTokens))
                        {
                            AddCandidate(found, LeftoverKind.Directory, subDir, 85,
                                $"Matched {app.Publisher}\\{subName} application data folder.",
                                fromManifest: false, _fs.GetDirectorySize(subDir, ct));
                            matchedChild = true;
                        }
                    }

                    if (!matchedChild)
                    {
                        var score = publisherShared ? 35 : 55;
                        var reason = publisherShared
                            ? $"Publisher folder '{folderName}' is shared by another installed app."
                            : $"Publisher-level folder '{folderName}' (review before deleting).";
                        AddCandidate(found, LeftoverKind.Directory, dir, score, reason,
                            fromManifest: false, _fs.GetDirectorySize(dir, ct));
                    }
                }
            }
        }
    }

    private void ScanShortcuts(string installLocation, Dictionary<string, LeftoverItem> found, CancellationToken ct)
    {
        var normInstall = SafetyGuard.NormalizeFilePath(installLocation);
        var shortcutRoots = new[]
        {
            _fs.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),
            _fs.GetFolderPath(Environment.SpecialFolder.CommonDesktopDirectory),
            _fs.GetFolderPath(Environment.SpecialFolder.Programs),
            _fs.GetFolderPath(Environment.SpecialFolder.CommonPrograms)
        }
        .Where(p => !string.IsNullOrWhiteSpace(p))
        .Distinct(StringComparer.OrdinalIgnoreCase);

        foreach (var root in shortcutRoots)
        {
            ct.ThrowIfCancellationRequested();
            if (!_fs.DirectoryExists(root!)) continue;

            foreach (var lnk in _fs.EnumerateFiles(root!, "*.lnk", recursive: true))
            {
                ct.ThrowIfCancellationRequested();
                var target = _fs.ResolveShortcutTarget(lnk);
                if (string.IsNullOrWhiteSpace(target)) continue;

                var normTarget = SafetyGuard.NormalizeFilePath(target);
                if (normTarget.StartsWith(normInstall + "\\", StringComparison.OrdinalIgnoreCase)
                    || normTarget.Equals(normInstall, StringComparison.OrdinalIgnoreCase))
                {
                    AddCandidate(found, LeftoverKind.Shortcut, lnk, 88,
                        $"Shortcut target points to uninstalled location ({target}).",
                        fromManifest: false, _fs.GetFileSize(lnk));
                }
            }
        }
    }

    private void ScanRegistry(
        InstalledApp app,
        IReadOnlyList<string> appTokens,
        IReadOnlyList<string> publisherTokens,
        bool publisherShared,
        Dictionary<string, LeftoverItem> found,
        CancellationToken ct)
    {
        // 1. Remaining Uninstall registration key
        if (!string.IsNullOrWhiteSpace(app.RegistryKeyPath)
            && Platform.WindowsRegistryStore.TryParseRegistryPath(app.RegistryKeyPath, out var uHive, out var uSub)
            && _registry.KeyExists(uHive, uSub))
        {
            AddCandidate(found, LeftoverKind.RegistryKey, app.RegistryKeyPath, 88,
                "Orphaned Uninstall registry registration key.", fromManifest: false, 0);
        }

        // 2. HKCU\Software & HKLM\Software\<Publisher>\<App> or \<App>
        foreach (var (hive, basePath) in new[]
        {
            (RegistryHiveKind.CurrentUser, "SOFTWARE"),
            (RegistryHiveKind.LocalMachine, "SOFTWARE"),
            (RegistryHiveKind.LocalMachine, @"SOFTWARE\WOW6432Node")
        })
        {
            ct.ThrowIfCancellationRequested();
            foreach (var keyName in _registry.GetSubKeyNames(hive, basePath))
            {
                var fullKey = $"{RegistryKeySnapshot.HivePrefix(hive)}\\{basePath}\\{keyName}";
                if (MatchesExactOrNormalized(keyName, app.DisplayName, appTokens))
                {
                    AddCandidate(found, LeftoverKind.RegistryKey, fullKey, 82,
                        $"Application registry key match ({keyName}).", fromManifest: false, 0);
                    continue;
                }

                if (!string.IsNullOrWhiteSpace(app.Publisher) && MatchesExactOrNormalized(keyName, app.Publisher, publisherTokens))
                {
                    var pubPath = $"{basePath}\\{keyName}";
                    foreach (var childKey in _registry.GetSubKeyNames(hive, pubPath))
                    {
                        if (MatchesExactOrNormalized(childKey, app.DisplayName, appTokens))
                        {
                            var fullChild = $"{RegistryKeySnapshot.HivePrefix(hive)}\\{pubPath}\\{childKey}";
                            AddCandidate(found, LeftoverKind.RegistryKey, fullChild, 85,
                                $"Matched registry key under publisher '{keyName}'.", fromManifest: false, 0);
                        }
                    }

                    if (!publisherShared)
                    {
                        AddCandidate(found, LeftoverKind.RegistryKey, fullKey, 50,
                            $"Publisher-level registry key '{keyName}' (review before deleting).", fromManifest: false, 0);
                    }
                }
            }
        }

        // 3. Startup Run entries pointing to InstallLocation
        if (!string.IsNullOrWhiteSpace(app.InstallLocation))
        {
            var normInstall = SafetyGuard.NormalizeFilePath(app.InstallLocation);
            foreach (var (hive, runPath) in new[]
            {
                (RegistryHiveKind.CurrentUser, @"SOFTWARE\Microsoft\Windows\CurrentVersion\Run"),
                (RegistryHiveKind.LocalMachine, @"SOFTWARE\Microsoft\Windows\CurrentVersion\Run")
            })
            {
                var snap = _registry.ReadKey(hive, runPath);
                if (snap is null) continue;
                foreach (var (valName, valObj) in snap.Values)
                {
                    var strVal = valObj?.ToString();
                    if (!string.IsNullOrWhiteSpace(strVal)
                        && strVal.Contains(normInstall, StringComparison.OrdinalIgnoreCase))
                    {
                        var target = $"{snap.FullPath}\\{valName}";
                        AddCandidate(found, LeftoverKind.RegistryValue, snap.FullPath, 88,
                            $"Startup Run entry '{valName}' references uninstalled folder.",
                            fromManifest: false, 0, valueName: valName, dedupeKey: target);
                    }
                }
            }
        }
    }

    private void ScanServicesAndTasks(string installLocation, Dictionary<string, LeftoverItem> found, CancellationToken ct)
    {
        var normInstall = SafetyGuard.NormalizeFilePath(installLocation);

        foreach (var svc in _services.EnumerateServices())
        {
            ct.ThrowIfCancellationRequested();
            if (!string.IsNullOrWhiteSpace(svc.BinaryPathName)
                && svc.BinaryPathName.Contains(normInstall, StringComparison.OrdinalIgnoreCase))
            {
                AddCandidate(found, LeftoverKind.WindowsService, svc.ServiceName, 90,
                    $"Windows Service '{svc.DisplayName}' binary resides in uninstalled folder.",
                    fromManifest: false, 0);
            }
        }

        foreach (var task in _tasks.EnumerateTasks())
        {
            ct.ThrowIfCancellationRequested();
            if (task.ActionExecutables.Any(exe => exe.Contains(normInstall, StringComparison.OrdinalIgnoreCase)))
            {
                AddCandidate(found, LeftoverKind.ScheduledTask, task.TaskPath, 90,
                    $"Scheduled Task '{task.TaskName}' executes binary inside uninstalled folder.",
                    fromManifest: false, 0);
            }
        }
    }

    private void AddCandidate(
        Dictionary<string, LeftoverItem> found,
        LeftoverKind kind,
        string targetPath,
        int baseScore,
        string reason,
        bool fromManifest,
        long sizeBytes,
        string? valueName = null,
        string? dedupeKey = null)
    {
        var key = $"{kind}:{dedupeKey ?? targetPath}";
        var item = new LeftoverItem
        {
            Id = Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(key)))[..16],
            Kind = kind,
            TargetPath = targetPath,
            ValueName = valueName,
            SizeBytes = sizeBytes,
            ConfidenceScore = baseScore,
            Risk = ScoreToRisk(baseScore),
            Reason = reason,
            FromInstallMonitor = fromManifest
        };

        var eval = _safety.EvaluateLeftover(item);
        if (eval.IsProtected)
        {
            item = item with
            {
                ConfidenceScore = 0,
                Risk = RiskTier.Protected,
                Reason = $"PROTECTED: {eval.ProtectionReason}"
            };
        }

        if (!found.TryGetValue(key, out var existing) || item.ConfidenceScore > existing.ConfidenceScore || item.Risk == RiskTier.Protected)
        {
            found[key] = item;
        }
    }

    private static RiskTier ScoreToRisk(int score) => score switch
    {
        >= 80 => RiskTier.Safe,
        >= 40 => RiskTier.Review,
        _ => RiskTier.Protected
    };

    private static IReadOnlyList<string> BuildAnchorTokens(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return Array.Empty<string>();
        var tokens = new List<string>();
        var cleaned = raw.Trim();
        if (!SafetyGuard.IsGenericStopWord(cleaned))
        {
            tokens.Add(cleaned);
        }

        // Strip trailing version numbers (e.g. "Acme App 2.4.1" -> "Acme App")
        var stripped = System.Text.RegularExpressions.Regex.Replace(cleaned, @"\s+v?\d+(?:\.\d+)*.*$", string.Empty, System.Text.RegularExpressions.RegexOptions.IgnoreCase).Trim();
        if (!string.IsNullOrWhiteSpace(stripped) && !stripped.Equals(cleaned, StringComparison.OrdinalIgnoreCase) && !SafetyGuard.IsGenericStopWord(stripped))
        {
            tokens.Add(stripped);
        }

        return tokens;
    }

    private static bool MatchesExactOrNormalized(string candidateName, string? rawTarget, IReadOnlyList<string> tokens)
    {
        if (string.IsNullOrWhiteSpace(candidateName) || SafetyGuard.IsGenericStopWord(candidateName)) return false;
        if (!string.IsNullOrWhiteSpace(rawTarget) && candidateName.Equals(rawTarget.Trim(), StringComparison.OrdinalIgnoreCase))
            return true;

        var compactCandidate = candidateName.Replace(" ", string.Empty).Replace("-", string.Empty).Replace("_", string.Empty);
        foreach (var token in tokens)
        {
            if (candidateName.Equals(token, StringComparison.OrdinalIgnoreCase)) return true;
            var compactToken = token.Replace(" ", string.Empty).Replace("-", string.Empty).Replace("_", string.Empty);
            if (compactToken.Length >= 5 && compactCandidate.Equals(compactToken, StringComparison.OrdinalIgnoreCase))
                return true;
        }
        return false;
    }
}
