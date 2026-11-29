using System.Diagnostics;
using System.Management;
using System.Runtime.InteropServices;
using System.Security.Cryptography.X509Certificates;
using System.ServiceProcess;
using ZeroTrace.Core.Abstractions;

namespace ZeroTrace.Core.Platform;

public sealed class WindowsProcessRunner : IProcessRunner
{
    public async Task<ProcessExecutionResult> RunAsync(
        string fileName,
        string arguments,
        TimeSpan timeout,
        CancellationToken ct = default)
    {
        var psi = new ProcessStartInfo
        {
            FileName = fileName,
            Arguments = arguments,
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true
        };

        using var process = Process.Start(psi)
            ?? throw new InvalidOperationException($"Failed to start process: {fileName}");

        var stdoutTask = process.StandardOutput.ReadToEndAsync(ct);
        var stderrTask = process.StandardError.ReadToEndAsync(ct);

        using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeoutCts.CancelAfter(timeout);

        try
        {
            await process.WaitForExitAsync(timeoutCts.Token);
            var stdout = await stdoutTask;
            var stderr = await stderrTask;
            return new ProcessExecutionResult(process.ExitCode, stdout, stderr, TimedOut: false);
        }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        {
            try { process.Kill(entireProcessTree: true); } catch { }
            return new ProcessExecutionResult(-1, string.Empty, "Process timed out.", TimedOut: true);
        }
    }
}

public sealed class WindowsServiceInspector : IServiceInspector
{
    public IReadOnlyList<ServiceEntry> EnumerateServices()
    {
        var result = new List<ServiceEntry>();
        try
        {
            using var searcher = new ManagementObjectSearcher(
                "SELECT Name, DisplayName, PathName, State FROM Win32_Service");
            foreach (ManagementObject obj in searcher.Get())
            {
                var name = obj["Name"]?.ToString() ?? string.Empty;
                var display = obj["DisplayName"]?.ToString() ?? name;
                var path = obj["PathName"]?.ToString() ?? string.Empty;
                var state = obj["State"]?.ToString() ?? "Unknown";
                if (!string.IsNullOrWhiteSpace(name))
                {
                    result.Add(new ServiceEntry(name, display, path, state));
                }
            }
        }
        catch
        {
            // Fallback gracefully if WMI is restricted
        }
        return result;
    }

    public void StopAndDeleteService(string serviceName)
    {
        using (var sc = new ServiceController(serviceName))
        {
            if (sc.Status is not ServiceControllerStatus.Stopped and not ServiceControllerStatus.StopPending)
            {
                sc.Stop();
                sc.WaitForStatus(ServiceControllerStatus.Stopped, TimeSpan.FromSeconds(15));
            }
        }

        var psi = new ProcessStartInfo("sc.exe", $"delete \"{serviceName}\"")
        {
            UseShellExecute = false,
            CreateNoWindow = true
        };
        using var proc = Process.Start(psi);
        proc?.WaitForExit(10_000);
    }
}

public sealed class WindowsScheduledTaskInspector : IScheduledTaskInspector
{
    public IReadOnlyList<ScheduledTaskEntry> EnumerateTasks()
    {
        var results = new List<ScheduledTaskEntry>();
        try
        {
            var schedulerType = Type.GetTypeFromProgID("Schedule.Service");
            if (schedulerType is null) return results;
            dynamic? service = Activator.CreateInstance(schedulerType);
            if (service is null) return results;

            try
            {
                service.Connect();
                dynamic rootFolder = service.GetFolder("\\");
                CollectTasksRecursive(rootFolder, results);
            }
            finally
            {
                Marshal.FinalReleaseComObject(service);
            }
        }
        catch
        {
            // Ignore restricted folders
        }
        return results;
    }

    private static void CollectTasksRecursive(dynamic folder, List<ScheduledTaskEntry> results)
    {
        try
        {
            foreach (dynamic task in folder.GetTasks(0))
            {
                try
                {
                    string path = task.Path;
                    string name = task.Name;
                    var execs = new List<string>();
                    foreach (dynamic action in task.Definition.Actions)
                    {
                        if ((int)action.Type == 0) // TASK_ACTION_EXEC
                        {
                            string? exe = action.Path;
                            if (!string.IsNullOrWhiteSpace(exe)) execs.Add(exe);
                        }
                    }
                    results.Add(new ScheduledTaskEntry(path, name, execs));
                }
                catch { }
            }

            foreach (dynamic subFolder in folder.GetFolders(0))
            {
                CollectTasksRecursive(subFolder, results);
            }
        }
        catch { }
    }

    public void DeleteTask(string taskPath)
    {
        var psi = new ProcessStartInfo("schtasks.exe", $"/Delete /TN \"{taskPath}\" /F")
        {
            UseShellExecute = false,
            CreateNoWindow = true
        };
        using var proc = Process.Start(psi);
        proc?.WaitForExit(10_000);
    }
}

public sealed class WindowsSignatureVerifier : ISignatureVerifier
{
    public bool IsMicrosoftOsSigned(string filePath)
    {
        if (string.IsNullOrWhiteSpace(filePath) || !File.Exists(filePath)) return false;
        try
        {
            using var cert = new X509Certificate2(X509Certificate.CreateFromSignedFile(filePath));
            var subject = cert.Subject ?? string.Empty;
            return subject.Contains("O=Microsoft Corporation", StringComparison.OrdinalIgnoreCase)
                && (subject.Contains("Microsoft Windows", StringComparison.OrdinalIgnoreCase)
                    || subject.Contains("Windows Publisher", StringComparison.OrdinalIgnoreCase));
        }
        catch
        {
            return false;
        }
    }
}

public sealed class WindowsRestorePointProvider : IRestorePointProvider
{
    private const uint BEGIN_SYSTEM_CHANGE = 100;
    private const uint APPLICATION_UNINSTALL = 1;

    public bool TryCreateRestorePoint(string description, out string? error)
    {
        error = null;
        try
        {
            var scope = new ManagementScope(@"\\localhost\root\default");
            scope.Connect();
            using var srClass = new ManagementClass(scope, new ManagementPath("SystemRestore"), null);
            using var inParams = srClass.GetMethodParameters("CreateRestorePoint");
            inParams["Description"] = description;
            inParams["RestorePointType"] = APPLICATION_UNINSTALL;
            inParams["EventType"] = BEGIN_SYSTEM_CHANGE;

            using var outParams = srClass.InvokeMethod("CreateRestorePoint", inParams, null);
            var returnVal = Convert.ToUInt32(outParams?["ReturnValue"] ?? 1u);
            if (returnVal != 0)
            {
                error = $"SystemRestore.CreateRestorePoint returned Win32 code {returnVal}.";
                return false;
            }
            return true;
        }
        catch (Exception ex)
        {
            error = ex.Message;
            return false;
        }
    }
}
