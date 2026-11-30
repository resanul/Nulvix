using ZeroTrace.Core.Abstractions;
using ZeroTrace.Core.Installers;
using ZeroTrace.Core.Models;
using ZeroTrace.Core.Rollback;
using ZeroTrace.Core.Scanner;
using ZeroTrace.Core.Storage;
using ZeroTrace.Core.Unlocker;

namespace ZeroTrace.Core.Queue;

public sealed record UninstallQueueOptions(
    bool SilentMode = true,
    bool CreateRestorePointBeforeBatch = true,
    bool AutoCleanSafeLeftovers = true,
    bool TerminateLockingProcesses = true,
    bool QueueRebootDeletionOnLock = true);

public sealed record AppUninstallOutcome(
    string AppId,
    string AppName,
    bool NativeUninstallSucceeded,
    string NativeMessage,
    int LeftoversFound,
    int LeftoversCleaned,
    bool RebootRequired,
    string? TransactionId,
    IReadOnlyList<string> Warnings);

public sealed record QueueProgressUpdate(
    int CurrentIndex,
    int TotalCount,
    string AppName,
    string Stage);

public sealed class BatchUninstallQueue
{
    private readonly NativeUninstallRunner _nativeRunner;
    private readonly LeftoverScanner _scanner;
    private readonly RollbackEngine _rollback;
    private readonly ILockedFileUnlocker _unlocker;
    private readonly IRestorePointProvider _restorePoints;
    private readonly ManifestStore _manifests;

    public BatchUninstallQueue(
        NativeUninstallRunner nativeRunner,
        LeftoverScanner scanner,
        RollbackEngine rollback,
        ILockedFileUnlocker unlocker,
        IRestorePointProvider restorePoints,
        ManifestStore manifests)
    {
        _nativeRunner = nativeRunner;
        _scanner = scanner;
        _rollback = rollback;
        _unlocker = unlocker;
        _restorePoints = restorePoints;
        _manifests = manifests;
    }

    public async Task<IReadOnlyList<AppUninstallOutcome>> ExecuteBatchAsync(
        IReadOnlyList<InstalledApp> targets,
        IReadOnlyList<InstalledApp> allInstalledApps,
        UninstallQueueOptions options,
        IProgress<QueueProgressUpdate>? progress = null,
        CancellationToken ct = default)
    {
        var outcomes = new List<AppUninstallOutcome>(targets.Count);
        if (targets.Count == 0) return outcomes;

        if (options.CreateRestorePointBeforeBatch)
        {
            progress?.Report(new QueueProgressUpdate(0, targets.Count, targets[0].DisplayName, "Creating Windows System Restore Point..."));
            var desc = targets.Count == 1
                ? $"ZeroTrace: Before uninstalling {targets[0].DisplayName}"
                : $"ZeroTrace: Before batch uninstall ({targets.Count} apps)";
            try
            {
                var rpTask = Task.Run(() => _restorePoints.TryCreateRestorePoint(desc, out _), ct);
                if (!rpTask.Wait(TimeSpan.FromSeconds(10), ct))
                {
                    // Timed out creating restore point, continue with uninstallation
                }
            }
            catch { }
        }

        for (int i = 0; i < targets.Count; i++)
        {
            ct.ThrowIfCancellationRequested();
            var app = targets[i];
            var warnings = new List<string>();

            progress?.Report(new QueueProgressUpdate(i + 1, targets.Count, app.DisplayName, "Running native uninstaller..."));
            var nativeRes = await _nativeRunner.UninstallAsync(app, options.SilentMode, ct: ct);

            progress?.Report(new QueueProgressUpdate(i + 1, targets.Count, app.DisplayName, "Scanning for leftovers..."));
            var manifest = _manifests.FindByAppName(app.DisplayName);
            var leftovers = _scanner.Scan(app, allInstalledApps, manifest, ct);

            var cleanedCount = 0;
            var rebootRequired = nativeRes.ExitCode is 3010 or 1641;
            string? txId = null;

            if (options.AutoCleanSafeLeftovers)
            {
                var safeItems = leftovers.Where(l => l.Risk == RiskTier.Safe).ToList();
                if (safeItems.Count > 0)
                {
                    progress?.Report(new QueueProgressUpdate(i + 1, targets.Count, app.DisplayName, $"Cleaning {safeItems.Count} safe leftovers..."));
                    var tx = _rollback.ExecuteCleanup(
                        app,
                        safeItems,
                        createRestorePoint: false,
                        onFileLockedFallback: (lockedPath, _) =>
                        {
                            var unlockRes = _unlocker.UnlockAndDelete(
                                lockedPath,
                                options.TerminateLockingProcesses,
                                options.QueueRebootDeletionOnLock);

                            if (unlockRes.QueuedForReboot) rebootRequired = true;
                            if (!unlockRes.DeletedImmediately && !unlockRes.QueuedForReboot && unlockRes.Error is not null)
                                warnings.Add(unlockRes.Error);
                        });

                    txId = tx.TransactionId;
                    cleanedCount = tx.Entries.Count;
                    if (tx.Status == TransactionStatus.CompletedRebootRequired) rebootRequired = true;
                    warnings.AddRange(tx.Errors);
                }
            }

            outcomes.Add(new AppUninstallOutcome(
                app.Id,
                app.DisplayName,
                nativeRes.Succeeded,
                nativeRes.Message,
                leftovers.Count,
                cleanedCount,
                rebootRequired,
                txId,
                warnings));
        }

        return outcomes;
    }

    public AppUninstallOutcome ForceUninstallFolderOrApp(
        InstalledApp app,
        IReadOnlyList<InstalledApp> allInstalledApps,
        bool terminateLockingProcesses = true,
        bool createRestorePoint = true)
    {
        var manifest = _manifests.FindByAppName(app.DisplayName);
        var leftovers = _scanner.Scan(app, allInstalledApps, manifest);
        var safeItems = leftovers.Where(l => l.Risk == RiskTier.Safe).ToList();
        var warnings = new List<string>();
        var rebootRequired = false;

        var tx = _rollback.ExecuteCleanup(
            app,
            safeItems,
            createRestorePoint: createRestorePoint,
            onFileLockedFallback: (lockedPath, _) =>
            {
                var res = _unlocker.UnlockAndDelete(lockedPath, terminateLockingProcesses, scheduleRebootFallback: true);
                if (res.QueuedForReboot) rebootRequired = true;
                if (!res.DeletedImmediately && !res.QueuedForReboot && res.Error is not null)
                    warnings.Add(res.Error);
            });

        if (tx.Status == TransactionStatus.CompletedRebootRequired) rebootRequired = true;
        warnings.AddRange(tx.Errors);

        return new AppUninstallOutcome(
            app.Id,
            app.DisplayName,
            NativeUninstallSucceeded: true,
            NativeMessage: "Force Uninstall completed via leftover & lock removal.",
            LeftoversFound: leftovers.Count,
            LeftoversCleaned: tx.Entries.Count,
            RebootRequired: rebootRequired,
            TransactionId: tx.TransactionId,
            Warnings: warnings);
    }
}
