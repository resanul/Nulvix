using System.Text;
using System.Text.Json;
using ZeroTrace.Core.Abstractions;
using ZeroTrace.Core.Models;
using ZeroTrace.Core.Platform;
using ZeroTrace.Core.Safety;

namespace ZeroTrace.Core.Rollback;

public sealed class RollbackEngine
{
    private static readonly JsonSerializerOptions JsonOpts = new() { WriteIndented = true };

    private readonly IFileSystem _fs;
    private readonly IRegistryStore _registry;
    private readonly IServiceInspector _services;
    private readonly IScheduledTaskInspector _tasks;
    private readonly IRestorePointProvider _restorePoints;
    private readonly SafetyGuard _safety;
    private readonly string _quarantineRoot;

    public RollbackEngine(
        IFileSystem fs,
        IRegistryStore registry,
        IServiceInspector services,
        IScheduledTaskInspector tasks,
        IRestorePointProvider restorePoints,
        SafetyGuard safety,
        string? quarantineRoot = null)
    {
        _fs = fs;
        _registry = registry;
        _services = services;
        _tasks = tasks;
        _restorePoints = restorePoints;
        _safety = safety;
        _quarantineRoot = quarantineRoot ?? Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "ZeroTrace",
            "quarantine");
    }

    public RollbackTransaction ExecuteCleanup(
        InstalledApp app,
        IEnumerable<LeftoverItem> approvedItems,
        bool createRestorePoint = false,
        Action<string, Exception>? onFileLockedFallback = null)
    {
        var txId = $"{DateTimeOffset.UtcNow:yyyyMMdd_HHmmss}_{Guid.NewGuid().ToString("N")[..8]}";
        var txDir = Path.Combine(_quarantineRoot, txId);
        var filesDir = Path.Combine(txDir, "files");
        _fs.CreateDirectory(filesDir);

        string? restoreDesc = null;
        var errors = new List<string>();
        var entries = new List<QuarantinedEntry>();

        if (createRestorePoint)
        {
            var desc = $"ZeroTrace: Before cleaning {app.DisplayName}";
            if (_restorePoints.TryCreateRestorePoint(desc, out var rpErr))
                restoreDesc = desc;
            else if (!string.IsNullOrWhiteSpace(rpErr))
                errors.Add($"Restore point skipped: {rpErr}");
        }

        var regBackupBuilder = new StringBuilder();
        var hasRegBackup = false;
        var itemIndex = 0;

        foreach (var item in approvedItems)
        {
            // Server-side hard safety re-check (never trust caller alone)
            var safetyEval = _safety.EvaluateLeftover(item);
            if (item.Risk == RiskTier.Protected || safetyEval.IsProtected)
            {
                errors.Add($"Blocked protected item: {item.TargetPath} ({safetyEval.ProtectionReason})");
                continue;
            }

            try
            {
                switch (item.Kind)
                {
                    case LeftoverKind.File:
                    case LeftoverKind.Shortcut:
                        if (_fs.FileExists(item.TargetPath))
                        {
                            var qPath = Path.Combine(filesDir, $"{itemIndex++}_{Path.GetFileName(item.TargetPath)}");
                            try
                            {
                                _fs.MoveFile(item.TargetPath, qPath);
                                entries.Add(new QuarantinedEntry
                                {
                                    Kind = item.Kind,
                                    OriginalPath = item.TargetPath,
                                    QuarantinedPath = qPath,
                                    SizeBytes = item.SizeBytes
                                });
                            }
                            catch (IOException ex) when (onFileLockedFallback is not null)
                            {
                                onFileLockedFallback(item.TargetPath, ex);
                                entries.Add(new QuarantinedEntry
                                {
                                    Kind = item.Kind,
                                    OriginalPath = item.TargetPath,
                                    QueuedForRebootDeletion = true,
                                    SizeBytes = item.SizeBytes
                                });
                            }
                        }
                        break;

                    case LeftoverKind.Directory:
                        if (_fs.DirectoryExists(item.TargetPath))
                        {
                            var qPath = Path.Combine(filesDir, $"{itemIndex++}_{Path.GetFileName(item.TargetPath)}");
                            try
                            {
                                _fs.MoveDirectory(item.TargetPath, qPath);
                                entries.Add(new QuarantinedEntry
                                {
                                    Kind = item.Kind,
                                    OriginalPath = item.TargetPath,
                                    QuarantinedPath = qPath,
                                    SizeBytes = item.SizeBytes
                                });
                            }
                            catch (IOException ex) when (onFileLockedFallback is not null)
                            {
                                onFileLockedFallback(item.TargetPath, ex);
                                entries.Add(new QuarantinedEntry
                                {
                                    Kind = item.Kind,
                                    OriginalPath = item.TargetPath,
                                    QueuedForRebootDeletion = true,
                                    SizeBytes = item.SizeBytes
                                });
                            }
                        }
                        break;

                    case LeftoverKind.RegistryKey:
                    case LeftoverKind.ShellExtension:
                        if (WindowsRegistryStore.TryParseRegistryPath(item.TargetPath, out var hive, out var subKey)
                            && _registry.KeyExists(hive, subKey))
                        {
                            var exported = _registry.ExportKeyToRegFormat(hive, subKey);
                            if (!string.IsNullOrWhiteSpace(exported))
                            {
                                if (!hasRegBackup)
                                {
                                    regBackupBuilder.AppendLine(exported);
                                    hasRegBackup = true;
                                }
                                else
                                {
                                    // Strip duplicate header
                                    var lines = exported.Split('\n').Skip(1);
                                    regBackupBuilder.AppendLine(string.Join('\n', lines));
                                }
                            }
                            _registry.DeleteKeyTree(hive, subKey);
                            entries.Add(new QuarantinedEntry
                            {
                                Kind = item.Kind,
                                OriginalPath = item.TargetPath
                            });
                        }
                        break;

                    case LeftoverKind.RegistryValue:
                        if (!string.IsNullOrWhiteSpace(item.ValueName)
                            && WindowsRegistryStore.TryParseRegistryPath(item.TargetPath, out var vHive, out var vSub)
                            && _registry.KeyExists(vHive, vSub))
                        {
                            var exported = _registry.ExportKeyToRegFormat(vHive, vSub);
                            if (!string.IsNullOrWhiteSpace(exported))
                            {
                                regBackupBuilder.AppendLine(hasRegBackup
                                    ? string.Join('\n', exported.Split('\n').Skip(1))
                                    : exported);
                                hasRegBackup = true;
                            }
                            _registry.DeleteValue(vHive, vSub, item.ValueName);
                            entries.Add(new QuarantinedEntry
                            {
                                Kind = item.Kind,
                                OriginalPath = $"{item.TargetPath}\\{item.ValueName}"
                            });
                        }
                        break;

                    case LeftoverKind.WindowsService:
                        _services.StopAndDeleteService(item.TargetPath);
                        entries.Add(new QuarantinedEntry { Kind = item.Kind, OriginalPath = item.TargetPath });
                        break;

                    case LeftoverKind.ScheduledTask:
                        _tasks.DeleteTask(item.TargetPath);
                        entries.Add(new QuarantinedEntry { Kind = item.Kind, OriginalPath = item.TargetPath });
                        break;
                }
            }
            catch (Exception ex)
            {
                errors.Add($"Failed to clean {item.TargetPath}: {ex.Message}");
            }
        }

        string? regFilePath = null;
        if (hasRegBackup)
        {
            regFilePath = Path.Combine(txDir, "registry_backup.reg");
            _fs.WriteAllText(regFilePath, regBackupBuilder.ToString());
        }

        var needsReboot = entries.Any(e => e.QueuedForRebootDeletion);
        var tx = new RollbackTransaction
        {
            TransactionId = txId,
            AppId = app.Id,
            AppName = app.DisplayName,
            Status = needsReboot ? TransactionStatus.CompletedRebootRequired : TransactionStatus.Completed,
            RestorePointDescription = restoreDesc,
            RegistryBackupFile = regFilePath,
            QuarantineDirectory = txDir,
            Entries = entries,
            Errors = errors
        };

        _fs.WriteAllText(Path.Combine(txDir, "transaction.json"), JsonSerializer.Serialize(tx, JsonOpts));
        return tx;
    }

    public RollbackTransaction RestoreTransaction(string transactionId)
    {
        var txDir = Path.Combine(_quarantineRoot, transactionId);
        var manifestPath = Path.Combine(txDir, "transaction.json");
        if (!_fs.FileExists(manifestPath))
            throw new FileNotFoundException($"Rollback transaction '{transactionId}' not found.", manifestPath);

        var tx = JsonSerializer.Deserialize<RollbackTransaction>(_fs.ReadAllText(manifestPath))
            ?? throw new InvalidOperationException("Corrupted transaction manifest.");

        var errors = new List<string>(tx.Errors);

        // 1. Restore registry keys from .reg backup
        if (!string.IsNullOrWhiteSpace(tx.RegistryBackupFile) && _fs.FileExists(tx.RegistryBackupFile))
        {
            try { _registry.ImportRegFile(tx.RegistryBackupFile); }
            catch (Exception ex) { errors.Add($"Registry restore failed: {ex.Message}"); }
        }

        // 2. Move quarantined files/directories back to original paths
        foreach (var entry in tx.Entries)
        {
            if (string.IsNullOrWhiteSpace(entry.QuarantinedPath)) continue;
            try
            {
                if (entry.Kind is LeftoverKind.File or LeftoverKind.Shortcut && _fs.FileExists(entry.QuarantinedPath))
                {
                    _fs.MoveFile(entry.QuarantinedPath, entry.OriginalPath);
                }
                else if (entry.Kind == LeftoverKind.Directory && _fs.DirectoryExists(entry.QuarantinedPath))
                {
                    _fs.MoveDirectory(entry.QuarantinedPath, entry.OriginalPath);
                }
            }
            catch (Exception ex)
            {
                errors.Add($"Restore failed for {entry.OriginalPath}: {ex.Message}");
            }
        }

        var updated = tx with
        {
            Status = TransactionStatus.Restored,
            Errors = errors
        };

        _fs.WriteAllText(manifestPath, JsonSerializer.Serialize(updated, JsonOpts));
        return updated;
    }

    public IReadOnlyList<RollbackTransaction> ListTransactions()
    {
        var results = new List<RollbackTransaction>();
        if (!_fs.DirectoryExists(_quarantineRoot)) return results;

        foreach (var dir in _fs.EnumerateDirectories(_quarantineRoot))
        {
            var manifestPath = Path.Combine(dir, "transaction.json");
            if (!_fs.FileExists(manifestPath)) continue;
            try
            {
                var tx = JsonSerializer.Deserialize<RollbackTransaction>(_fs.ReadAllText(manifestPath));
                if (tx is not null) results.Add(tx);
            }
            catch { }
        }

        return results.OrderByDescending(t => t.CreatedAtUtc).ToList();
    }

    public void PurgeTransaction(string transactionId)
    {
        var txDir = Path.Combine(_quarantineRoot, transactionId);
        if (_fs.DirectoryExists(txDir))
        {
            _fs.DeleteDirectory(txDir, recursive: true);
        }
    }
}
