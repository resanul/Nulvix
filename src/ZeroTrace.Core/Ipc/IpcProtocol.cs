using System.Diagnostics;
using System.IO.Pipes;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Text;
using System.Text.Json;
using ZeroTrace.Core.Models;
using ZeroTrace.Core.Queue;
using ZeroTrace.Core.Unlocker;

namespace ZeroTrace.Core.Ipc;

public sealed record IpcRequest
{
    public required string Token { get; init; }
    public required string Method { get; init; }
    public string? PayloadJson { get; init; }
}

public sealed record IpcResponse
{
    public required bool Ok { get; init; }
    public string? ResultJson { get; init; }
    public string? Error { get; init; }
}

public sealed record CleanLeftoversPayload(
    InstalledApp App,
    IReadOnlyList<LeftoverItem> Items,
    bool CreateRestorePoint,
    bool TerminateLockingProcesses);

public sealed record RunUninstallBatchPayload(
    IReadOnlyList<InstalledApp> Targets,
    IReadOnlyList<InstalledApp> AllInstalledApps,
    UninstallQueueOptions Options);

public sealed record MonitorInstallPayload(
    string InstallerPath,
    string? Arguments,
    string? AppNameHint);

public sealed record UnlockDeletePayload(
    string Path,
    bool TerminateLockingProcesses,
    bool ScheduleRebootFallback);

public static class IpcPipeSecurityFactory
{
    public static PipeSecurity CreateRestrictedPipeSecurity(string? callerSid = null)
    {
        var ps = new PipeSecurity();
        var admins = new SecurityIdentifier(WellKnownSidType.BuiltinAdministratorsSid, null);
        ps.AddAccessRule(new PipeAccessRule(admins, PipeAccessRights.FullControl, AccessControlType.Allow));

        var authUsers = new SecurityIdentifier(WellKnownSidType.AuthenticatedUserSid, null);
        ps.AddAccessRule(new PipeAccessRule(authUsers, PipeAccessRights.ReadWrite, AccessControlType.Allow));

        if (!string.IsNullOrWhiteSpace(callerSid))
        {
            try
            {
                var userSid = new SecurityIdentifier(callerSid);
                ps.AddAccessRule(new PipeAccessRule(userSid, PipeAccessRights.ReadWrite, AccessControlType.Allow));
            }
            catch { }
        }
        else if (WindowsIdentity.GetCurrent().User is { } currentUser)
        {
            ps.AddAccessRule(new PipeAccessRule(currentUser, PipeAccessRights.ReadWrite, AccessControlType.Allow));
        }

        return ps;
    }
}

public sealed class ElevatedHelperClient
{
    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNameCaseInsensitive = true };

    private readonly string _helperExePath;

    public ElevatedHelperClient(string helperExePath)
    {
        _helperExePath = helperExePath;
    }

    public async Task<TResult> InvokeElevatedAsync<TPayload, TResult>(
        string method,
        TPayload payload,
        CancellationToken ct = default)
    {
        if (!File.Exists(_helperExePath))
            throw new FileNotFoundException("Elevated helper executable not found.", _helperExePath);

        var pipeName = $"ZeroTrace.Elevated.{Guid.NewGuid():N}";
        var token = Convert.ToHexString(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32));
        var callerSid = WindowsIdentity.GetCurrent().User?.Value ?? string.Empty;

        var psi = new ProcessStartInfo
        {
            FileName = _helperExePath,
            Arguments = $"--pipe \"{pipeName}\" --token \"{token}\" --caller-sid \"{callerSid}\"",
            UseShellExecute = true,
            Verb = "runas",
            WindowStyle = ProcessWindowStyle.Hidden
        };

        using var proc = Process.Start(psi)
            ?? throw new InvalidOperationException("User cancelled or elevation failed.");

        using var client = new NamedPipeClientStream(".", pipeName, PipeDirection.InOut, PipeOptions.Asynchronous);
        try
        {
            await client.ConnectAsync(60_000, ct);
        }
        catch (TimeoutException)
        {
            throw new TimeoutException("The elevated helper did not respond within 60 seconds (UAC prompt was delayed or dismissed).");
        }

        var request = new IpcRequest
        {
            Token = token,
            Method = method,
            PayloadJson = JsonSerializer.Serialize(payload, JsonOpts)
        };

        using var writer = new StreamWriter(client, new UTF8Encoding(false), leaveOpen: true) { AutoFlush = true };
        using var reader = new StreamReader(client, Encoding.UTF8, leaveOpen: true);

        await writer.WriteLineAsync(JsonSerializer.Serialize(request, JsonOpts));
        var line = await reader.ReadLineAsync(ct)
            ?? throw new InvalidOperationException("Elevated helper closed pipe without a response.");

        var resp = JsonSerializer.Deserialize<IpcResponse>(line, JsonOpts)
            ?? throw new InvalidOperationException("Invalid IPC response.");

        if (!resp.Ok)
            throw new InvalidOperationException(resp.Error ?? "Elevated operation failed.");

        if (typeof(TResult) == typeof(bool))
            return (TResult)(object)true;

        return JsonSerializer.Deserialize<TResult>(resp.ResultJson ?? "null", JsonOpts)
            ?? throw new InvalidOperationException("Empty IPC result payload.");
    }
}
