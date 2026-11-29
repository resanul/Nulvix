using System.Diagnostics;
using System.Text;
using Microsoft.Win32;
using ZeroTrace.Core.Abstractions;

namespace ZeroTrace.Core.Platform;

public sealed class WindowsRegistryStore : IRegistryStore
{
    public IEnumerable<string> GetSubKeyNames(RegistryHiveKind hive, string subKeyPath, RegistryViewKind view = RegistryViewKind.Default)
    {
        try
        {
            using var baseKey = OpenBaseKey(hive, view);
            using var key = baseKey.OpenSubKey(subKeyPath, writable: false);
            return key?.GetSubKeyNames() ?? Array.Empty<string>();
        }
        catch
        {
            return Array.Empty<string>();
        }
    }

    public RegistryKeySnapshot? ReadKey(RegistryHiveKind hive, string subKeyPath, RegistryViewKind view = RegistryViewKind.Default)
    {
        try
        {
            using var baseKey = OpenBaseKey(hive, view);
            using var key = baseKey.OpenSubKey(subKeyPath, writable: false);
            if (key is null) return null;

            var values = new Dictionary<string, object?>(StringComparer.OrdinalIgnoreCase);
            foreach (var name in key.GetValueNames())
            {
                try { values[name] = key.GetValue(name, null, RegistryValueOptions.DoNotExpandEnvironmentNames); }
                catch { /* skip unreadable value */ }
            }

            return new RegistryKeySnapshot(hive, subKeyPath, view, values, key.GetSubKeyNames());
        }
        catch
        {
            return null;
        }
    }

    public bool KeyExists(RegistryHiveKind hive, string subKeyPath, RegistryViewKind view = RegistryViewKind.Default)
    {
        try
        {
            using var baseKey = OpenBaseKey(hive, view);
            using var key = baseKey.OpenSubKey(subKeyPath, writable: false);
            return key is not null;
        }
        catch
        {
            return false;
        }
    }

    public void DeleteKeyTree(RegistryHiveKind hive, string subKeyPath, RegistryViewKind view = RegistryViewKind.Default)
    {
        using var baseKey = OpenBaseKey(hive, view);
        baseKey.DeleteSubKeyTree(subKeyPath, throwOnMissingSubKey: false);
    }

    public void DeleteValue(RegistryHiveKind hive, string subKeyPath, string valueName, RegistryViewKind view = RegistryViewKind.Default)
    {
        using var baseKey = OpenBaseKey(hive, view);
        using var key = baseKey.OpenSubKey(subKeyPath, writable: true);
        key?.DeleteValue(valueName, throwOnMissingValue: false);
    }

    public string ExportKeyToRegFormat(RegistryHiveKind hive, string subKeyPath, RegistryViewKind view = RegistryViewKind.Default)
    {
        var sb = new StringBuilder();
        sb.AppendLine("Windows Registry Editor Version 5.00");
        sb.AppendLine();
        ExportRecursive(sb, hive, subKeyPath, view);
        return sb.ToString();
    }

    private void ExportRecursive(StringBuilder sb, RegistryHiveKind hive, string subKeyPath, RegistryViewKind view)
    {
        using var baseKey = OpenBaseKey(hive, view);
        using var key = baseKey.OpenSubKey(subKeyPath, writable: false);
        if (key is null) return;

        var rootName = hive switch
        {
            RegistryHiveKind.LocalMachine => "HKEY_LOCAL_MACHINE",
            RegistryHiveKind.CurrentUser => "HKEY_CURRENT_USER",
            RegistryHiveKind.ClassesRoot => "HKEY_CLASSES_ROOT",
            RegistryHiveKind.Users => "HKEY_USERS",
            _ => "HKEY_LOCAL_MACHINE"
        };

        sb.Append('[').Append(rootName).Append('\\').Append(subKeyPath).AppendLine("]");

        foreach (var valueName in key.GetValueNames())
        {
            var val = key.GetValue(valueName, null, RegistryValueOptions.DoNotExpandEnvironmentNames);
            var kind = key.GetValueKind(valueName);
            var formattedName = string.IsNullOrEmpty(valueName)
                ? "@"
                : $"\"{EscapeRegString(valueName)}\"";

            sb.Append(formattedName).Append('=').AppendLine(FormatRegValue(val, kind));
        }

        sb.AppendLine();

        foreach (var child in key.GetSubKeyNames())
        {
            ExportRecursive(sb, hive, $"{subKeyPath}\\{child}", view);
        }
    }

    private static string EscapeRegString(string s) => s.Replace("\\", "\\\\").Replace("\"", "\\\"");

    private static string FormatRegValue(object? val, RegistryValueKind kind) => kind switch
    {
        RegistryValueKind.String => $"\"{EscapeRegString(val?.ToString() ?? string.Empty)}\"",
        RegistryValueKind.DWord => $"dword:{Convert.ToUInt32(val ?? 0):x8}",
        RegistryValueKind.QWord => $"hex(b):{FormatBytes(BitConverter.GetBytes(Convert.ToUInt64(val ?? 0)))}",
        RegistryValueKind.ExpandString => $"hex(2):{FormatBytes(Encoding.Unicode.GetBytes((val?.ToString() ?? string.Empty) + "\0"))}",
        RegistryValueKind.MultiString => $"hex(7):{FormatBytes(Encoding.Unicode.GetBytes(string.Join("\0", (val as string[]) ?? Array.Empty<string>()) + "\0\0"))}",
        RegistryValueKind.Binary when val is byte[] bytes => $"hex:{FormatBytes(bytes)}",
        _ => $"\"{EscapeRegString(val?.ToString() ?? string.Empty)}\""
    };

    private static string FormatBytes(byte[] bytes) =>
        string.Join(",", bytes.Select(b => b.ToString("x2")));

    public void ImportRegFile(string regFilePath)
    {
        var psi = new ProcessStartInfo("reg.exe", $"import \"{regFilePath}\"")
        {
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardError = true,
            RedirectStandardOutput = true
        };
        using var proc = Process.Start(psi) ?? throw new InvalidOperationException("Failed to launch reg.exe");
        proc.WaitForExit(30_000);
        if (proc.ExitCode != 0)
        {
            var err = proc.StandardError.ReadToEnd();
            throw new InvalidOperationException($"reg.exe import failed ({proc.ExitCode}): {err}");
        }
    }

    private static RegistryKey OpenBaseKey(RegistryHiveKind hive, RegistryViewKind view)
    {
        var winHive = hive switch
        {
            RegistryHiveKind.LocalMachine => RegistryHive.LocalMachine,
            RegistryHiveKind.CurrentUser => RegistryHive.CurrentUser,
            RegistryHiveKind.ClassesRoot => RegistryHive.ClassesRoot,
            RegistryHiveKind.Users => RegistryHive.Users,
            _ => RegistryHive.LocalMachine
        };

        var winView = view switch
        {
            RegistryViewKind.Registry64 => RegistryView.Registry64,
            RegistryViewKind.Registry32 => RegistryView.Registry32,
            _ => RegistryView.Default
        };

        return RegistryKey.OpenBaseKey(winHive, winView);
    }

    public static bool TryParseRegistryPath(string fullPath, out RegistryHiveKind hive, out string subKeyPath)
    {
        hive = RegistryHiveKind.LocalMachine;
        subKeyPath = string.Empty;
        if (string.IsNullOrWhiteSpace(fullPath)) return false;

        var normalized = fullPath.Trim().TrimStart('\\');
        var idx = normalized.IndexOf('\\');
        if (idx <= 0 || idx >= normalized.Length - 1) return false;

        var prefix = normalized[..idx].ToUpperInvariant();
        subKeyPath = normalized[(idx + 1)..];

        hive = prefix switch
        {
            "HKLM" or "HKEY_LOCAL_MACHINE" => RegistryHiveKind.LocalMachine,
            "HKCU" or "HKEY_CURRENT_USER" => RegistryHiveKind.CurrentUser,
            "HKCR" or "HKEY_CLASSES_ROOT" => RegistryHiveKind.ClassesRoot,
            "HKU" or "HKEY_USERS" => RegistryHiveKind.Users,
            _ => (RegistryHiveKind)(-1)
        };

        return Enum.IsDefined(hive);
    }
}
