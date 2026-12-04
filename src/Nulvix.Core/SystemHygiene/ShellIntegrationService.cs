using Microsoft.Win32;
using Nulvix.Core.Models;

namespace Nulvix.Core.SystemHygiene;

/// <summary>
/// Registers or removes per-user (HKCU\Software\Classes) File Explorer context menu verbs:
/// "Uninstall with Nulvix" and "Unlock & Delete with Nulvix" — zero UAC required.
/// </summary>
public sealed class ShellIntegrationService
{
    private const string UninstallVerb = "NulvixUninstall";
    private const string UnlockVerb = "NulvixUnlock";
    private static readonly string[] TargetClasses = ["exefile", "lnkfile", "Directory"];

    private readonly string _classesPrefix;

    public ShellIntegrationService(string classesPrefix = @"Software\Classes")
    {
        _classesPrefix = classesPrefix.TrimEnd('\\');
    }

    public ShellIntegrationStatus GetStatus(string? executablePath = null)
    {
        var exe = ResolveExePath(executablePath);
        try
        {
            var enabled = TargetClasses.All(cls =>
            {
                using var k = Registry.CurrentUser.OpenSubKey($@"{_classesPrefix}\{cls}\shell\{UninstallVerb}\command");
                return k?.GetValue(null) is string cmd && !string.IsNullOrWhiteSpace(cmd);
            });
            return new ShellIntegrationStatus(enabled, exe);
        }
        catch (Exception ex)
        {
            return new ShellIntegrationStatus(false, exe, ex.Message);
        }
    }

    public ShellIntegrationStatus SetEnabled(bool enabled, string? executablePath = null)
    {
        var exe = ResolveExePath(executablePath);
        try
        {
            if (enabled)
            {
                foreach (var cls in TargetClasses)
                {
                    WriteVerb(cls, UninstallVerb, "Uninstall with Nulvix", $"\"{exe}\" --shell-uninstall \"%1\"", exe);
                    WriteVerb(cls, UnlockVerb, "Unlock & Delete with Nulvix", $"\"{exe}\" --shell-unlock \"%1\"", exe);
                }
            }
            else
            {
                foreach (var cls in TargetClasses)
                {
                    Registry.CurrentUser.DeleteSubKeyTree($@"{_classesPrefix}\{cls}\shell\{UninstallVerb}", throwOnMissingSubKey: false);
                    Registry.CurrentUser.DeleteSubKeyTree($@"{_classesPrefix}\{cls}\shell\{UnlockVerb}", throwOnMissingSubKey: false);
                }
            }

            return GetStatus(exe);
        }
        catch (Exception ex)
        {
            return new ShellIntegrationStatus(false, exe, ex.Message);
        }
    }

    private void WriteVerb(string className, string verbKey, string label, string commandLine, string iconExe)
    {
        using var verb = Registry.CurrentUser.CreateSubKey($@"{_classesPrefix}\{className}\shell\{verbKey}", writable: true);
        verb.SetValue(null, label, RegistryValueKind.String);
        verb.SetValue("Icon", $"\"{iconExe}\",0", RegistryValueKind.String);

        using var cmd = Registry.CurrentUser.CreateSubKey($@"{_classesPrefix}\{className}\shell\{verbKey}\command", writable: true);
        cmd.SetValue(null, commandLine, RegistryValueKind.String);
    }

    private static string ResolveExePath(string? overridePath)
    {
        if (!string.IsNullOrWhiteSpace(overridePath)) return overridePath;
        var proc = Environment.ProcessPath;
        return !string.IsNullOrWhiteSpace(proc) ? proc : AppContext.BaseDirectory;
    }
}
