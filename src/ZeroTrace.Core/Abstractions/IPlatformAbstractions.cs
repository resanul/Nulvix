namespace ZeroTrace.Core.Abstractions;

public enum RegistryHiveKind
{
    LocalMachine,
    CurrentUser,
    ClassesRoot,
    Users
}

public enum RegistryViewKind
{
    Default,
    Registry64,
    Registry32
}

public sealed record RegistryKeySnapshot(
    RegistryHiveKind Hive,
    string SubKeyPath,
    RegistryViewKind View,
    IReadOnlyDictionary<string, object?> Values,
    IReadOnlyList<string> SubKeyNames)
{
    public string FullPath => $"{HivePrefix(Hive)}\\{SubKeyPath}";

    public static string HivePrefix(RegistryHiveKind hive) => hive switch
    {
        RegistryHiveKind.LocalMachine => "HKLM",
        RegistryHiveKind.CurrentUser => "HKCU",
        RegistryHiveKind.ClassesRoot => "HKCR",
        RegistryHiveKind.Users => "HKU",
        _ => "HKLM"
    };
}

public interface IRegistryStore
{
    IEnumerable<string> GetSubKeyNames(RegistryHiveKind hive, string subKeyPath, RegistryViewKind view = RegistryViewKind.Default);
    RegistryKeySnapshot? ReadKey(RegistryHiveKind hive, string subKeyPath, RegistryViewKind view = RegistryViewKind.Default);
    bool KeyExists(RegistryHiveKind hive, string subKeyPath, RegistryViewKind view = RegistryViewKind.Default);
    void DeleteKeyTree(RegistryHiveKind hive, string subKeyPath, RegistryViewKind view = RegistryViewKind.Default);
    void DeleteValue(RegistryHiveKind hive, string subKeyPath, string valueName, RegistryViewKind view = RegistryViewKind.Default);
    string ExportKeyToRegFormat(RegistryHiveKind hive, string subKeyPath, RegistryViewKind view = RegistryViewKind.Default);
    void ImportRegFile(string regFilePath);
}

public interface IFileSystem
{
    bool FileExists(string path);
    bool DirectoryExists(string path);
    IEnumerable<string> EnumerateDirectories(string path, string searchPattern = "*", bool recursive = false);
    IEnumerable<string> EnumerateFiles(string path, string searchPattern = "*", bool recursive = false);
    long GetFileSize(string path);
    long GetDirectorySize(string path, CancellationToken ct = default);
    DateTimeOffset? GetLastWriteTimeUtc(string path);
    DateTimeOffset? GetLastAccessTimeUtc(string path);
    void CreateDirectory(string path);
    void MoveFile(string sourcePath, string destinationPath);
    void MoveDirectory(string sourcePath, string destinationPath);
    void DeleteFile(string path);
    void DeleteDirectory(string path, bool recursive);
    string ReadAllText(string path);
    void WriteAllText(string path, string contents);
    string? ResolveShortcutTarget(string lnkPath);
    string? GetFolderPath(Environment.SpecialFolder folder);
}

public sealed record ProcessExecutionResult(int ExitCode, string StandardOutput, string StandardError, bool TimedOut);

public interface IProcessRunner
{
    Task<ProcessExecutionResult> RunAsync(
        string fileName,
        string arguments,
        TimeSpan timeout,
        CancellationToken ct = default);
}

public sealed record ServiceEntry(string ServiceName, string DisplayName, string BinaryPathName, string Status);

public interface IServiceInspector
{
    IReadOnlyList<ServiceEntry> EnumerateServices();
    void StopAndDeleteService(string serviceName);
}

public sealed record ScheduledTaskEntry(string TaskPath, string TaskName, IReadOnlyList<string> ActionExecutables);

public interface IScheduledTaskInspector
{
    IReadOnlyList<ScheduledTaskEntry> EnumerateTasks();
    void DeleteTask(string taskPath);
}

public interface ISignatureVerifier
{
    bool IsMicrosoftOsSigned(string filePath);
}

public interface IRestorePointProvider
{
    bool TryCreateRestorePoint(string description, out string? error);
}
