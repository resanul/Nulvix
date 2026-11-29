using ZeroTrace.Core.Abstractions;

namespace ZeroTrace.Tests.Mocks;

public sealed class MockRegistryStore : IRegistryStore
{
    private readonly Dictionary<string, Dictionary<string, object?>> _keys = new(StringComparer.OrdinalIgnoreCase);
    public List<string> ImportedRegFiles { get; } = [];

    public void AddKey(RegistryHiveKind hive, string subKeyPath, Dictionary<string, object?>? values = null, RegistryViewKind view = RegistryViewKind.Registry64)
    {
        var full = MakeKey(hive, subKeyPath, view);
        _keys[full] = values is null
            ? new Dictionary<string, object?>(StringComparer.OrdinalIgnoreCase)
            : new Dictionary<string, object?>(values, StringComparer.OrdinalIgnoreCase);
    }

    private static string MakeKey(RegistryHiveKind hive, string subKeyPath, RegistryViewKind view)
    {
        var effectiveView = view == RegistryViewKind.Default ? RegistryViewKind.Registry64 : view;
        return $"{effectiveView}|{RegistryKeySnapshot.HivePrefix(hive)}\\{subKeyPath.Trim('\\')}";
    }

    public IEnumerable<string> GetSubKeyNames(RegistryHiveKind hive, string subKeyPath, RegistryViewKind view = RegistryViewKind.Default)
    {
        var prefix = MakeKey(hive, subKeyPath, view) + "\\";
        var children = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var key in _keys.Keys)
        {
            if (key.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
            {
                var rest = key[prefix.Length..];
                var slash = rest.IndexOf('\\');
                children.Add(slash < 0 ? rest : rest[..slash]);
            }
        }
        return children;
    }

    public RegistryKeySnapshot? ReadKey(RegistryHiveKind hive, string subKeyPath, RegistryViewKind view = RegistryViewKind.Default)
    {
        var full = MakeKey(hive, subKeyPath, view);
        if (!_keys.TryGetValue(full, out var vals)) return null;
        return new RegistryKeySnapshot(hive, subKeyPath, view, vals, GetSubKeyNames(hive, subKeyPath, view).ToList());
    }

    public bool KeyExists(RegistryHiveKind hive, string subKeyPath, RegistryViewKind view = RegistryViewKind.Default)
    {
        var full = MakeKey(hive, subKeyPath, view);
        return _keys.ContainsKey(full);
    }

    public void DeleteKeyTree(RegistryHiveKind hive, string subKeyPath, RegistryViewKind view = RegistryViewKind.Default)
    {
        var full = MakeKey(hive, subKeyPath, view);
        var toRemove = _keys.Keys
            .Where(k => k.Equals(full, StringComparison.OrdinalIgnoreCase) || k.StartsWith(full + "\\", StringComparison.OrdinalIgnoreCase))
            .ToList();
        foreach (var k in toRemove) _keys.Remove(k);
    }

    public void DeleteValue(RegistryHiveKind hive, string subKeyPath, string valueName, RegistryViewKind view = RegistryViewKind.Default)
    {
        var full = MakeKey(hive, subKeyPath, view);
        if (_keys.TryGetValue(full, out var vals)) vals.Remove(valueName);
    }

    public string ExportKeyToRegFormat(RegistryHiveKind hive, string subKeyPath, RegistryViewKind view = RegistryViewKind.Default)
    {
        var full = $"{RegistryKeySnapshot.HivePrefix(hive)}\\{subKeyPath.Trim('\\')}";
        return $"Windows Registry Editor Version 5.00\r\n\r\n[{full}]\r\n\"BackedUp\"=\"true\"\r\n";
    }

    public void ImportRegFile(string regFilePath) => ImportedRegFiles.Add(regFilePath);
}

public sealed class MockFileSystem : IFileSystem
{
    public HashSet<string> Directories { get; } = new(StringComparer.OrdinalIgnoreCase);
    public Dictionary<string, string> Files { get; } = new(StringComparer.OrdinalIgnoreCase);
    public Dictionary<string, string> Shortcuts { get; } = new(StringComparer.OrdinalIgnoreCase);
    public Dictionary<Environment.SpecialFolder, string> SpecialFolders { get; } = new()
    {
        [Environment.SpecialFolder.UserProfile] = @"C:\Users\TestUser",
        [Environment.SpecialFolder.ApplicationData] = @"C:\Users\TestUser\AppData\Roaming",
        [Environment.SpecialFolder.LocalApplicationData] = @"C:\Users\TestUser\AppData\Local",
        [Environment.SpecialFolder.CommonApplicationData] = @"C:\ProgramData",
        [Environment.SpecialFolder.ProgramFiles] = @"C:\Program Files",
        [Environment.SpecialFolder.ProgramFilesX86] = @"C:\Program Files (x86)",
        [Environment.SpecialFolder.DesktopDirectory] = @"C:\Users\TestUser\Desktop",
        [Environment.SpecialFolder.Programs] = @"C:\Users\TestUser\AppData\Roaming\Microsoft\Windows\Start Menu\Programs"
    };

    public bool FileExists(string path) => Files.ContainsKey(Norm(path));
    public bool DirectoryExists(string path) => Directories.Contains(Norm(path));

    public IEnumerable<string> EnumerateDirectories(string path, string searchPattern = "*", bool recursive = false)
    {
        var norm = Norm(path) + "\\";
        return Directories.Where(d =>
        {
            if (!d.StartsWith(norm, StringComparison.OrdinalIgnoreCase)) return false;
            var rest = d[norm.Length..];
            return recursive || !rest.Contains('\\');
        }).ToList();
    }

    public IEnumerable<string> EnumerateFiles(string path, string searchPattern = "*", bool recursive = false)
    {
        var norm = Norm(path) + "\\";
        return Files.Keys.Where(f =>
        {
            if (!f.StartsWith(norm, StringComparison.OrdinalIgnoreCase)) return false;
            var rest = f[norm.Length..];
            if (!recursive && rest.Contains('\\')) return false;
            if (searchPattern == "*.lnk") return f.EndsWith(".lnk", StringComparison.OrdinalIgnoreCase);
            return true;
        }).ToList();
    }

    public long GetFileSize(string path) => Files.TryGetValue(Norm(path), out var c) ? c.Length : 0;
    public long GetDirectorySize(string path, CancellationToken ct = default)
    {
        var norm = Norm(path) + "\\";
        return Files.Where(kv => kv.Key.StartsWith(norm, StringComparison.OrdinalIgnoreCase)).Sum(kv => (long)kv.Value.Length);
    }

    public DateTimeOffset? GetLastWriteTimeUtc(string path) => DateTimeOffset.UtcNow;
    public DateTimeOffset? GetLastAccessTimeUtc(string path) => DateTimeOffset.UtcNow;
    public void CreateDirectory(string path) => Directories.Add(Norm(path));

    public void MoveFile(string sourcePath, string destinationPath)
    {
        var s = Norm(sourcePath);
        var d = Norm(destinationPath);
        if (!Files.TryGetValue(s, out var content)) throw new FileNotFoundException(s);
        Files.Remove(s);
        Files[d] = content;
    }

    public void MoveDirectory(string sourcePath, string destinationPath)
    {
        var s = Norm(sourcePath);
        var d = Norm(destinationPath);
        Directories.Remove(s);
        Directories.Add(d);
        var movedFiles = Files.Where(kv => kv.Key.StartsWith(s + "\\", StringComparison.OrdinalIgnoreCase)).ToList();
        foreach (var kv in movedFiles)
        {
            Files.Remove(kv.Key);
            Files[d + kv.Key[s.Length..]] = kv.Value;
        }
    }

    public void DeleteFile(string path) => Files.Remove(Norm(path));
    public void DeleteDirectory(string path, bool recursive)
    {
        var n = Norm(path);
        Directories.Remove(n);
        if (recursive)
        {
            foreach (var d in Directories.Where(x => x.StartsWith(n + "\\", StringComparison.OrdinalIgnoreCase)).ToList())
                Directories.Remove(d);
            foreach (var f in Files.Keys.Where(x => x.StartsWith(n + "\\", StringComparison.OrdinalIgnoreCase)).ToList())
                Files.Remove(f);
        }
    }

    public string ReadAllText(string path) => Files[Norm(path)];
    public void WriteAllText(string path, string contents) => Files[Norm(path)] = contents;
    public string? ResolveShortcutTarget(string lnkPath) => Shortcuts.TryGetValue(Norm(lnkPath), out var t) ? t : null;
    public string? GetFolderPath(Environment.SpecialFolder folder) => SpecialFolders.TryGetValue(folder, out var p) ? p : null;

    private static string Norm(string p) => p.Trim().TrimEnd('\\');
}

public sealed class MockServiceInspector : IServiceInspector
{
    public List<ServiceEntry> Services { get; } = [];
    public List<string> DeletedServices { get; } = [];
    public IReadOnlyList<ServiceEntry> EnumerateServices() => Services;
    public void StopAndDeleteService(string serviceName) => DeletedServices.Add(serviceName);
}

public sealed class MockScheduledTaskInspector : IScheduledTaskInspector
{
    public List<ScheduledTaskEntry> Tasks { get; } = [];
    public List<string> DeletedTasks { get; } = [];
    public IReadOnlyList<ScheduledTaskEntry> EnumerateTasks() => Tasks;
    public void DeleteTask(string taskPath) => DeletedTasks.Add(taskPath);
}

public sealed class MockSignatureVerifier : ISignatureVerifier
{
    public HashSet<string> MicrosoftSignedPaths { get; } = new(StringComparer.OrdinalIgnoreCase);
    public bool IsMicrosoftOsSigned(string filePath) => MicrosoftSignedPaths.Contains(filePath);
}

public sealed class MockRestorePointProvider : IRestorePointProvider
{
    public List<string> CreatedDescriptions { get; } = [];
    public bool ShouldSucceed { get; set; } = true;
    public bool TryCreateRestorePoint(string description, out string? error)
    {
        if (!ShouldSucceed) { error = "Disabled"; return false; }
        CreatedDescriptions.Add(description);
        error = null;
        return true;
    }
}
