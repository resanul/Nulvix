using System.Collections.Concurrent;
using System.Diagnostics;
using Microsoft.Diagnostics.Tracing.Parsers;
using Microsoft.Diagnostics.Tracing.Session;
using ZeroTrace.Core.Abstractions;
using ZeroTrace.Core.Discovery;
using ZeroTrace.Core.Models;
using ZeroTrace.Core.Safety;
using ZeroTrace.Core.Storage;

namespace ZeroTrace.Core.Monitor;

public sealed record InstallSnapshot(
    HashSet<string> UninstallRegistryKeys,
    HashSet<string> ServiceNames,
    HashSet<string> ScheduledTaskPaths);

public sealed record InstallMonitorProgress(
    string Stage,
    int TrackedProcessCount,
    int RecordedFileCount,
    int RecordedRegistryCount,
    string? LastEventPath);

public sealed class LiveInstallMonitor
{
    private readonly IRegistryStore _registry;
    private readonly IFileSystem _fs;
    private readonly IServiceInspector _services;
    private readonly IScheduledTaskInspector _tasks;
    private readonly ManifestStore _manifestStore;

    public LiveInstallMonitor(
        IRegistryStore registry,
        IFileSystem fs,
        IServiceInspector services,
        IScheduledTaskInspector tasks,
        ManifestStore manifestStore)
    {
        _registry = registry;
        _fs = fs;
        _services = services;
        _tasks = tasks;
        _manifestStore = manifestStore;
    }

    public InstallSnapshot CaptureSnapshot()
    {
        var keys = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var (hive, view) in new[]
        {
            (RegistryHiveKind.LocalMachine, RegistryViewKind.Registry64),
            (RegistryHiveKind.LocalMachine, RegistryViewKind.Registry32),
            (RegistryHiveKind.CurrentUser, RegistryViewKind.Default)
        })
        {
            const string basePath = @"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall";
            foreach (var sub in _registry.GetSubKeyNames(hive, basePath, view))
            {
                keys.Add($"{RegistryKeySnapshot.HivePrefix(hive)}|{view}|{basePath}\\{sub}");
            }
        }

        var svcs = _services.EnumerateServices()
            .Select(s => s.ServiceName)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        var tasks = _tasks.EnumerateTasks()
            .Select(t => t.TaskPath)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        return new InstallSnapshot(keys, svcs, tasks);
    }

    public static UninstallManifest DiffSnapshots(
        InstallSnapshot before,
        InstallSnapshot after,
        string appName,
        string? publisher,
        string? installerPath,
        IEnumerable<string>? etwCreatedFiles = null,
        IEnumerable<string>? etwCreatedDirectories = null,
        IEnumerable<string>? etwCreatedRegistryKeys = null,
        IFileSystem? fs = null)
    {
        var newRegKeys = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var k in after.UninstallRegistryKeys.Except(before.UninstallRegistryKeys, StringComparer.OrdinalIgnoreCase))
        {
            var parts = k.Split('|', 3);
            if (parts.Length == 3)
                newRegKeys.Add($"{parts[0]}\\{parts[2]}");
        }

        if (etwCreatedRegistryKeys is not null)
        {
            foreach (var rk in etwCreatedRegistryKeys)
            {
                if (!string.IsNullOrWhiteSpace(rk))
                    newRegKeys.Add(SafetyGuard.NormalizeRegistryPath(rk));
            }
        }

        var newServices = after.ServiceNames
            .Except(before.ServiceNames, StringComparer.OrdinalIgnoreCase)
            .OrderBy(s => s, StringComparer.OrdinalIgnoreCase)
            .ToList();

        var newTasks = after.ScheduledTaskPaths
            .Except(before.ScheduledTaskPaths, StringComparer.OrdinalIgnoreCase)
            .OrderBy(t => t, StringComparer.OrdinalIgnoreCase)
            .ToList();

        var tempRoot = Path.GetTempPath().TrimEnd('\\');
        var files = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        if (etwCreatedFiles is not null)
        {
            foreach (var f in etwCreatedFiles)
            {
                if (string.IsNullOrWhiteSpace(f)) continue;
                var norm = SafetyGuard.NormalizeFilePath(f);
                if (norm.StartsWith(tempRoot, StringComparison.OrdinalIgnoreCase)) continue;
                if (fs is not null && !fs.FileExists(norm)) continue;
                files.Add(norm);
            }
        }

        var dirs = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        if (etwCreatedDirectories is not null)
        {
            foreach (var d in etwCreatedDirectories)
            {
                if (string.IsNullOrWhiteSpace(d)) continue;
                var norm = SafetyGuard.NormalizeFilePath(d);
                if (norm.StartsWith(tempRoot, StringComparison.OrdinalIgnoreCase)) continue;
                if (fs is not null && !fs.DirectoryExists(norm)) continue;
                dirs.Add(norm);
            }
        }

        return new UninstallManifest
        {
            ManifestId = $"{DateTimeOffset.UtcNow:yyyyMMdd_HHmmss}_{Guid.NewGuid().ToString("N")[..8]}",
            AppName = appName,
            Publisher = publisher,
            InstallerPath = installerPath,
            RecordedAtUtc = DateTimeOffset.UtcNow,
            CreatedFiles = files.OrderBy(x => x, StringComparer.OrdinalIgnoreCase).ToList(),
            CreatedDirectories = dirs.OrderBy(x => x, StringComparer.OrdinalIgnoreCase).ToList(),
            CreatedRegistryKeys = newRegKeys.OrderBy(x => x, StringComparer.OrdinalIgnoreCase).ToList(),
            CreatedServices = newServices,
            CreatedScheduledTasks = newTasks
        };
    }

    public async Task<UninstallManifest> MonitorInstallerAsync(
        string installerPath,
        string? arguments = null,
        string? appNameHint = null,
        IProgress<InstallMonitorProgress>? progress = null,
        CancellationToken ct = default)
    {
        if (!File.Exists(installerPath))
            throw new FileNotFoundException("Installer executable not found.", installerPath);

        var before = CaptureSnapshot();
        var trackedPids = new ConcurrentDictionary<int, byte>();
        var createdFiles = new ConcurrentDictionary<string, byte>(StringComparer.OrdinalIgnoreCase);
        var createdDirs = new ConcurrentDictionary<string, byte>(StringComparer.OrdinalIgnoreCase);
        var createdRegKeys = new ConcurrentDictionary<string, byte>(StringComparer.OrdinalIgnoreCase);

        var sessionName = $"ZeroTrace_InstallMonitor_{Guid.NewGuid():N}";
        using var etwCts = CancellationTokenSource.CreateLinkedTokenSource(ct);

        Task? etwTask = null;
        if (TraceEventSession.IsElevated() == true)
        {
            etwTask = Task.Run(() => RunEtwSession(
                sessionName,
                trackedPids,
                createdFiles,
                createdDirs,
                createdRegKeys,
                progress,
                etwCts.Token), CancellationToken.None);
        }

        var psi = new ProcessStartInfo(installerPath, arguments ?? string.Empty)
        {
            UseShellExecute = true
        };
        using var rootProc = Process.Start(psi)
            ?? throw new InvalidOperationException($"Failed to launch installer: {installerPath}");

        trackedPids.TryAdd(rootProc.Id, 0);
        progress?.Report(new InstallMonitorProgress(
            "Monitoring installer process tree...",
            trackedPids.Count,
            createdFiles.Count,
            createdRegKeys.Count,
            installerPath));

        await rootProc.WaitForExitAsync(ct);

        // Allow short grace window for child processes (e.g., spawned msiexec or post-install setup)
        var graceDeadline = DateTime.UtcNow.AddSeconds(10);
        while (DateTime.UtcNow < graceDeadline && !ct.IsCancellationRequested)
        {
            var anyAlive = false;
            foreach (var pid in trackedPids.Keys)
            {
                if (pid == rootProc.Id) continue;
                try
                {
                    using var p = Process.GetProcessById(pid);
                    if (!p.HasExited) { anyAlive = true; break; }
                }
                catch { }
            }
            if (!anyAlive) break;
            await Task.Delay(500, ct);
        }

        etwCts.Cancel();
        if (etwTask is not null)
        {
            try { await etwTask.WaitAsync(TimeSpan.FromSeconds(5), CancellationToken.None); } catch { }
        }

        var after = CaptureSnapshot();

        // Infer installed app name from newly added Uninstall key if not provided
        var resolvedName = appNameHint;
        string? resolvedPublisher = null;
        foreach (var newKey in after.UninstallRegistryKeys.Except(before.UninstallRegistryKeys, StringComparer.OrdinalIgnoreCase))
        {
            var parts = newKey.Split('|', 3);
            if (parts.Length != 3) continue;
            var hive = parts[0] switch
            {
                "HKCU" => RegistryHiveKind.CurrentUser,
                _ => RegistryHiveKind.LocalMachine
            };
            var view = Enum.TryParse<RegistryViewKind>(parts[1], out var v) ? v : RegistryViewKind.Default;
            var snap = _registry.ReadKey(hive, parts[2], view);
            if (snap is null) continue;
            if (snap.Values.TryGetValue("DisplayName", out var dn) && !string.IsNullOrWhiteSpace(dn?.ToString()))
            {
                resolvedName ??= dn.ToString();
            }
            if (snap.Values.TryGetValue("Publisher", out var pub) && !string.IsNullOrWhiteSpace(pub?.ToString()))
            {
                resolvedPublisher ??= pub.ToString();
            }
        }

        resolvedName ??= Path.GetFileNameWithoutExtension(installerPath);

        var manifest = DiffSnapshots(
            before,
            after,
            resolvedName,
            resolvedPublisher,
            installerPath,
            createdFiles.Keys,
            createdDirs.Keys,
            createdRegKeys.Keys,
            _fs);

        _manifestStore.SaveManifest(manifest);

        progress?.Report(new InstallMonitorProgress(
            "Install manifest saved.",
            trackedPids.Count,
            manifest.CreatedFiles.Count,
            manifest.CreatedRegistryKeys.Count,
            null));

        return manifest;
    }

    private static void RunEtwSession(
        string sessionName,
        ConcurrentDictionary<int, byte> trackedPids,
        ConcurrentDictionary<string, byte> createdFiles,
        ConcurrentDictionary<string, byte> createdDirs,
        ConcurrentDictionary<string, byte> createdRegKeys,
        IProgress<InstallMonitorProgress>? progress,
        CancellationToken ct)
    {
        try
        {
            using var session = new TraceEventSession(sessionName);
            session.EnableKernelProvider(
                KernelTraceEventParser.Keywords.Process |
                KernelTraceEventParser.Keywords.FileIOInit |
                KernelTraceEventParser.Keywords.Registry);

            using var reg = ct.Register(() =>
            {
                try { session.Stop(noThrow: true); } catch { }
            });

            session.Source.Kernel.ProcessStart += data =>
            {
                if (trackedPids.ContainsKey(data.ParentID) || trackedPids.ContainsKey(data.ProcessID))
                {
                    trackedPids.TryAdd(data.ProcessID, 0);
                }
            };

            session.Source.Kernel.FileIOCreate += data =>
            {
                if (!trackedPids.ContainsKey(data.ProcessID)) return;
                if (string.IsNullOrWhiteSpace(data.FileName)) return;
                // FileOptions 0x1 = FILE_DIRECTORY_FILE
                if (((int)data.CreateOptions & 0x1) != 0)
                    createdDirs.TryAdd(data.FileName, 0);
                else
                    createdFiles.TryAdd(data.FileName, 0);

                progress?.Report(new InstallMonitorProgress(
                    "Tracking install activity...",
                    trackedPids.Count,
                    createdFiles.Count,
                    createdRegKeys.Count,
                    data.FileName));
            };

            session.Source.Kernel.RegistryCreate += data =>
            {
                if (!trackedPids.ContainsKey(data.ProcessID)) return;
                if (string.IsNullOrWhiteSpace(data.KeyName)) return;
                var normalized = ConvertKernelRegPath(data.KeyName);
                if (normalized is not null)
                    createdRegKeys.TryAdd(normalized, 0);
            };

            session.Source.Process();
        }
        catch
        {
            // Fall back cleanly to pre/post snapshot diff if ETW cannot attach
        }
    }

    public static string? ConvertKernelRegPath(string kernelPath)
    {
        if (kernelPath.StartsWith(@"\REGISTRY\MACHINE\", StringComparison.OrdinalIgnoreCase))
            return @"HKLM\" + kernelPath[@"\REGISTRY\MACHINE\".Length..];
        if (kernelPath.StartsWith(@"\REGISTRY\USER\", StringComparison.OrdinalIgnoreCase))
        {
            var rest = kernelPath[@"\REGISTRY\USER\".Length..];
            var slash = rest.IndexOf('\\');
            if (slash > 0)
            {
                var sid = rest[..slash];
                if (!sid.EndsWith("_Classes", StringComparison.OrdinalIgnoreCase) && sid.StartsWith("S-1-5-21", StringComparison.OrdinalIgnoreCase))
                    return @"HKCU\" + rest[(slash + 1)..];
            }
            return @"HKU\" + rest;
        }
        return null;
    }
}
