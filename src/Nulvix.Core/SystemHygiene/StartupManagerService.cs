using System.Diagnostics;
using System.Text;
using Microsoft.Win32;
using Nulvix.Core.Models;

namespace Nulvix.Core.SystemHygiene;

/// <summary>
/// Manages Windows Startup entries (HKCU/HKLM Run &amp; Startup folders),
/// Scheduled Tasks, and Explorer Right-Click Context Menu entries with safety protection.
/// </summary>
public sealed class StartupManagerService
{
    private static readonly HashSet<string> ProtectedStartupNames = new(StringComparer.OrdinalIgnoreCase)
    {
        "SecurityHealth", "WindowsDefender", "MicrosoftEdgeAutoLaunch", "ctfmon"
    };

    private static readonly HashSet<string> ProtectedContextMenuNames = new(StringComparer.OrdinalIgnoreCase)
    {
        "open", "runas", "edit", "print", "find", "explore", "properties", "copy", "cut",
        "paste", "delete", "rename", "new", "sharing", "workfolders", "cmd", "powershell",
        "windowsterminal", "pintohome", "pintostartscreen", "opencontaining", "copyaspath"
    };

    public IReadOnlyList<StartupEntry> GetStartupEntries()
    {
        var results = new List<StartupEntry>();

        ScanRunKey(Registry.CurrentUser, "HKCU", @"Software\Microsoft\Windows\CurrentVersion\Run",
            @"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run", results);
        ScanRunKey(Registry.CurrentUser, "HKCU", @"Software\Microsoft\Windows\CurrentVersion\RunOnce", null, results);
        ScanRunKey(Registry.LocalMachine, "HKLM", @"SOFTWARE\Microsoft\Windows\CurrentVersion\Run",
            @"SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run", results);
        ScanRunKey(Registry.LocalMachine, "HKLM", @"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Run",
            @"SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run32", results);

        ScanStartupFolder(Environment.GetFolderPath(Environment.SpecialFolder.Startup), "User Startup Folder", results);
        ScanStartupFolder(Environment.GetFolderPath(Environment.SpecialFolder.CommonStartup), "All Users Startup Folder", results);

        return results
            .OrderBy(r => r.IsProtected)
            .ThenByDescending(r => r.TargetMissing)
            .ThenBy(r => r.Name, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    private static void ScanRunKey(
        RegistryKey hive,
        string hivePrefix,
        string subKeyPath,
        string? approvedSubKeyPath,
        List<StartupEntry> output)
    {
        try
        {
            using var key = hive.OpenSubKey(subKeyPath, writable: false);
            if (key is null) return;

            RegistryKey? approvedKey = null;
            try
            {
                if (!string.IsNullOrEmpty(approvedSubKeyPath))
                    approvedKey = hive.OpenSubKey(approvedSubKeyPath, writable: false);

                foreach (var valueName in key.GetValueNames())
                {
                    var rawCmd = key.GetValue(valueName)?.ToString();
                    if (string.IsNullOrWhiteSpace(rawCmd)) continue;

                    var exePath = ExtractExecutablePath(rawCmd);
                    var isEnabled = ReadStartupApprovedEnabled(approvedKey, valueName);
                    var targetMissing = !string.IsNullOrEmpty(exePath) && !File.Exists(exePath);
                    var publisher = TryReadPublisher(exePath);
                    var isProtected = IsProtectedStartup(valueName, exePath);

                    output.Add(new StartupEntry
                    {
                        Id = $"{hivePrefix}:{subKeyPath}:{valueName}",
                        Name = valueName,
                        Command = rawCmd,
                        ExecutablePath = exePath,
                        Location = $@"{hivePrefix}\{subKeyPath}",
                        Scope = hivePrefix,
                        IsEnabled = isEnabled,
                        TargetMissing = targetMissing,
                        Publisher = publisher,
                        IsProtected = isProtected,
                        RegistryKeyPath = $@"{hivePrefix}\{subKeyPath}",
                        ValueName = valueName
                    });
                }
            }
            finally
            {
                approvedKey?.Dispose();
            }
        }
        catch
        {
            // Skip inaccessible keys gracefully
        }
    }

    private static void ScanStartupFolder(string folderPath, string locationLabel, List<StartupEntry> output)
    {
        if (string.IsNullOrWhiteSpace(folderPath) || !Directory.Exists(folderPath)) return;
        try
        {
            foreach (var file in Directory.EnumerateFiles(folderPath))
            {
                var fileName = Path.GetFileName(file);
                if (fileName.Equals("desktop.ini", StringComparison.OrdinalIgnoreCase)) continue;

                var disabled = fileName.EndsWith(".disabled", StringComparison.OrdinalIgnoreCase);
                var displayName = disabled
                    ? Path.GetFileNameWithoutExtension(fileName[..^".disabled".Length])
                    : Path.GetFileNameWithoutExtension(fileName);

                output.Add(new StartupEntry
                {
                    Id = $"StartupFolder:{file}",
                    Name = displayName,
                    Command = file,
                    ExecutablePath = file,
                    Location = locationLabel,
                    Scope = "StartupFolder",
                    IsEnabled = !disabled,
                    TargetMissing = false,
                    Publisher = TryReadPublisher(file),
                    IsProtected = false
                });
            }
        }
        catch
        {
            // Ignore unreadable startup directory
        }
    }

    public SystemHygieneActionResult SetStartupEnabled(StartupEntry entry, bool enabled)
    {
        if (entry.IsProtected && !enabled)
            return new SystemHygieneActionResult { Succeeded = false, Error = "Protected Windows startup entry cannot be disabled." };

        try
        {
            if (entry.Scope == "StartupFolder")
            {
                var currentPath = entry.Command;
                if (!File.Exists(currentPath))
                    return new SystemHygieneActionResult { Succeeded = false, Error = "Startup item file no longer exists." };

                var targetPath = enabled
                    ? (currentPath.EndsWith(".disabled", StringComparison.OrdinalIgnoreCase) ? currentPath[..^".disabled".Length] : currentPath)
                    : (currentPath.EndsWith(".disabled", StringComparison.OrdinalIgnoreCase) ? currentPath : currentPath + ".disabled");

                if (!string.Equals(currentPath, targetPath, StringComparison.OrdinalIgnoreCase))
                    File.Move(currentPath, targetPath, overwrite: true);

                return new SystemHygieneActionResult { Succeeded = true, Message = enabled ? "Startup item enabled." : "Startup item disabled." };
            }

            if (string.IsNullOrWhiteSpace(entry.ValueName))
                return new SystemHygieneActionResult { Succeeded = false, Error = "Missing registry value name." };

            var hive = entry.Scope == "HKLM" ? Registry.LocalMachine : Registry.CurrentUser;
            var isWow64 = entry.RegistryKeyPath?.Contains("WOW6432Node", StringComparison.OrdinalIgnoreCase) == true;
            var approvedPath = isWow64
                ? @"SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run32"
                : @"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run";

            using var approvedKey = hive.CreateSubKey(approvedPath, writable: true);
            if (approvedKey is null)
                return new SystemHygieneActionResult { Succeeded = false, RequiresElevation = true, Error = "Administrator privileges required to modify this startup item." };

            var data = new byte[12];
            data[0] = enabled ? (byte)0x02 : (byte)0x03;
            approvedKey.SetValue(entry.ValueName, data, RegistryValueKind.Binary);

            return new SystemHygieneActionResult { Succeeded = true, Message = enabled ? $"Enabled '{entry.Name}'." : $"Disabled '{entry.Name}'." };
        }
        catch (UnauthorizedAccessException)
        {
            return new SystemHygieneActionResult
            {
                Succeeded = false,
                RequiresElevation = true,
                Error = "Access denied. Run Nulvix as Administrator to modify machine-wide (HKLM) startup entries."
            };
        }
        catch (Exception ex)
        {
            return new SystemHygieneActionResult { Succeeded = false, Error = ex.Message };
        }
    }

    public SystemHygieneActionResult DeleteStartupEntry(StartupEntry entry)
    {
        if (entry.IsProtected)
            return new SystemHygieneActionResult { Succeeded = false, Error = "Protected Windows startup entry cannot be deleted." };

        try
        {
            if (entry.Scope == "StartupFolder")
            {
                if (File.Exists(entry.Command))
                    File.Delete(entry.Command);
                return new SystemHygieneActionResult { Succeeded = true, Message = $"Deleted startup shortcut '{entry.Name}'." };
            }

            if (string.IsNullOrWhiteSpace(entry.RegistryKeyPath) || string.IsNullOrWhiteSpace(entry.ValueName))
                return new SystemHygieneActionResult { Succeeded = false, Error = "Invalid registry startup entry." };

            var (hive, subPath) = SplitRegistryPath(entry.RegistryKeyPath);
            using var key = hive.OpenSubKey(subPath, writable: true);
            if (key is null)
                return new SystemHygieneActionResult { Succeeded = false, Error = "Registry key not found or inaccessible." };

            key.DeleteValue(entry.ValueName, throwOnMissingValue: false);
            return new SystemHygieneActionResult { Succeeded = true, Message = $"Removed startup entry '{entry.Name}'." };
        }
        catch (UnauthorizedAccessException)
        {
            return new SystemHygieneActionResult
            {
                Succeeded = false,
                RequiresElevation = true,
                Error = "Access denied. Administrator privileges required to delete machine-wide (HKLM) startup entries."
            };
        }
        catch (Exception ex)
        {
            return new SystemHygieneActionResult { Succeeded = false, Error = ex.Message };
        }
    }

    public async Task<IReadOnlyList<ManagedScheduledTask>> GetScheduledTasksAsync(
        bool includeMicrosoftSystem = false,
        CancellationToken ct = default)
    {
        try
        {
            var psi = new ProcessStartInfo
            {
                FileName = "schtasks.exe",
                Arguments = "/query /fo CSV /v",
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true,
                StandardOutputEncoding = Encoding.UTF8
            };

            using var proc = Process.Start(psi);
            if (proc is null) return [];

            var output = await proc.StandardOutput.ReadToEndAsync(ct);
            await proc.WaitForExitAsync(ct);

            return ParseSchtasksCsv(output, includeMicrosoftSystem);
        }
        catch
        {
            return [];
        }
    }

    public static IReadOnlyList<ManagedScheduledTask> ParseSchtasksCsv(string csv, bool includeMicrosoftSystem)
    {
        if (string.IsNullOrWhiteSpace(csv)) return [];

        var lines = csv.Split(["\r\n", "\n"], StringSplitOptions.RemoveEmptyEntries);
        if (lines.Length < 2) return [];

        var headers = ParseCsvRow(lines[0]);
        int FindCol(params string[] names)
        {
            for (var i = 0; i < headers.Count; i++)
            {
                var h = headers[i].Trim();
                if (names.Any(n => h.Equals(n, StringComparison.OrdinalIgnoreCase)))
                    return i;
            }
            return -1;
        }

        var idxTaskName = FindCol("TaskName");
        var idxStatus = FindCol("Status");
        var idxNextRun = FindCol("Next Run Time");
        var idxAuthor = FindCol("Author");
        var idxTaskToRun = FindCol("Task To Run");
        var idxState = FindCol("Scheduled Task State");

        if (idxTaskName < 0) return [];

        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var list = new List<ManagedScheduledTask>();

        for (var i = 1; i < lines.Length; i++)
        {
            var row = ParseCsvRow(lines[i]);
            if (row.Count <= idxTaskName) continue;

            var taskPath = row[idxTaskName].Trim();
            if (string.IsNullOrWhiteSpace(taskPath) || taskPath.Equals("TaskName", StringComparison.OrdinalIgnoreCase))
                continue;
            if (!seen.Add(taskPath)) continue;

            var isMicrosoft = taskPath.StartsWith(@"\Microsoft\Windows\", StringComparison.OrdinalIgnoreCase)
                || taskPath.StartsWith(@"\Microsoft\Office\", StringComparison.OrdinalIgnoreCase)
                || taskPath.StartsWith(@"\Microsoft\XblGameSave\", StringComparison.OrdinalIgnoreCase);

            if (isMicrosoft && !includeMicrosoftSystem) continue;

            var status = idxStatus >= 0 && idxStatus < row.Count ? row[idxStatus].Trim() : "Unknown";
            var schedState = idxState >= 0 && idxState < row.Count ? row[idxState].Trim() : status;
            var isEnabled = !status.Equals("Disabled", StringComparison.OrdinalIgnoreCase)
                && !schedState.Equals("Disabled", StringComparison.OrdinalIgnoreCase);
            var author = idxAuthor >= 0 && idxAuthor < row.Count ? row[idxAuthor].Trim() : null;
            var cmd = idxTaskToRun >= 0 && idxTaskToRun < row.Count ? row[idxTaskToRun].Trim() : string.Empty;
            var nextRun = idxNextRun >= 0 && idxNextRun < row.Count ? row[idxNextRun].Trim() : null;

            var shortName = taskPath.TrimEnd('\\');
            var slash = shortName.LastIndexOf('\\');
            if (slash >= 0 && slash < shortName.Length - 1)
                shortName = shortName[(slash + 1)..];

            list.Add(new ManagedScheduledTask
            {
                Id = $"Task:{taskPath}",
                TaskPath = taskPath,
                Name = shortName,
                Author = string.IsNullOrWhiteSpace(author) ? null : author,
                State = status,
                Command = cmd,
                NextRunTime = string.IsNullOrWhiteSpace(nextRun) ? null : nextRun,
                IsEnabled = isEnabled,
                IsSystemTask = isMicrosoft,
                IsProtected = taskPath.StartsWith(@"\Microsoft\Windows\", StringComparison.OrdinalIgnoreCase)
            });
        }

        return list.OrderBy(t => t.IsProtected).ThenBy(t => t.Name, StringComparer.OrdinalIgnoreCase).ToList();
    }

    public async Task<SystemHygieneActionResult> SetScheduledTaskEnabledAsync(string taskPath, bool enabled, CancellationToken ct = default)
    {
        if (taskPath.StartsWith(@"\Microsoft\Windows\", StringComparison.OrdinalIgnoreCase))
            return new SystemHygieneActionResult { Succeeded = false, Error = "Protected Windows system tasks cannot be modified." };

        return await RunSchtasksCommandAsync($"/change /tn \"{taskPath}\" {(enabled ? "/enable" : "/disable")}", ct);
    }

    public async Task<SystemHygieneActionResult> DeleteScheduledTaskAsync(string taskPath, CancellationToken ct = default)
    {
        if (taskPath.StartsWith(@"\Microsoft\Windows\", StringComparison.OrdinalIgnoreCase))
            return new SystemHygieneActionResult { Succeeded = false, Error = "Protected Windows system tasks cannot be deleted." };

        return await RunSchtasksCommandAsync($"/delete /tn \"{taskPath}\" /f", ct);
    }

    private static async Task<SystemHygieneActionResult> RunSchtasksCommandAsync(string args, CancellationToken ct)
    {
        try
        {
            var psi = new ProcessStartInfo
            {
                FileName = "schtasks.exe",
                Arguments = args,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true
            };
            using var proc = Process.Start(psi);
            if (proc is null)
                return new SystemHygieneActionResult { Succeeded = false, Error = "Failed to launch schtasks.exe." };

            var stdout = await proc.StandardOutput.ReadToEndAsync(ct);
            var stderr = await proc.StandardError.ReadToEndAsync(ct);
            await proc.WaitForExitAsync(ct);

            if (proc.ExitCode == 0)
                return new SystemHygieneActionResult { Succeeded = true, Message = stdout.Trim() };

            var err = string.IsNullOrWhiteSpace(stderr) ? stdout.Trim() : stderr.Trim();
            var needsAdmin = err.Contains("Access is denied", StringComparison.OrdinalIgnoreCase);
            return new SystemHygieneActionResult
            {
                Succeeded = false,
                RequiresElevation = needsAdmin,
                Error = string.IsNullOrWhiteSpace(err) ? $"schtasks exited with code {proc.ExitCode}." : err
            };
        }
        catch (Exception ex)
        {
            return new SystemHygieneActionResult { Succeeded = false, Error = ex.Message };
        }
    }

    public IReadOnlyList<ContextMenuEntry> GetContextMenuEntries()
    {
        var results = new List<ContextMenuEntry>();

        var roots = new (RegistryKey Hive, string Prefix, string SubKey, string Scope, string HandlerType)[]
        {
            (Registry.CurrentUser, "HKCU", @"Software\Classes\*\shell", "All Files", "Shell"),
            (Registry.LocalMachine, "HKLM", @"SOFTWARE\Classes\*\shell", "All Files", "Shell"),
            (Registry.CurrentUser, "HKCU", @"Software\Classes\Directory\shell", "Folders", "Shell"),
            (Registry.LocalMachine, "HKLM", @"SOFTWARE\Classes\Directory\shell", "Folders", "Shell"),
            (Registry.CurrentUser, "HKCU", @"Software\Classes\Directory\Background\shell", "Directory Background", "Shell"),
            (Registry.LocalMachine, "HKLM", @"SOFTWARE\Classes\Directory\Background\shell", "Directory Background", "Shell"),
            (Registry.LocalMachine, "HKLM", @"SOFTWARE\Classes\*\shellex\ContextMenuHandlers", "All Files", "ShellEx"),
            (Registry.LocalMachine, "HKLM", @"SOFTWARE\Classes\Directory\Background\shellex\ContextMenuHandlers", "Directory Background", "ShellEx")
        };

        foreach (var (hive, prefix, subKey, scope, handlerType) in roots)
        {
            try
            {
                using var parent = hive.OpenSubKey(subKey, writable: false);
                if (parent is null) continue;

                foreach (var name in parent.GetSubKeyNames())
                {
                    if (string.IsNullOrWhiteSpace(name)) continue;
                    using var itemKey = parent.OpenSubKey(name, writable: false);
                    if (itemKey is null) continue;

                    string? command = null;
                    if (handlerType == "Shell")
                    {
                        using var cmdKey = itemKey.OpenSubKey("command", writable: false);
                        command = cmdKey?.GetValue(null)?.ToString();
                    }
                    else
                    {
                        command = itemKey.GetValue(null)?.ToString();
                    }

                    var isDisabled = itemKey.GetValue("LegacyDisable") is not null;
                    var displayLabel = itemKey.GetValue("MUIVerb")?.ToString()
                        ?? itemKey.GetValue(null)?.ToString()
                        ?? name;
                    if (displayLabel.StartsWith('@') || displayLabel.StartsWith('{'))
                        displayLabel = name;

                    var exePath = handlerType == "Shell" ? ExtractExecutablePath(command) : null;
                    var targetMissing = !string.IsNullOrEmpty(exePath) && !File.Exists(exePath);
                    var isProtected = ProtectedContextMenuNames.Contains(name)
                        || (exePath?.StartsWith(@"C:\Windows\", StringComparison.OrdinalIgnoreCase) == true);

                    results.Add(new ContextMenuEntry
                    {
                        Id = $"{prefix}:{subKey}:{name}",
                        Name = displayLabel.Trim(),
                        TargetScope = scope,
                        RegistryPath = $@"{prefix}\{subKey}\{name}",
                        Command = command,
                        HandlerType = handlerType,
                        IsEnabled = !isDisabled,
                        IsProtected = isProtected,
                        TargetMissing = targetMissing
                    });
                }
            }
            catch
            {
                // Skip unreadable registry roots
            }
        }

        return results
            .OrderBy(c => c.IsProtected)
            .ThenByDescending(c => c.TargetMissing)
            .ThenBy(c => c.Name, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    public SystemHygieneActionResult SetContextMenuEnabled(ContextMenuEntry entry, bool enabled)
    {
        if (entry.IsProtected && !enabled)
            return new SystemHygieneActionResult { Succeeded = false, Error = "Protected Windows context menu handler cannot be disabled." };

        try
        {
            var (hive, subPath) = SplitRegistryPath(entry.RegistryPath);
            using var key = hive.OpenSubKey(subPath, writable: true);
            if (key is null)
                return new SystemHygieneActionResult { Succeeded = false, Error = "Context menu registry key not found." };

            if (enabled)
                key.DeleteValue("LegacyDisable", throwOnMissingValue: false);
            else
                key.SetValue("LegacyDisable", string.Empty, RegistryValueKind.String);

            return new SystemHygieneActionResult
            {
                Succeeded = true,
                Message = enabled ? $"Enabled '{entry.Name}' in Explorer context menu." : $"Disabled '{entry.Name}' in Explorer context menu."
            };
        }
        catch (UnauthorizedAccessException)
        {
            return new SystemHygieneActionResult
            {
                Succeeded = false,
                RequiresElevation = true,
                Error = "Administrator privileges required to modify HKLM Explorer context menu entries."
            };
        }
        catch (Exception ex)
        {
            return new SystemHygieneActionResult { Succeeded = false, Error = ex.Message };
        }
    }

    public SystemHygieneActionResult DeleteContextMenuEntry(ContextMenuEntry entry)
    {
        if (entry.IsProtected)
            return new SystemHygieneActionResult { Succeeded = false, Error = "Protected Windows context menu handler cannot be deleted." };

        try
        {
            var (hive, subPath) = SplitRegistryPath(entry.RegistryPath);
            var lastSlash = subPath.LastIndexOf('\\');
            if (lastSlash <= 0)
                return new SystemHygieneActionResult { Succeeded = false, Error = "Refusing to delete top-level registry path." };

            var parentPath = subPath[..lastSlash];
            var childName = subPath[(lastSlash + 1)..];
            using var parent = hive.OpenSubKey(parentPath, writable: true);
            if (parent is null)
                return new SystemHygieneActionResult { Succeeded = false, Error = "Parent registry key not found." };

            parent.DeleteSubKeyTree(childName, throwOnMissingSubKey: false);
            return new SystemHygieneActionResult { Succeeded = true, Message = $"Deleted context menu entry '{entry.Name}'." };
        }
        catch (UnauthorizedAccessException)
        {
            return new SystemHygieneActionResult
            {
                Succeeded = false,
                RequiresElevation = true,
                Error = "Administrator privileges required to delete HKLM Explorer context menu entries."
            };
        }
        catch (Exception ex)
        {
            return new SystemHygieneActionResult { Succeeded = false, Error = ex.Message };
        }
    }

    public static string? ExtractExecutablePath(string? command)
    {
        if (string.IsNullOrWhiteSpace(command)) return null;
        var expanded = Environment.ExpandEnvironmentVariables(command.Trim());
        if (expanded.StartsWith('"'))
        {
            var endQuote = expanded.IndexOf('"', 1);
            if (endQuote > 1) return expanded[1..endQuote];
        }

        var exeIdx = expanded.IndexOf(".exe", StringComparison.OrdinalIgnoreCase);
        if (exeIdx > 0) return expanded[..(exeIdx + 4)].Trim();

        var space = expanded.IndexOf(' ');
        return space > 0 ? expanded[..space] : expanded;
    }

    private static bool ReadStartupApprovedEnabled(RegistryKey? approvedKey, string valueName)
    {
        if (approvedKey?.GetValue(valueName) is byte[] bytes && bytes.Length > 0)
        {
            // Even first byte (0x02, 0x06) = Enabled; odd (0x03, 0x07) = Disabled
            return (bytes[0] & 0x01) == 0;
        }
        return true;
    }

    private static string? TryReadPublisher(string? path)
    {
        if (string.IsNullOrWhiteSpace(path) || !File.Exists(path)) return null;
        try
        {
            var info = FileVersionInfo.GetVersionInfo(path);
            return string.IsNullOrWhiteSpace(info.CompanyName) ? null : info.CompanyName.Trim();
        }
        catch
        {
            return null;
        }
    }

    private static bool IsProtectedStartup(string name, string? exePath)
    {
        if (ProtectedStartupNames.Contains(name)) return true;
        if (!string.IsNullOrWhiteSpace(exePath) &&
            exePath.StartsWith(@"C:\Windows\System32\", StringComparison.OrdinalIgnoreCase))
            return true;
        return false;
    }

    private static (RegistryKey Hive, string SubPath) SplitRegistryPath(string fullPath)
    {
        if (fullPath.StartsWith(@"HKLM\", StringComparison.OrdinalIgnoreCase))
            return (Registry.LocalMachine, fullPath[5..]);
        if (fullPath.StartsWith(@"HKCU\", StringComparison.OrdinalIgnoreCase))
            return (Registry.CurrentUser, fullPath[5..]);
        throw new InvalidOperationException($"Unsupported registry hive in path '{fullPath}'.");
    }

    private static List<string> ParseCsvRow(string line)
    {
        var fields = new List<string>();
        var sb = new StringBuilder();
        var inQuotes = false;

        for (var i = 0; i < line.Length; i++)
        {
            var c = line[i];
            if (inQuotes)
            {
                if (c == '"')
                {
                    if (i + 1 < line.Length && line[i + 1] == '"')
                    {
                        sb.Append('"');
                        i++;
                    }
                    else
                    {
                        inQuotes = false;
                    }
                }
                else
                {
                    sb.Append(c);
                }
            }
            else if (c == '"')
            {
                inQuotes = true;
            }
            else if (c == ',')
            {
                fields.Add(sb.ToString());
                sb.Clear();
            }
            else
            {
                sb.Append(c);
            }
        }
        fields.Add(sb.ToString());
        return fields;
    }
}
