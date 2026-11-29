using ZeroTrace.Core.Abstractions;
using ZeroTrace.Core.Models;

namespace ZeroTrace.Core.Safety;

public sealed record SafetyEvaluation(bool IsProtected, string? ProtectionReason);

public sealed class SafetyGuard
{
    private readonly ISignatureVerifier _signatureVerifier;
    private readonly IFileSystem _fs;

    private static readonly string[] ProtectedPathPrefixes =
    [
        @"C:\Windows",
        @"C:\Boot",
        @"C:\Recovery",
        @"C:\EFI",
        @"C:\$Recycle.Bin",
        @"C:\System Volume Information",
        @"C:\Program Files\Common Files\Microsoft Shared",
        @"C:\Program Files (x86)\Common Files\Microsoft Shared",
        @"C:\Program Files\WindowsApps",
        @"C:\Program Files\Windows Defender",
        @"C:\Program Files\Windows Security"
    ];

    private static readonly HashSet<string> ProtectedExactPaths = new(StringComparer.OrdinalIgnoreCase)
    {
        @"C:\",
        @"C:\Program Files",
        @"C:\Program Files (x86)",
        @"C:\ProgramData",
        @"C:\Users",
        @"C:\Program Files\Common Files",
        @"C:\Program Files (x86)\Common Files"
    };

    private static readonly string[] ProtectedRegistryPrefixes =
    [
        @"HKLM\SYSTEM",
        @"HKLM\SAM",
        @"HKLM\SECURITY",
        @"HKLM\HARDWARE",
        @"HKLM\BCD00000000",
        @"HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion",
        @"HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Component Based Servicing",
        @"HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\SideBySide"
    ];

    private static readonly HashSet<string> ProtectedExactRegistryKeys = new(StringComparer.OrdinalIgnoreCase)
    {
        @"HKLM",
        @"HKCU",
        @"HKCR",
        @"HKU",
        @"HKLM\SOFTWARE",
        @"HKCU\SOFTWARE",
        @"HKLM\SOFTWARE\WOW6432Node",
        @"HKLM\SOFTWARE\Microsoft",
        @"HKCU\SOFTWARE\Microsoft",
        @"HKLM\SOFTWARE\Microsoft\Windows",
        @"HKCU\SOFTWARE\Microsoft\Windows",
        @"HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion",
        @"HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall",
        @"HKLM\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall",
        @"HKCU\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall",
        @"HKLM\SOFTWARE\Classes",
        @"HKCU\SOFTWARE\Classes"
    };

    private static readonly HashSet<string> GenericStopWords = new(StringComparer.OrdinalIgnoreCase)
    {
        "app", "apps", "application", "bin", "client", "common", "core", "data",
        "desktop", "driver", "drivers", "files", "free", "helper", "inc", "installer",
        "llc", "local", "ltd", "microsoft", "pack", "package", "pro", "program",
        "programs", "runtime", "sdk", "service", "services", "setup", "shared",
        "software", "system", "temp", "tool", "tools", "update", "updater",
        "utility", "version", "windows", "x64", "x86"
    };

    private static readonly HashSet<string> CriticalProcessNames = new(StringComparer.OrdinalIgnoreCase)
    {
        "system", "registry", "smss", "csrss", "wininit", "services", "lsass",
        "svchost", "dwm", "winlogon", "fontdrvhost", "memory compression",
        "sihost", "taskhostw", "lsaiso", "ntoskrnl"
    };

    public SafetyGuard(ISignatureVerifier signatureVerifier, IFileSystem fs)
    {
        _signatureVerifier = signatureVerifier;
        _fs = fs;
    }

    public SafetyEvaluation EvaluateFileSystemPath(string path, bool checkAuthenticode = true)
    {
        if (string.IsNullOrWhiteSpace(path))
            return new SafetyEvaluation(true, "Empty or invalid path.");

        var normalized = NormalizeFilePath(path);

        // Protect drive roots (e.g. C:\, D:\)
        if (normalized.Length <= 3 && normalized.Length >= 2 && normalized[1] == ':')
            return new SafetyEvaluation(true, "Drive root is protected.");

        if (ProtectedExactPaths.Contains(normalized))
            return new SafetyEvaluation(true, "Protected system container root.");

        // Protect user profile root & standard AppData container roots
        foreach (var folder in new[]
        {
            Environment.SpecialFolder.UserProfile,
            Environment.SpecialFolder.ApplicationData,
            Environment.SpecialFolder.LocalApplicationData,
            Environment.SpecialFolder.CommonApplicationData,
            Environment.SpecialFolder.ProgramFiles,
            Environment.SpecialFolder.ProgramFilesX86,
            Environment.SpecialFolder.Desktop,
            Environment.SpecialFolder.DesktopDirectory,
            Environment.SpecialFolder.StartMenu,
            Environment.SpecialFolder.CommonStartMenu,
            Environment.SpecialFolder.Programs,
            Environment.SpecialFolder.CommonPrograms
        })
        {
            var resolved = _fs.GetFolderPath(folder);
            if (!string.IsNullOrWhiteSpace(resolved) &&
                normalized.Equals(NormalizeFilePath(resolved), StringComparison.OrdinalIgnoreCase))
            {
                return new SafetyEvaluation(true, $"Protected special folder root ({folder}).");
            }
        }

        // Check system root dynamically (in case Windows is not on C:)
        var sysRoot = Environment.GetEnvironmentVariable("SystemRoot");
        if (!string.IsNullOrWhiteSpace(sysRoot))
        {
            var normSys = NormalizeFilePath(sysRoot);
            if (IsSameOrChildPath(normalized, normSys))
                return new SafetyEvaluation(true, "Inside Windows SystemRoot.");
        }

        foreach (var prefix in ProtectedPathPrefixes)
        {
            if (IsSameOrChildPath(normalized, NormalizeFilePath(prefix)))
                return new SafetyEvaluation(true, $"Inside protected OS directory ({prefix}).");
        }

        if (checkAuthenticode && _fs.FileExists(normalized) && _signatureVerifier.IsMicrosoftOsSigned(normalized))
        {
            return new SafetyEvaluation(true, "Microsoft Windows OS digitally signed binary.");
        }

        return new SafetyEvaluation(false, null);
    }

    public SafetyEvaluation EvaluateRegistryPath(string fullRegistryPath)
    {
        if (string.IsNullOrWhiteSpace(fullRegistryPath))
            return new SafetyEvaluation(true, "Empty registry path.");

        var normalized = NormalizeRegistryPath(fullRegistryPath);

        if (ProtectedExactRegistryKeys.Contains(normalized))
            return new SafetyEvaluation(true, "Protected Windows registry container root.");

        foreach (var prefix in ProtectedRegistryPrefixes)
        {
            var normPrefix = NormalizeRegistryPath(prefix);
            if (IsSameOrChildPath(normalized, normPrefix))
                return new SafetyEvaluation(true, $"Protected Windows registry hive/subtree ({prefix}).");
        }

        return new SafetyEvaluation(false, null);
    }

    public SafetyEvaluation EvaluateLeftover(LeftoverItem item) => item.Kind switch
    {
        LeftoverKind.File or LeftoverKind.Directory or LeftoverKind.Shortcut
            => EvaluateFileSystemPath(item.TargetPath),
        LeftoverKind.RegistryKey or LeftoverKind.RegistryValue or LeftoverKind.ShellExtension
            => EvaluateRegistryPath(item.TargetPath),
        _ => new SafetyEvaluation(false, null)
    };

    public static bool IsCriticalProcess(string processName)
    {
        if (string.IsNullOrWhiteSpace(processName)) return true;
        var clean = Path.GetFileNameWithoutExtension(processName.Trim());
        return CriticalProcessNames.Contains(clean);
    }

    public static bool IsGenericStopWord(string token) =>
        string.IsNullOrWhiteSpace(token) || token.Length < 4 || GenericStopWords.Contains(token.Trim());

    public static bool IsPublisherSharedByOtherApps(
        string publisher,
        string excludingAppId,
        IEnumerable<InstalledApp> allInstalledApps)
    {
        if (string.IsNullOrWhiteSpace(publisher)) return false;
        return allInstalledApps.Any(a =>
            !a.Id.Equals(excludingAppId, StringComparison.OrdinalIgnoreCase) &&
            !string.IsNullOrWhiteSpace(a.Publisher) &&
            a.Publisher.Equals(publisher, StringComparison.OrdinalIgnoreCase));
    }

    public static string NormalizeFilePath(string path) =>
        path.Trim().Trim('"').Replace('/', '\\').TrimEnd('\\');

    public static string NormalizeRegistryPath(string path)
    {
        var p = path.Trim().TrimStart('\\').TrimEnd('\\');
        if (p.StartsWith("HKEY_LOCAL_MACHINE\\", StringComparison.OrdinalIgnoreCase))
            p = "HKLM\\" + p["HKEY_LOCAL_MACHINE\\".Length..];
        else if (p.StartsWith("HKEY_CURRENT_USER\\", StringComparison.OrdinalIgnoreCase))
            p = "HKCU\\" + p["HKEY_CURRENT_USER\\".Length..];
        else if (p.StartsWith("HKEY_CLASSES_ROOT\\", StringComparison.OrdinalIgnoreCase))
            p = "HKCR\\" + p["HKEY_CLASSES_ROOT\\".Length..];
        else if (p.StartsWith("HKEY_USERS\\", StringComparison.OrdinalIgnoreCase))
            p = "HKU\\" + p["HKEY_USERS\\".Length..];
        return p;
    }

    private static bool IsSameOrChildPath(string candidate, string parent)
    {
        if (candidate.Equals(parent, StringComparison.OrdinalIgnoreCase)) return true;
        return candidate.StartsWith(parent + "\\", StringComparison.OrdinalIgnoreCase);
    }
}
