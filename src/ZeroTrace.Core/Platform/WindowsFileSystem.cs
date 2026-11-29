using System.Runtime.InteropServices;
using System.Text;
using ZeroTrace.Core.Abstractions;

namespace ZeroTrace.Core.Platform;

public sealed class WindowsFileSystem : IFileSystem
{
    public bool FileExists(string path) => !string.IsNullOrWhiteSpace(path) && File.Exists(path);
    public bool DirectoryExists(string path) => !string.IsNullOrWhiteSpace(path) && Directory.Exists(path);

    public IEnumerable<string> EnumerateDirectories(string path, string searchPattern = "*", bool recursive = false)
    {
        if (!Directory.Exists(path)) return Array.Empty<string>();
        try
        {
            var opts = new EnumerationOptions
            {
                IgnoreInaccessible = true,
                RecurseSubdirectories = recursive,
                AttributesToSkip = FileAttributes.ReparsePoint
            };
            return Directory.EnumerateDirectories(path, searchPattern, opts).ToList();
        }
        catch
        {
            return Array.Empty<string>();
        }
    }

    public IEnumerable<string> EnumerateFiles(string path, string searchPattern = "*", bool recursive = false)
    {
        if (!Directory.Exists(path)) return Array.Empty<string>();
        try
        {
            var opts = new EnumerationOptions
            {
                IgnoreInaccessible = true,
                RecurseSubdirectories = recursive,
                AttributesToSkip = FileAttributes.ReparsePoint
            };
            return Directory.EnumerateFiles(path, searchPattern, opts).ToList();
        }
        catch
        {
            return Array.Empty<string>();
        }
    }

    public long GetFileSize(string path)
    {
        try { return File.Exists(path) ? new FileInfo(path).Length : 0; }
        catch { return 0; }
    }

    public long GetDirectorySize(string path, CancellationToken ct = default)
    {
        if (!Directory.Exists(path)) return 0;
        long total = 0;
        try
        {
            var opts = new EnumerationOptions
            {
                IgnoreInaccessible = true,
                RecurseSubdirectories = true,
                AttributesToSkip = FileAttributes.ReparsePoint
            };
            foreach (var file in Directory.EnumerateFiles(path, "*", opts))
            {
                ct.ThrowIfCancellationRequested();
                try { total += new FileInfo(file).Length; } catch { }
            }
        }
        catch (OperationCanceledException) { throw; }
        catch { }
        return total;
    }

    public DateTimeOffset? GetLastWriteTimeUtc(string path)
    {
        try
        {
            if (File.Exists(path)) return new DateTimeOffset(File.GetLastWriteTimeUtc(path), TimeSpan.Zero);
            if (Directory.Exists(path)) return new DateTimeOffset(Directory.GetLastWriteTimeUtc(path), TimeSpan.Zero);
            return null;
        }
        catch { return null; }
    }

    public DateTimeOffset? GetLastAccessTimeUtc(string path)
    {
        try
        {
            if (File.Exists(path)) return new DateTimeOffset(File.GetLastAccessTimeUtc(path), TimeSpan.Zero);
            if (Directory.Exists(path)) return new DateTimeOffset(Directory.GetLastAccessTimeUtc(path), TimeSpan.Zero);
            return null;
        }
        catch { return null; }
    }

    public void CreateDirectory(string path) => Directory.CreateDirectory(path);

    public void MoveFile(string sourcePath, string destinationPath)
    {
        var dir = Path.GetDirectoryName(destinationPath);
        if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
        File.Move(sourcePath, destinationPath, overwrite: true);
    }

    public void MoveDirectory(string sourcePath, string destinationPath)
    {
        var parent = Path.GetDirectoryName(destinationPath);
        if (!string.IsNullOrEmpty(parent)) Directory.CreateDirectory(parent);

        try
        {
            Directory.Move(sourcePath, destinationPath);
        }
        catch (IOException)
        {
            // Cross-volume move fallback
            CopyDirectoryRecursive(sourcePath, destinationPath);
            Directory.Delete(sourcePath, recursive: true);
        }
    }

    private static void CopyDirectoryRecursive(string sourceDir, string destDir)
    {
        Directory.CreateDirectory(destDir);
        foreach (var file in Directory.EnumerateFiles(sourceDir))
        {
            File.Copy(file, Path.Combine(destDir, Path.GetFileName(file)), overwrite: true);
        }
        foreach (var sub in Directory.EnumerateDirectories(sourceDir))
        {
            if ((File.GetAttributes(sub) & FileAttributes.ReparsePoint) != 0) continue;
            CopyDirectoryRecursive(sub, Path.Combine(destDir, Path.GetFileName(sub)));
        }
    }

    public void DeleteFile(string path)
    {
        if (!File.Exists(path)) return;
        File.SetAttributes(path, FileAttributes.Normal);
        File.Delete(path);
    }

    public void DeleteDirectory(string path, bool recursive)
    {
        if (!Directory.Exists(path)) return;
        Directory.Delete(path, recursive);
    }

    public string ReadAllText(string path) => File.ReadAllText(path, Encoding.UTF8);
    public void WriteAllText(string path, string contents)
    {
        var dir = Path.GetDirectoryName(path);
        if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
        File.WriteAllText(path, contents, Encoding.UTF8);
    }

    public string? GetFolderPath(Environment.SpecialFolder folder)
    {
        var p = Environment.GetFolderPath(folder);
        return string.IsNullOrWhiteSpace(p) ? null : p;
    }

    public string? ResolveShortcutTarget(string lnkPath)
    {
        if (!File.Exists(lnkPath)) return null;
        try
        {
            var shellType = Type.GetTypeFromProgID("WScript.Shell");
            if (shellType is null) return null;
            dynamic? shell = Activator.CreateInstance(shellType);
            if (shell is null) return null;
            try
            {
                dynamic shortcut = shell.CreateShortcut(lnkPath);
                string? target = shortcut.TargetPath;
                return string.IsNullOrWhiteSpace(target) ? null : target;
            }
            finally
            {
                Marshal.FinalReleaseComObject(shell);
            }
        }
        catch
        {
            return null;
        }
    }
}
