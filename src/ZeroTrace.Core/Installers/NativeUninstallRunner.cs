using Windows.Management.Deployment;
using ZeroTrace.Core.Abstractions;
using ZeroTrace.Core.Models;

namespace ZeroTrace.Core.Installers;

public sealed record UninstallRunResult(
    bool Succeeded,
    int ExitCode,
    bool UsedSilentMode,
    string Message);

public sealed class NativeUninstallRunner
{
    private readonly IProcessRunner _processRunner;

    public NativeUninstallRunner(IProcessRunner processRunner)
    {
        _processRunner = processRunner;
    }

    public async Task<UninstallRunResult> UninstallAsync(
        InstalledApp app,
        bool silent,
        TimeSpan? timeout = null,
        CancellationToken ct = default)
    {
        var effectiveTimeout = timeout ?? TimeSpan.FromMinutes(10);

        if (app.Source == AppSource.AppxUwp)
        {
            return await UninstallAppxAsync(app, ct);
        }

        var cmd = InstallerDetector.BuildCommand(app, silent);
        if (cmd is null)
        {
            return new UninstallRunResult(
                Succeeded: false,
                ExitCode: -1,
                UsedSilentMode: false,
                Message: $"No native uninstall command found for '{app.DisplayName}'. Use Force Uninstall.");
        }

        var result = await _processRunner.RunAsync(cmd.FileName, cmd.Arguments, effectiveTimeout, ct);

        if (result.TimedOut)
        {
            return new UninstallRunResult(
                Succeeded: false,
                ExitCode: -1,
                UsedSilentMode: cmd.IsSilent,
                Message: $"Uninstaller timed out after {effectiveTimeout.TotalMinutes:F0} minutes.");
        }

        // MSI exit codes: 0 = success, 3010 = success (reboot required), 1641 = success (reboot initiated)
        var ok = result.ExitCode is 0 or 3010 or 1641;
        var msg = result.ExitCode switch
        {
            0 => "Native uninstaller completed successfully.",
            3010 or 1641 => "Native uninstaller succeeded (system reboot required).",
            _ => $"Native uninstaller exited with code {result.ExitCode}. {result.StandardError}".Trim()
        };

        return new UninstallRunResult(ok, result.ExitCode, cmd.IsSilent, msg);
    }

    private static async Task<UninstallRunResult> UninstallAppxAsync(InstalledApp app, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(app.PackageFullName))
        {
            return new UninstallRunResult(false, -1, true, "Missing PackageFullName for UWP/MSIX app.");
        }

        try
        {
            var pm = new PackageManager();
            var op = pm.RemovePackageAsync(app.PackageFullName);
            var res = await op.AsTask(ct);
            if (res.ExtendedErrorCode is not null)
            {
                return new UninstallRunResult(false, res.ExtendedErrorCode.HResult, true, res.ErrorText);
            }
            return new UninstallRunResult(true, 0, true, "Windows Store (MSIX/UWP) package removed successfully.");
        }
        catch (Exception ex)
        {
            return new UninstallRunResult(false, ex.HResult, true, ex.Message);
        }
    }
}
