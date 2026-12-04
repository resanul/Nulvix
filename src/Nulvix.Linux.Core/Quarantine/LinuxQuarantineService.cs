using System.Security.Cryptography;
using System.Text.Json;
using Nulvix.Linux.Core.Models;
using Nulvix.Linux.Core.Residuals;

namespace Nulvix.Linux.Core.Quarantine;

public static class LinuxQuarantineService
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = true
    };

    public static string GetDefaultQuarantineRoot(string? homeOverride = null)
    {
        var home = string.IsNullOrWhiteSpace(homeOverride)
            ? Environment.GetFolderPath(Environment.SpecialFolder.UserProfile)
            : homeOverride;
        return Path.Combine(home, ".local", "share", "nulvix", "quarantine");
    }

    public static async Task<LinuxQuarantineBatch> QuarantinePathsAsync(
        string appName,
        IEnumerable<string> paths,
        string? quarantineRootOverride = null,
        string? homeOverride = null,
        CancellationToken ct = default)
    {
        var root = string.IsNullOrWhiteSpace(quarantineRootOverride)
            ? GetDefaultQuarantineRoot(homeOverride)
            : Path.GetFullPath(quarantineRootOverride);

        Directory.CreateDirectory(root);

        var batchId = $"{DateTimeOffset.UtcNow:yyyyMMddHHmmss}-{Guid.NewGuid().ToString("N")[..8]}";
        var batchDir = Path.Combine(root, batchId);
        var payloadDir = Path.Combine(batchDir, "payload");
        Directory.CreateDirectory(payloadDir);

        var entries = new List<LinuxQuarantineEntry>();
        var idx = 0;

        foreach (var rawPath in paths)
        {
            ct.ThrowIfCancellationRequested();
            if (string.IsNullOrWhiteSpace(rawPath))
            {
                continue;
            }

            var fullOriginal = LinuxResidualScanner.NormalizePath(rawPath);
            if (LinuxResidualScanner.IsProtectedPath(fullOriginal, homeOverride))
            {
                continue;
            }

            var isDir = Directory.Exists(fullOriginal);
            var isFile = !isDir && File.Exists(fullOriginal);
            if (!isDir && !isFile)
            {
                continue;
            }

            idx++;
            var leafName = Path.GetFileName(fullOriginal);
            var destPath = Path.Combine(payloadDir, $"{idx:D3}_{leafName}");

            long sizeBytes;
            string sha256;

            if (isDir)
            {
                sizeBytes = LinuxResidualScanner.ComputeDirectorySize(fullOriginal);
                MoveDirectorySafely(fullOriginal, destPath);
                sha256 = ComputeDirectoryManifestHash(destPath);
            }
            else
            {
                sizeBytes = new FileInfo(fullOriginal).Length;
                sha256 = await ComputeFileSha256Async(fullOriginal, ct).ConfigureAwait(false);
                MoveFileSafely(fullOriginal, destPath);
            }

            entries.Add(new LinuxQuarantineEntry(
                OriginalPath: fullOriginal,
                QuarantinedPath: destPath,
                Sha256: sha256,
                SizeBytes: sizeBytes,
                IsDirectory: isDir));
        }

        var batch = new LinuxQuarantineBatch(
            BatchId: batchId,
            CreatedAtUtc: DateTimeOffset.UtcNow,
            AppName: appName,
            Entries: entries);

        if (entries.Count == 0)
        {
            if (Directory.Exists(batchDir))
            {
                Directory.Delete(batchDir, recursive: true);
            }
            return batch;
        }

        var manifestPath = Path.Combine(batchDir, "manifest.json");
        var json = JsonSerializer.Serialize(batch, JsonOptions);
        await File.WriteAllTextAsync(manifestPath, json, ct).ConfigureAwait(false);

        return batch;
    }

    public static IReadOnlyList<LinuxQuarantineBatch> ListBatches(string? quarantineRootOverride = null, string? homeOverride = null)
    {
        var root = string.IsNullOrWhiteSpace(quarantineRootOverride)
            ? GetDefaultQuarantineRoot(homeOverride)
            : Path.GetFullPath(quarantineRootOverride);

        if (!Directory.Exists(root))
        {
            return Array.Empty<LinuxQuarantineBatch>();
        }

        var batches = new List<LinuxQuarantineBatch>();
        foreach (var dir in Directory.EnumerateDirectories(root))
        {
            var manifestPath = Path.Combine(dir, "manifest.json");
            if (!File.Exists(manifestPath))
            {
                continue;
            }

            try
            {
                var json = File.ReadAllText(manifestPath);
                var batch = JsonSerializer.Deserialize<LinuxQuarantineBatch>(json, JsonOptions);
                if (batch is not null)
                {
                    batches.Add(batch);
                }
            }
            catch
            {
                // Ignore malformed manifests
            }
        }

        return batches.OrderByDescending(b => b.CreatedAtUtc).ToArray();
    }

    public static async Task<LinuxQuarantineRestoreResult> RestoreBatchAsync(
        string batchId,
        string? quarantineRootOverride = null,
        string? homeOverride = null,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(batchId) ||
            batchId.Contains("..") ||
            batchId.Contains('/') ||
            batchId.Contains('\\'))
        {
            return new LinuxQuarantineRestoreResult(false, batchId, 0, 0, "Invalid quarantine batch ID.");
        }

        var root = string.IsNullOrWhiteSpace(quarantineRootOverride)
            ? GetDefaultQuarantineRoot(homeOverride)
            : Path.GetFullPath(quarantineRootOverride);
        var batchDir = Path.Combine(root, batchId);
        var manifestPath = Path.Combine(batchDir, "manifest.json");

        if (!File.Exists(manifestPath))
        {
            return new LinuxQuarantineRestoreResult(false, batchId, 0, 0, $"Batch '{batchId}' not found.");
        }

        var json = await File.ReadAllTextAsync(manifestPath, ct).ConfigureAwait(false);
        var batch = JsonSerializer.Deserialize<LinuxQuarantineBatch>(json, JsonOptions);
        if (batch is null)
        {
            return new LinuxQuarantineRestoreResult(false, batchId, 0, 0, $"Corrupt manifest in batch '{batchId}'.");
        }

        var restored = 0;
        var failed = 0;

        foreach (var entry in batch.Entries)
        {
            ct.ThrowIfCancellationRequested();
            try
            {
                if (entry.IsDirectory && Directory.Exists(entry.QuarantinedPath))
                {
                    var parent = Path.GetDirectoryName(entry.OriginalPath);
                    if (!string.IsNullOrWhiteSpace(parent))
                    {
                        Directory.CreateDirectory(parent);
                    }
                    MoveDirectorySafely(entry.QuarantinedPath, entry.OriginalPath);
                    restored++;
                }
                else if (!entry.IsDirectory && File.Exists(entry.QuarantinedPath))
                {
                    var parent = Path.GetDirectoryName(entry.OriginalPath);
                    if (!string.IsNullOrWhiteSpace(parent))
                    {
                        Directory.CreateDirectory(parent);
                    }
                    MoveFileSafely(entry.QuarantinedPath, entry.OriginalPath);
                    restored++;
                }
                else
                {
                    failed++;
                }
            }
            catch
            {
                failed++;
            }
        }

        if (failed == 0 && Directory.Exists(batchDir))
        {
            Directory.Delete(batchDir, recursive: true);
        }

        return new LinuxQuarantineRestoreResult(
            Success: failed == 0,
            BatchId: batchId,
            RestoredCount: restored,
            FailedCount: failed,
            Message: failed == 0
                ? $"Restored {restored} item(s) from batch {batchId}."
                : $"Restored {restored} item(s), {failed} failed.");
    }

    private static void MoveFileSafely(string src, string dst)
    {
        try
        {
            File.Move(src, dst, overwrite: true);
        }
        catch (IOException)
        {
            File.Copy(src, dst, overwrite: true);
            File.Delete(src);
        }
    }

    private static void MoveDirectorySafely(string src, string dst)
    {
        if (Directory.Exists(dst))
        {
            Directory.Delete(dst, recursive: true);
        }

        try
        {
            Directory.Move(src, dst);
        }
        catch (IOException)
        {
            CopyDirectoryRecursive(src, dst);
            Directory.Delete(src, recursive: true);
        }
    }

    private static void CopyDirectoryRecursive(string sourceDir, string destinationDir)
    {
        Directory.CreateDirectory(destinationDir);
        foreach (var file in Directory.GetFiles(sourceDir))
        {
            var targetFile = Path.Combine(destinationDir, Path.GetFileName(file));
            File.Copy(file, targetFile, overwrite: true);
        }

        foreach (var subDir in Directory.GetDirectories(sourceDir))
        {
            var targetSubDir = Path.Combine(destinationDir, Path.GetFileName(subDir));
            CopyDirectoryRecursive(subDir, targetSubDir);
        }
    }

    private static async Task<string> ComputeFileSha256Async(string filePath, CancellationToken ct)
    {
        using var sha = SHA256.Create();
        await using var stream = File.OpenRead(filePath);
        var hash = await sha.ComputeHashAsync(stream, ct).ConfigureAwait(false);
        return Convert.ToHexString(hash).ToLowerInvariant();
    }

    private static string ComputeDirectoryManifestHash(string dirPath)
    {
        using var sha = SHA256.Create();
        var files = Directory.EnumerateFiles(dirPath, "*", SearchOption.AllDirectories)
            .OrderBy(p => p, StringComparer.Ordinal)
            .ToArray();

        using var ms = new MemoryStream();
        using var writer = new StreamWriter(ms);
        foreach (var f in files)
        {
            var rel = Path.GetRelativePath(dirPath, f);
            var len = new FileInfo(f).Length;
            writer.WriteLine($"{rel}:{len}");
        }
        writer.Flush();
        ms.Position = 0;
        var hash = sha.ComputeHash(ms);
        return Convert.ToHexString(hash).ToLowerInvariant();
    }
}
