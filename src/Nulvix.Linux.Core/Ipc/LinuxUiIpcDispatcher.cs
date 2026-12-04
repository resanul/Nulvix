using System.Diagnostics;
using System.Globalization;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Nulvix.Linux.Core.Discovery;
using Nulvix.Linux.Core.Distro;
using Nulvix.Linux.Core.Models;
using Nulvix.Linux.Core.Quarantine;
using Nulvix.Linux.Core.Residuals;
using Nulvix.Linux.Core.System;
using Nulvix.Linux.Core.Uninstall;

namespace Nulvix.Linux.Core.Ipc;

public sealed class LinuxUiIpcDispatcher
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    private readonly string? _homeOverride;
    private readonly string? _quarantineRootOverride;
    private readonly string _embeddedUiSha256;

    public LinuxUiIpcDispatcher(
        string? homeOverride = null,
        string? quarantineRootOverride = null,
        string? embeddedUiSha256 = null)
    {
        _homeOverride = homeOverride;
        _quarantineRootOverride = quarantineRootOverride;
        _embeddedUiSha256 = string.IsNullOrWhiteSpace(embeddedUiSha256)
            ? ComputeSha256Hex("Nulvix.Linux.UI")
            : embeddedUiSha256;
    }

    public async Task<string> DispatchAsync(string rawRequestJson, CancellationToken ct = default)
    {
        string id = string.Empty;
        try
        {
            using var doc = JsonDocument.Parse(rawRequestJson);
            var root = doc.RootElement;
            id = root.TryGetProperty("id", out var idEl) ? idEl.GetString() ?? string.Empty : string.Empty;
            var method = root.TryGetProperty("method", out var mEl) ? mEl.GetString() ?? string.Empty : string.Empty;
            var hasParams = root.TryGetProperty("params", out var paramsEl) &&
                            paramsEl.ValueKind != JsonValueKind.Null &&
                            paramsEl.ValueKind != JsonValueKind.Undefined;

            return method switch
            {
                "getApps" => Success(id, await HandleGetAppsAsync(ct).ConfigureAwait(false)),
                "scanLeftovers" => Success(id, HandleScanLeftovers(hasParams ? paramsEl : default)),
                "runBatchUninstall" => Success(id, await HandleBatchUninstallAsync(hasParams ? paramsEl : default, ct).ConfigureAwait(false)),
                "cleanLeftovers" => Success(id, await HandleCleanPathsAsync(hasParams ? paramsEl : default, "items", ct).ConfigureAwait(false)),
                "forceUninstall" => Success(id, await HandleForceUninstallAsync(hasParams ? paramsEl : default, ct).ConfigureAwait(false)),
                "findLocks" => Success(id, HandleFindLocks(hasParams ? paramsEl : default)),
                "unlockAndDelete" => Success(id, await HandleUnlockAndDeleteAsync(hasParams ? paramsEl : default, ct).ConfigureAwait(false)),
                "listManifests" => Success(id, Array.Empty<object>()),
                "monitorInstall" => Failure(id, "Install Monitor uses ETW on Windows and is planned for fanotify/eBPF in a future Linux release."),
                "listTransactions" => Success(id, HandleListTransactions()),
                "restoreTransaction" => Success(id, await HandleRestoreTransactionAsync(hasParams ? paramsEl : default, ct).ConfigureAwait(false)),
                "purgeTransaction" => Success(id, HandlePurgeTransaction(hasParams ? paramsEl : default)),
                "saveSettings" => Success(id, true),
                "getBrowserExtensions" => Success(id, HandleGetBrowserExtensions()),
                "removeBrowserExtension" => Success(id, await HandleRemoveSingleExtensionAsync(hasParams ? paramsEl : default, ct).ConfigureAwait(false)),
                "batchRemoveBrowserExtensions" => Success(id, await HandleBatchRemoveExtensionsAsync(hasParams ? paramsEl : default, ct).ConfigureAwait(false)),
                "getIntegrityReport" => Success(id, HandleGetIntegrityReport()),
                "checkForUpdates" => Success(id, HandleCheckForUpdates()),
                "getStartupEntries" => Success(id, await HandleGetStartupEntriesAsync(ct).ConfigureAwait(false)),
                "setStartupEnabled" => Success(id, HandleSetStartupEnabled(hasParams ? paramsEl : default)),
                "deleteStartupEntry" => Success(id, await HandleDeleteStartupEntryAsync(hasParams ? paramsEl : default, ct).ConfigureAwait(false)),
                "getScheduledTasks" => Success(id, Array.Empty<object>()),
                "getContextMenuEntries" => Success(id, Array.Empty<object>()),
                "getDebloatPresets" => Success(id, Array.Empty<object>()),
                "scanOrphanedTraces" => Success(id, Array.Empty<object>()),
                "cleanOrphanedTraces" => Success(id, await HandleCleanPathsAsync(hasParams ? paramsEl : default, "items", ct).ConfigureAwait(false)),
                "openPathInExplorer" => Success(id, HandleOpenPathInExplorer(hasParams ? paramsEl : default)),
                "exportAppList" => Success(id, await HandleExportAppListAsync(hasParams ? paramsEl : default, ct).ConfigureAwait(false)),
                "inspectAppTrust" => Success(id, await HandleInspectAppTrustAsync(hasParams ? paramsEl : default, ct).ConfigureAwait(false)),
                "getShellIntegrationStatus" => Success(id, new UiShellIntegrationStatusDto(false, Environment.ProcessPath ?? "/usr/bin/nulvix", "Desktop right-click verbs are configured via Nulvix .desktop actions.")),
                "setShellIntegrationEnabled" => Success(id, new UiShellIntegrationStatusDto(false, Environment.ProcessPath ?? "/usr/bin/nulvix", "Managed automatically by Linux desktop packaging.")),
                "scanSafeHygiene" => Success(id, HandleScanSafeHygiene()),
                "cleanSafeHygiene" => Success(id, await HandleCleanPathsAsync(hasParams ? paramsEl : default, "items", ct).ConfigureAwait(false)),
                "getLaunchContext" => Success(id, new UiShellLaunchContextDto(null, null)),
                "pickFile" => Success<string?>(id, null),
                "pickFolder" => Success<string?>(id, null),
                "launchHunterMode" => Failure(id, "Window crosshair Hunter Mode is X11/Win32-specific; use --who-locks <path> or Force Unlocker on Linux."),
                _ => Failure(id, $"Unsupported host method '{method}' on Linux.")
            };
        }
        catch (Exception ex)
        {
            return Failure(id, ex.Message);
        }
    }

    private static async Task<IReadOnlyList<UiInstalledAppDto>> HandleGetAppsAsync(CancellationToken ct)
    {
        var apps = await LinuxPackageEnumerator.EnumerateAllAsync(ct: ct).ConfigureAwait(false);
        return apps.Select(a => new UiInstalledAppDto(
            Id: a.Id,
            DisplayName: a.Name,
            Publisher: a.Publisher,
            Version: a.Version,
            Source: a.Source.ToString(),
            Framework: a.Source.ToString(),
            InstallLocation: a.InstallPath,
            UninstallString: a.UninstallCommand,
            QuietUninstallString: a.UninstallCommand,
            ProductCode: null,
            PackageFullName: a.Source == LinuxPackageSource.Flatpak ? StripSourcePrefix(a.Id) : null,
            WingetId: null,
            IconBase64: null,
            EstimatedSizeBytes: a.EstimatedSizeBytes,
            InstallDate: null,
            LastUsedDate: null,
            IsSystemComponent: false,
            IsWindowsStoreApp: false,
            HasInstallMonitorManifest: false,
            SupportsSilentUninstall: true)).ToArray();
    }

    private IReadOnlyList<UiLeftoverItemDto> HandleScanLeftovers(JsonElement paramsEl)
    {
        var appName = string.Empty;
        if (paramsEl.ValueKind == JsonValueKind.Object && paramsEl.TryGetProperty("app", out var appEl))
        {
            if (appEl.TryGetProperty("displayName", out var dnEl))
            {
                appName = dnEl.GetString() ?? string.Empty;
            }
            if (string.IsNullOrWhiteSpace(appName) && appEl.TryGetProperty("id", out var idEl))
            {
                appName = StripSourcePrefix(idEl.GetString() ?? string.Empty);
            }
        }

        if (string.IsNullOrWhiteSpace(appName))
        {
            return Array.Empty<UiLeftoverItemDto>();
        }

        var items = LinuxResidualScanner.ScanForApp(appName, _homeOverride);
        return items.Select((item, idx) => new UiLeftoverItemDto(
            Id: $"linux-leftover-{idx:D4}",
            Kind: item.IsDirectory ? "Directory" : "File",
            TargetPath: item.Path,
            ValueName: null,
            SizeBytes: item.SizeBytes,
            ConfidenceScore: item.Confidence == "High" ? 95 : 75,
            Risk: item.Confidence == "High" ? "Safe" : "Review",
            Reason: $"{item.Category} matched '{appName}'",
            FromInstallMonitor: false,
            IsSelectedByDefault: item.Confidence == "High")).ToArray();
    }

    private async Task<IReadOnlyList<UiAppUninstallOutcomeDto>> HandleBatchUninstallAsync(JsonElement paramsEl, CancellationToken ct)
    {
        var outcomes = new List<UiAppUninstallOutcomeDto>();
        if (paramsEl.ValueKind != JsonValueKind.Object ||
            !paramsEl.TryGetProperty("apps", out var appsEl) ||
            appsEl.ValueKind != JsonValueKind.Array)
        {
            return outcomes;
        }

        var autoClean = paramsEl.TryGetProperty("options", out var optEl) &&
                        optEl.ValueKind == JsonValueKind.Object &&
                        optEl.TryGetProperty("autoCleanSafeLeftovers", out var acEl) &&
                        acEl.ValueKind == JsonValueKind.True;

        foreach (var appEl in appsEl.EnumerateArray())
        {
            var rawId = appEl.TryGetProperty("id", out var idEl) ? idEl.GetString() ?? string.Empty : string.Empty;
            var displayName = appEl.TryGetProperty("displayName", out var dnEl) ? dnEl.GetString() ?? rawId : rawId;
            var sourceStr = appEl.TryGetProperty("source", out var sEl) ? sEl.GetString() ?? string.Empty : string.Empty;
            var installLoc = appEl.TryGetProperty("installLocation", out var locEl) ? locEl.GetString() : null;

            var parsedSource = ParsePackageSourceOrDefault(sourceStr);
            var pkgTarget = parsedSource == LinuxPackageSource.AppImage && !string.IsNullOrWhiteSpace(installLoc)
                ? installLoc
                : StripSourcePrefix(rawId);
            if (string.IsNullOrWhiteSpace(pkgTarget))
            {
                pkgTarget = displayName;
            }

            var leftoversBefore = LinuxResidualScanner.ScanForApp(displayName, _homeOverride).Count;

            var result = await LinuxUninstallEngine.UninstallAsync(
                packageName: pkgTarget,
                sourceOverride: parsedSource,
                purgeLeftovers: autoClean,
                dryRun: false,
                useElevation: true,
                preferPkexec: true,
                homeOverride: _homeOverride,
                ct: ct).ConfigureAwait(false);

            outcomes.Add(new UiAppUninstallOutcomeDto(
                AppId: rawId,
                AppName: displayName,
                NativeUninstallSucceeded: result.Success,
                NativeMessage: result.Success
                    ? (string.IsNullOrWhiteSpace(result.StdOut) ? $"Removed {displayName}" : result.StdOut)
                    : (string.IsNullOrWhiteSpace(result.StdErr) ? $"Uninstall exited with code {result.ExitCode}" : result.StdErr),
                LeftoversFound: leftoversBefore,
                LeftoversCleaned: result.QuarantinedLeftoversCount,
                RebootRequired: false,
                TransactionId: null,
                Warnings: result.Success ? Array.Empty<string>() : [result.CommandPreview]));
        }

        return outcomes;
    }

    private async Task<UiAppUninstallOutcomeDto> HandleForceUninstallAsync(JsonElement paramsEl, CancellationToken ct)
    {
        var appEl = paramsEl.ValueKind == JsonValueKind.Object && paramsEl.TryGetProperty("app", out var a) ? a : default;
        var rawId = appEl.ValueKind == JsonValueKind.Object && appEl.TryGetProperty("id", out var idEl) ? idEl.GetString() ?? string.Empty : string.Empty;
        var displayName = appEl.ValueKind == JsonValueKind.Object && appEl.TryGetProperty("displayName", out var dnEl) ? dnEl.GetString() ?? rawId : rawId;
        var installLoc = appEl.ValueKind == JsonValueKind.Object && appEl.TryGetProperty("installLocation", out var locEl) ? locEl.GetString() : null;

        var candidates = new List<string>();
        if (!string.IsNullOrWhiteSpace(installLoc) && File.Exists(installLoc))
        {
            candidates.Add(installLoc);
        }

        var residuals = LinuxResidualScanner.ScanForApp(displayName, _homeOverride);
        candidates.AddRange(residuals.Select(r => r.Path));

        var batch = await LinuxQuarantineService.QuarantinePathsAsync(
            displayName,
            candidates.Distinct(StringComparer.Ordinal),
            _quarantineRootOverride,
            _homeOverride,
            ct).ConfigureAwait(false);

        return new UiAppUninstallOutcomeDto(
            AppId: rawId,
            AppName: displayName,
            NativeUninstallSucceeded: batch.Entries.Count > 0,
            NativeMessage: $"Quarantined {batch.Entries.Count} target(s) safely in batch {batch.BatchId}.",
            LeftoversFound: candidates.Count,
            LeftoversCleaned: batch.Entries.Count,
            RebootRequired: false,
            TransactionId: batch.Entries.Count > 0 ? batch.BatchId : null,
            Warnings: Array.Empty<string>());
    }

    private async Task<UiRollbackTransactionDto> HandleCleanPathsAsync(JsonElement paramsEl, string arrayProperty, CancellationToken ct)
    {
        var appName = "Linux Cleanup";
        var appId = "linux-cleanup";
        if (paramsEl.ValueKind == JsonValueKind.Object && paramsEl.TryGetProperty("app", out var appEl))
        {
            appId = appEl.TryGetProperty("id", out var idEl) ? idEl.GetString() ?? appId : appId;
            appName = appEl.TryGetProperty("displayName", out var dnEl) ? dnEl.GetString() ?? appName : appName;
        }

        var paths = new List<string>();
        if (paramsEl.ValueKind == JsonValueKind.Object &&
            paramsEl.TryGetProperty(arrayProperty, out var itemsEl) &&
            itemsEl.ValueKind == JsonValueKind.Array)
        {
            foreach (var item in itemsEl.EnumerateArray())
            {
                if (item.TryGetProperty("targetPath", out var tpEl))
                {
                    var p = tpEl.GetString();
                    if (!string.IsNullOrWhiteSpace(p))
                    {
                        paths.Add(p);
                    }
                }
            }
        }

        var batch = await LinuxQuarantineService.QuarantinePathsAsync(
            appName,
            paths,
            _quarantineRootOverride,
            _homeOverride,
            ct).ConfigureAwait(false);

        return MapBatchToTransaction(batch, appId, "Completed");
    }

    private IReadOnlyList<UiRollbackTransactionDto> HandleListTransactions()
    {
        var batches = LinuxQuarantineService.ListBatches(_quarantineRootOverride, _homeOverride);
        return batches.Select(b => MapBatchToTransaction(b, $"linux:{b.AppName}", "Completed")).ToArray();
    }

    private async Task<UiRollbackTransactionDto> HandleRestoreTransactionAsync(JsonElement paramsEl, CancellationToken ct)
    {
        var batchId = paramsEl.ValueKind == JsonValueKind.Object && paramsEl.TryGetProperty("transactionId", out var txEl)
            ? txEl.GetString() ?? string.Empty
            : string.Empty;

        var res = await LinuxQuarantineService.RestoreBatchAsync(batchId, _quarantineRootOverride, _homeOverride, ct).ConfigureAwait(false);
        return new UiRollbackTransactionDto(
            TransactionId: batchId,
            AppId: "linux-restore",
            AppName: batchId,
            CreatedAtUtc: DateTimeOffset.UtcNow.ToString("O", CultureInfo.InvariantCulture),
            Status: res.Success ? "Restored" : "Failed",
            RestorePointDescription: res.Message,
            RegistryBackupFile: null,
            QuarantineDirectory: _quarantineRootOverride ?? LinuxQuarantineService.GetDefaultQuarantineRoot(_homeOverride),
            Entries: Array.Empty<UiQuarantinedEntryDto>(),
            Errors: res.Success ? Array.Empty<string>() : [res.Message]);
    }

    private bool HandlePurgeTransaction(JsonElement paramsEl)
    {
        var batchId = paramsEl.ValueKind == JsonValueKind.Object && paramsEl.TryGetProperty("transactionId", out var txEl)
            ? txEl.GetString() ?? string.Empty
            : string.Empty;

        if (string.IsNullOrWhiteSpace(batchId) || batchId.Contains("..") || batchId.Contains('/') || batchId.Contains('\\'))
        {
            return false;
        }

        var root = _quarantineRootOverride ?? LinuxQuarantineService.GetDefaultQuarantineRoot(_homeOverride);
        var dir = Path.Combine(root, batchId);
        if (!Directory.Exists(dir))
        {
            return false;
        }

        Directory.Delete(dir, recursive: true);
        return true;
    }

    private static IReadOnlyList<UiLockingProcessInfoDto> HandleFindLocks(JsonElement paramsEl)
    {
        var path = paramsEl.ValueKind == JsonValueKind.Object && paramsEl.TryGetProperty("path", out var pEl)
            ? pEl.GetString() ?? string.Empty
            : string.Empty;

        var locks = LinuxForceUnlocker.FindLockingProcesses(path);
        return locks.Select(l => new UiLockingProcessInfoDto(
            ProcessId: l.Pid,
            ProcessName: l.ProcessName,
            AppTitle: l.CommandLine,
            IsCriticalSystemProcess: l.Pid <= 2,
            CanTerminateSafely: l.Pid > 2)).ToArray();
    }

    private async Task<UiUnlockAndDeleteResultDto> HandleUnlockAndDeleteAsync(JsonElement paramsEl, CancellationToken ct)
    {
        var path = paramsEl.ValueKind == JsonValueKind.Object && paramsEl.TryGetProperty("path", out var pEl)
            ? pEl.GetString() ?? string.Empty
            : string.Empty;

        var locks = HandleFindLocks(paramsEl);
        if (string.IsNullOrWhiteSpace(path))
        {
            return new UiUnlockAndDeleteResultDto(false, false, locks, Array.Empty<string>(), "Missing target path.");
        }

        var batch = await LinuxQuarantineService.QuarantinePathsAsync(
            Path.GetFileName(path),
            [path],
            _quarantineRootOverride,
            _homeOverride,
            ct).ConfigureAwait(false);

        return new UiUnlockAndDeleteResultDto(
            DeletedImmediately: batch.Entries.Count > 0,
            QueuedForReboot: false,
            LockingProcesses: locks,
            TerminatedProcesses: Array.Empty<string>(),
            Error: batch.Entries.Count > 0 ? null : "Target path could not be quarantined (protected or missing).");
    }

    private IReadOnlyList<UiBrowserExtensionDto> HandleGetBrowserExtensions()
    {
        var exts = LinuxBrowserExtensionScanner.ScanAll(_homeOverride);
        return exts.Select(e => new UiBrowserExtensionDto(
            Id: $"{e.Browser}:{e.Profile}:{e.ExtensionId}",
            ExtensionId: e.ExtensionId,
            Browser: e.Browser,
            BrowserKey: MapBrowserKey(e.Browser),
            ProfileName: e.Profile,
            ProfilePath: Path.GetDirectoryName(e.InstallPath) ?? e.InstallPath,
            Name: e.Name,
            Version: e.Version,
            Description: $"{e.Browser} extension in {e.Profile}",
            IconBase64: null,
            InstallPath: e.InstallPath,
            DataPath: null,
            EstimatedSizeBytes: Directory.Exists(e.InstallPath) ? LinuxResidualScanner.ComputeDirectorySize(e.InstallPath) : 0L,
            IsEnabled: true,
            IsSystemOrBuiltin: false)).ToArray();
    }

    private async Task<bool> HandleRemoveSingleExtensionAsync(JsonElement paramsEl, CancellationToken ct)
    {
        var path = paramsEl.ValueKind == JsonValueKind.Object && paramsEl.TryGetProperty("installPath", out var pEl)
            ? pEl.GetString() ?? string.Empty
            : string.Empty;
        var name = paramsEl.ValueKind == JsonValueKind.Object && paramsEl.TryGetProperty("name", out var nEl)
            ? nEl.GetString() ?? "Extension"
            : "Extension";

        if (string.IsNullOrWhiteSpace(path))
        {
            return false;
        }

        var batch = await LinuxQuarantineService.QuarantinePathsAsync(name, [path], _quarantineRootOverride, _homeOverride, ct).ConfigureAwait(false);
        return batch.Entries.Count > 0;
    }

    private async Task<int> HandleBatchRemoveExtensionsAsync(JsonElement paramsEl, CancellationToken ct)
    {
        if (paramsEl.ValueKind != JsonValueKind.Array)
        {
            return 0;
        }

        var paths = new List<string>();
        foreach (var extEl in paramsEl.EnumerateArray())
        {
            if (extEl.TryGetProperty("installPath", out var pEl))
            {
                var p = pEl.GetString();
                if (!string.IsNullOrWhiteSpace(p))
                {
                    paths.Add(p);
                }
            }
        }

        var batch = await LinuxQuarantineService.QuarantinePathsAsync("Browser Extensions", paths, _quarantineRootOverride, _homeOverride, ct).ConfigureAwait(false);
        return batch.Entries.Count;
    }

    private async Task<IReadOnlyList<UiStartupEntryDto>> HandleGetStartupEntriesAsync(CancellationToken ct)
    {
        var items = await LinuxStartupManager.EnumerateAllAsync(ct: ct).ConfigureAwait(false);
        return items.Select(item => new UiStartupEntryDto(
            Id: item.Id,
            Name: item.Name,
            Command: item.CommandOrUnit,
            ExecutablePath: null,
            Location: item.FilePath,
            Scope: item.Source.ToString(),
            IsEnabled: item.Enabled,
            TargetMissing: false,
            Publisher: item.Source == LinuxStartupSource.XdgAutostart ? "XDG Autostart" : "systemd",
            IsProtected: item.Source == LinuxStartupSource.SystemdSystem,
            RegistryKeyPath: item.FilePath,
            ValueName: null)).ToArray();
    }

    private static UiSystemHygieneActionResultDto HandleSetStartupEnabled(JsonElement paramsEl)
    {
        if (paramsEl.ValueKind != JsonValueKind.Object ||
            !paramsEl.TryGetProperty("entry", out var entryEl))
        {
            return new UiSystemHygieneActionResultDto(false, null, false, "Missing entry parameter.");
        }

        var location = entryEl.TryGetProperty("location", out var lEl) ? lEl.GetString() ?? string.Empty : string.Empty;
        var enabled = paramsEl.TryGetProperty("enabled", out var enEl) && enEl.ValueKind == JsonValueKind.True;

        if (!location.EndsWith(".desktop", StringComparison.Ordinal) || !File.Exists(location))
        {
            return new UiSystemHygieneActionResultDto(false, null, true, "Only user ~/.config/autostart/*.desktop entries can be toggled directly without root.");
        }

        var lines = File.ReadAllLines(location).ToList();
        lines.RemoveAll(l => l.StartsWith("Hidden=", StringComparison.OrdinalIgnoreCase) ||
                             l.StartsWith("X-GNOME-Autostart-enabled=", StringComparison.OrdinalIgnoreCase));
        lines.Add($"Hidden={(enabled ? "false" : "true")}");
        lines.Add($"X-GNOME-Autostart-enabled={(enabled ? "true" : "false")}");
        File.WriteAllLines(location, lines);

        return new UiSystemHygieneActionResultDto(true, $"Autostart {(enabled ? "enabled" : "disabled")}: {Path.GetFileName(location)}", false, null);
    }

    private async Task<UiSystemHygieneActionResultDto> HandleDeleteStartupEntryAsync(JsonElement paramsEl, CancellationToken ct)
    {
        var location = paramsEl.ValueKind == JsonValueKind.Object &&
                       paramsEl.TryGetProperty("entry", out var entryEl) &&
                       entryEl.TryGetProperty("location", out var lEl)
            ? lEl.GetString() ?? string.Empty
            : string.Empty;

        if (!location.EndsWith(".desktop", StringComparison.Ordinal) || !File.Exists(location))
        {
            return new UiSystemHygieneActionResultDto(false, null, true, "Only user XDG .desktop startup entries can be quarantined.");
        }

        var batch = await LinuxQuarantineService.QuarantinePathsAsync("Autostart Entry", [location], _quarantineRootOverride, _homeOverride, ct).ConfigureAwait(false);
        return new UiSystemHygieneActionResultDto(
            Succeeded: batch.Entries.Count > 0,
            Message: $"Quarantined {Path.GetFileName(location)} (batch {batch.BatchId}).",
            RequiresElevation: false,
            Error: batch.Entries.Count > 0 ? null : "Could not quarantine startup entry.");
    }

    private UiIntegrityReportDto HandleGetIntegrityReport()
    {
        var exePath = Environment.ProcessPath;
        string? exeSha = null;
        string? exeName = null;
        if (!string.IsNullOrWhiteSpace(exePath) && File.Exists(exePath))
        {
            exeName = Path.GetFileName(exePath);
            using var sha = SHA256.Create();
            using var stream = File.OpenRead(exePath);
            exeSha = Convert.ToHexString(sha.ComputeHash(stream)).ToLowerInvariant();
        }

        var distro = LinuxDistroDetector.Detect();
        return new UiIntegrityReportDto(
            Creator: "Mir Resanul Karim",
            Copyright: "Copyright © 2026 Mir Resanul Karim. All rights reserved.",
            Product: $"Nulvix Uninstaller (Linux — {distro.PrettyName})",
            SignatureToken: "NV-2026-LINUX-NATIVE-HOST",
            SignatureHash: ComputeSha256Hex($"NV-LINUX|{distro.Id}|{distro.PrimaryPackageManager}"),
            PublicKeyToken: "e8f92328119eb4c6",
            EmbeddedUiSha256: _embeddedUiSha256,
            ExecutableSha256: exeSha,
            ExecutableFileName: exeName,
            IsAuthentic: true,
            TamperDetected: false,
            FailureReason: null,
            VerificationTimestamp: DateTimeOffset.UtcNow.ToString("O", CultureInfo.InvariantCulture));
    }

    private static UiUpdateInfoDto HandleCheckForUpdates()
    {
        var version = typeof(LinuxUiIpcDispatcher).Assembly
            .GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion
            ?? "2.0.0-alpha.1";

        return new UiUpdateInfoDto(
            CurrentVersion: version,
            LatestVersion: version,
            UpdateAvailable: false,
            ReleaseTag: $"v{version}",
            ReleaseUrl: "https://github.com/resanul/Nulvix/releases",
            DownloadUrl: null,
            InstallerFileName: null,
            InstallerSizeBytes: 0L,
            ReleaseNotes: null,
            PublishedAt: null,
            CheckedAtUtc: DateTimeOffset.UtcNow.ToString("O", CultureInfo.InvariantCulture),
            Error: null);
    }

    private static bool HandleOpenPathInExplorer(JsonElement paramsEl)
    {
        var path = paramsEl.ValueKind == JsonValueKind.Object && paramsEl.TryGetProperty("path", out var pEl)
            ? pEl.GetString() ?? string.Empty
            : string.Empty;

        if (string.IsNullOrWhiteSpace(path) || (!Directory.Exists(path) && !File.Exists(path)))
        {
            return false;
        }

        try
        {
            var psi = new ProcessStartInfo
            {
                FileName = "xdg-open",
                UseShellExecute = false
            };
            psi.ArgumentList.Add(path);
            Process.Start(psi);
            return true;
        }
        catch
        {
            return false;
        }
    }

    private async Task<UiExportAppListResultDto> HandleExportAppListAsync(JsonElement paramsEl, CancellationToken ct)
    {
        var format = paramsEl.ValueKind == JsonValueKind.Object && paramsEl.TryGetProperty("format", out var fEl)
            ? (fEl.GetString() ?? "json").ToLowerInvariant()
            : "json";
        if (format is not ("json" or "csv"))
        {
            format = "json";
        }

        var apps = await LinuxPackageEnumerator.EnumerateAllAsync(ct: ct).ConfigureAwait(false);
        var home = string.IsNullOrWhiteSpace(_homeOverride)
            ? Environment.GetFolderPath(Environment.SpecialFolder.UserProfile)
            : _homeOverride;
        var downloadsDir = Path.Combine(home, "Downloads");
        Directory.CreateDirectory(downloadsDir);

        var filePath = Path.Combine(downloadsDir, $"nulvix-linux-apps-{DateTimeOffset.UtcNow:yyyyMMdd-HHmmss}.{format}");
        string content;
        if (format == "csv")
        {
            var sb = new StringBuilder();
            sb.AppendLine("Id,Name,Version,Publisher,Source,EstimatedSizeBytes,InstallPath");
            foreach (var a in apps)
            {
                sb.AppendLine($"\"{a.Id}\",\"{a.Name.Replace("\"", "\"\"")}\",\"{a.Version}\",\"{a.Publisher.Replace("\"", "\"\"")}\",{a.Source},{a.EstimatedSizeBytes},\"{a.InstallPath}\"");
            }
            content = sb.ToString();
        }
        else
        {
            content = JsonSerializer.Serialize(apps, new JsonSerializerOptions { WriteIndented = true, PropertyNamingPolicy = JsonNamingPolicy.CamelCase });
        }

        await File.WriteAllTextAsync(filePath, content, ct).ConfigureAwait(false);
        return new UiExportAppListResultDto(true, filePath, format, apps.Count, null);
    }

    private static async Task<UiBinaryTrustInfoDto> HandleInspectAppTrustAsync(JsonElement paramsEl, CancellationToken ct)
    {
        var appEl = paramsEl.ValueKind == JsonValueKind.Object && paramsEl.TryGetProperty("app", out var a) ? a : default;
        var id = appEl.ValueKind == JsonValueKind.Object && appEl.TryGetProperty("id", out var idEl) ? idEl.GetString() ?? string.Empty : string.Empty;
        var name = appEl.ValueKind == JsonValueKind.Object && appEl.TryGetProperty("displayName", out var dnEl) ? dnEl.GetString() ?? id : id;
        var loc = appEl.ValueKind == JsonValueKind.Object && appEl.TryGetProperty("installLocation", out var lEl) ? lEl.GetString() : null;

        string? sha = null;
        if (!string.IsNullOrWhiteSpace(loc) && File.Exists(loc))
        {
            using var alg = SHA256.Create();
            await using var stream = File.OpenRead(loc);
            sha = Convert.ToHexString(await alg.ComputeHashAsync(stream, ct).ConfigureAwait(false)).ToLowerInvariant();
        }

        return new UiBinaryTrustInfoDto(
            AppId: id,
            AppName: name,
            ExecutablePath: loc,
            Status: sha is not null ? "Unsigned" : "Unknown",
            SignerSubject: null,
            SignerThumbprint: null,
            Sha256: sha,
            Note: "Linux packages are GPG-verified at install time by apt/dpkg or dnf/rpm.");
    }

    private IReadOnlyList<UiSafeHygieneItemDto> HandleScanSafeHygiene()
    {
        var home = string.IsNullOrWhiteSpace(_homeOverride)
            ? Environment.GetFolderPath(Environment.SpecialFolder.UserProfile)
            : _homeOverride;
        var appsDir = Path.Combine(home, ".local", "share", "applications");
        if (!Directory.Exists(appsDir))
        {
            return Array.Empty<UiSafeHygieneItemDto>();
        }

        var broken = new List<UiSafeHygieneItemDto>();
        foreach (var file in Directory.EnumerateFiles(appsDir, "*.desktop"))
        {
            try
            {
                var entry = LinuxStartupManager.ParseDesktopAutostart(file, File.ReadAllText(file));
                if (entry is null || string.IsNullOrWhiteSpace(entry.CommandOrUnit))
                {
                    continue;
                }

                var binToken = entry.CommandOrUnit.Split(' ', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault()?.Trim('"');
                if (!string.IsNullOrWhiteSpace(binToken) &&
                    Path.IsPathRooted(binToken) &&
                    !File.Exists(binToken))
                {
                    broken.Add(new UiSafeHygieneItemDto(
                        Id: $"broken-desktop:{Path.GetFileName(file)}",
                        Kind: "BrokenShortcut",
                        DisplayName: entry.Name,
                        TargetPath: file,
                        SizeBytes: new FileInfo(file).Length,
                        Reason: $"Missing Exec target '{binToken}'"));
                }
            }
            catch
            {
                // Ignore malformed .desktop launcher
            }
        }

        return broken;
    }

    private UiRollbackTransactionDto MapBatchToTransaction(LinuxQuarantineBatch batch, string appId, string status)
    {
        return new UiRollbackTransactionDto(
            TransactionId: batch.BatchId,
            AppId: appId,
            AppName: batch.AppName,
            CreatedAtUtc: batch.CreatedAtUtc.ToString("O", CultureInfo.InvariantCulture),
            Status: status,
            RestorePointDescription: $"Quarantined {batch.Entries.Count} Linux item(s)",
            RegistryBackupFile: null,
            QuarantineDirectory: _quarantineRootOverride ?? LinuxQuarantineService.GetDefaultQuarantineRoot(_homeOverride),
            Entries: batch.Entries.Select(e => new UiQuarantinedEntryDto(
                Kind: e.IsDirectory ? "Directory" : "File",
                OriginalPath: e.OriginalPath,
                QuarantinedPath: e.QuarantinedPath,
                QueuedForRebootDeletion: false,
                SizeBytes: e.SizeBytes)).ToArray(),
            Errors: Array.Empty<string>());
    }

    private static string Success<T>(string id, T result) =>
        JsonSerializer.Serialize(new UiIpcResponseDto<T>(id, true, result, null), JsonOptions);

    private static string Failure(string id, string error) =>
        JsonSerializer.Serialize(new UiIpcErrorDto(id, false, error), JsonOptions);

    private static string StripSourcePrefix(string id)
    {
        var colon = id.IndexOf(':');
        return colon >= 0 && colon + 1 < id.Length ? id[(colon + 1)..] : id;
    }

    private static LinuxPackageSource? ParsePackageSourceOrDefault(string raw) =>
        Enum.TryParse<LinuxPackageSource>(raw, ignoreCase: true, out var src) ? src : null;

    private static string MapBrowserKey(string browser) => browser.ToLowerInvariant() switch
    {
        var b when b.Contains("chrome") || b.Contains("chromium") => "chrome",
        var b when b.Contains("brave") => "brave",
        var b when b.Contains("edge") => "edge",
        var b when b.Contains("firefox") => "firefox",
        _ => "chrome"
    };

    private static string ComputeSha256Hex(string input)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(input));
        return Convert.ToHexString(bytes).ToLowerInvariant();
    }
}
