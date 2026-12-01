using System.IO.Pipes;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using ZeroTrace.Core.Installers;
using ZeroTrace.Core.Ipc;
using ZeroTrace.Core.Models;
using ZeroTrace.Core.Monitor;
using ZeroTrace.Core.Platform;
using ZeroTrace.Core.Queue;
using ZeroTrace.Core.Rollback;
using ZeroTrace.Core.Safety;
using ZeroTrace.Core.Scanner;
using ZeroTrace.Core.Security;
using ZeroTrace.Core.Storage;
using ZeroTrace.Core.Unlocker;

namespace ZeroTrace.Helper;

internal static class Program
{
    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNameCaseInsensitive = true };

    internal static void Log(string msg)
    {
        try
        {
            var logPath = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "ZeroTrace",
                "helper.log");
            Directory.CreateDirectory(Path.GetDirectoryName(logPath)!);
            File.AppendAllText(logPath, $"[{DateTimeOffset.Now:HH:mm:ss.fff}] {msg}{Environment.NewLine}");
        }
        catch { }
    }

    public static async Task<int> Main(string[] args)
    {
        Log($"Helper started with args: {string.Join(" ", args)}");
        try
        {
            IntegrityGuard.EnforceApplicationIntegrity(typeof(Program).Assembly);

            var pipeName = GetArg(args, "--pipe");
            var expectedToken = GetArg(args, "--token");
            var callerSid = GetArg(args, "--caller-sid");

            if (string.IsNullOrWhiteSpace(pipeName) || string.IsNullOrWhiteSpace(expectedToken))
            {
                Log("ZeroTrace.Helper must be launched with --pipe and --token.");
                return 2;
            }

            var pipeSecurity = IpcPipeSecurityFactory.CreateRestrictedPipeSecurity(callerSid);
            using var server = NamedPipeServerStreamAcl.Create(
                pipeName,
                PipeDirection.InOut,
                1,
                PipeTransmissionMode.Byte,
                PipeOptions.Asynchronous,
                65536,
                65536,
                pipeSecurity);

            Log($"Pipe server created: {pipeName}. Waiting for connection...");
            using var timeoutCts = new CancellationTokenSource(TimeSpan.FromMinutes(15));
            await server.WaitForConnectionAsync(timeoutCts.Token);
            Log("Pipe client connected successfully.");

        using var reader = new StreamReader(server, Encoding.UTF8, leaveOpen: true);
        using var writer = new StreamWriter(server, new UTF8Encoding(false), leaveOpen: true) { AutoFlush = true };

        var line = await reader.ReadLineAsync(timeoutCts.Token);
        if (string.IsNullOrWhiteSpace(line))
        {
            await writer.WriteLineAsync(JsonSerializer.Serialize(new IpcResponse { Ok = false, Error = "Empty IPC request." }));
            return 1;
        }

        IpcResponse response;
        try
        {
            var req = JsonSerializer.Deserialize<IpcRequest>(line, JsonOpts)
                ?? throw new InvalidOperationException("Malformed IPC request.");

            if (!CryptographicOperations.FixedTimeEquals(
                    Encoding.UTF8.GetBytes(req.Token),
                    Encoding.UTF8.GetBytes(expectedToken)))
            {
                throw new UnauthorizedAccessException("Invalid IPC session token.");
            }

            response = await DispatchAsync(req, timeoutCts.Token);
        }
        catch (Exception ex)
        {
            response = new IpcResponse { Ok = false, Error = ex.Message };
        }

        await writer.WriteLineAsync(JsonSerializer.Serialize(response, JsonOpts));
        return response.Ok ? 0 : 1;
        }
        catch (Exception fatalEx)
        {
            Log($"Helper fatal error: {fatalEx}");
            return 1;
        }
    }

    private static async Task<IpcResponse> DispatchAsync(IpcRequest req, CancellationToken ct)
    {
        var fs = new WindowsFileSystem();
        var reg = new WindowsRegistryStore();
        var svc = new WindowsServiceInspector();
        var tasks = new WindowsScheduledTaskInspector();
        var sig = new WindowsSignatureVerifier();
        var rp = new WindowsRestorePointProvider();
        var procRunner = new WindowsProcessRunner();
        var safety = new SafetyGuard(sig, fs);
        var unlocker = new WindowsLockedFileUnlocker(fs, safety);
        var rollback = new RollbackEngine(fs, reg, svc, tasks, rp, safety);
        var scanner = new LeftoverScanner(fs, reg, svc, tasks, safety);
        var nativeRunner = new NativeUninstallRunner(procRunner);
        var manifestStore = new ManifestStore();
        var queue = new BatchUninstallQueue(nativeRunner, scanner, rollback, unlocker, rp, manifestStore);

        switch (req.Method)
        {
            case "RunUninstallBatch":
            {
                var p = Deserialize<RunUninstallBatchPayload>(req.PayloadJson);
                var result = await queue.ExecuteBatchAsync(p.Targets, p.AllInstalledApps, p.Options, ct: ct);
                return Ok(result);
            }
            case "CleanLeftovers":
            {
                var p = Deserialize<CleanLeftoversPayload>(req.PayloadJson);
                var tx = rollback.ExecuteCleanup(
                    p.App,
                    p.Items,
                    p.CreateRestorePoint,
                    onFileLockedFallback: (lockedPath, _) =>
                    {
                        unlocker.UnlockAndDelete(lockedPath, p.TerminateLockingProcesses, scheduleRebootFallback: true);
                    });
                return Ok(tx);
            }
            case "UnlockAndDelete":
            {
                var p = Deserialize<UnlockDeletePayload>(req.PayloadJson);
                var res = unlocker.UnlockAndDelete(p.Path, p.TerminateLockingProcesses, p.ScheduleRebootFallback);
                return Ok(res);
            }
            case "RollbackTransaction":
            {
                var txId = Deserialize<string>(req.PayloadJson);
                var restored = rollback.RestoreTransaction(txId);
                return Ok(restored);
            }
            case "MonitorInstall":
            {
                var p = Deserialize<MonitorInstallPayload>(req.PayloadJson);
                var monitor = new LiveInstallMonitor(reg, fs, svc, tasks, manifestStore);
                var manifest = await monitor.MonitorInstallerAsync(p.InstallerPath, p.Arguments, p.AppNameHint, ct: ct);
                return Ok(manifest);
            }
            case "CreateRestorePoint":
            {
                var desc = Deserialize<string>(req.PayloadJson);
                if (!rp.TryCreateRestorePoint(desc, out var err))
                    return new IpcResponse { Ok = false, Error = err ?? "Failed to create restore point." };
                return Ok(true);
            }
            default:
                return new IpcResponse { Ok = false, Error = $"Unknown IPC method '{req.Method}'." };
        }
    }

    private static T Deserialize<T>(string? json) =>
        JsonSerializer.Deserialize<T>(json ?? string.Empty, JsonOpts)
        ?? throw new InvalidOperationException($"Missing or invalid payload for {typeof(T).Name}.");

    private static IpcResponse Ok<T>(T value) =>
        new() { Ok = true, ResultJson = JsonSerializer.Serialize(value, JsonOpts) };

    private static string? GetArg(string[] args, string flag)
    {
        for (int i = 0; i < args.Length - 1; i++)
        {
            if (args[i].Equals(flag, StringComparison.OrdinalIgnoreCase))
                return args[i + 1];
        }
        return null;
    }
}
