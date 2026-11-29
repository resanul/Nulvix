using Xunit;
using ZeroTrace.Core.Abstractions;
using ZeroTrace.Core.Discovery;
using ZeroTrace.Core.Installers;
using ZeroTrace.Core.Models;
using ZeroTrace.Core.Queue;
using ZeroTrace.Core.Rollback;
using ZeroTrace.Core.Safety;
using ZeroTrace.Core.Scanner;
using ZeroTrace.Core.Storage;
using ZeroTrace.Core.Unlocker;
using ZeroTrace.Tests.Mocks;

namespace ZeroTrace.Tests;

public sealed class EdgeCaseAndRegressionTests
{
    private sealed class StubProcessRunner : IProcessRunner
    {
        private readonly ProcessExecutionResult _result;
        public StubProcessRunner(ProcessExecutionResult result) => _result = result;
        public Task<ProcessExecutionResult> RunAsync(string fileName, string arguments, TimeSpan timeout, CancellationToken ct = default)
            => Task.FromResult(_result);
    }

    private sealed class RebootRequiredUnlocker : ILockedFileUnlocker
    {
        public List<string> RebootQueuedPaths { get; } = [];
        public IReadOnlyList<LockingProcessInfo> FindLockingProcesses(IEnumerable<string> paths) => [];
        public UnlockAndDeleteResult UnlockAndDelete(string path, bool terminateLockingProcesses, bool scheduleRebootFallback = true)
        {
            RebootQueuedPaths.Add(path);
            return new UnlockAndDeleteResult(false, true, [], [], null);
        }
        public bool QueueDeleteOnReboot(string path)
        {
            RebootQueuedPaths.Add(path);
            return true;
        }
    }

    private sealed class LockedOnceFileSystem : IFileSystem
    {
        private readonly MockFileSystem _inner = new();
        public HashSet<string> LockedPaths { get; } = new(StringComparer.OrdinalIgnoreCase);

        public MockFileSystem Inner => _inner;
        public bool FileExists(string path) => _inner.FileExists(path);
        public bool DirectoryExists(string path) => _inner.DirectoryExists(path);
        public IEnumerable<string> EnumerateDirectories(string path, string searchPattern = "*", bool recursive = false) => _inner.EnumerateDirectories(path, searchPattern, recursive);
        public IEnumerable<string> EnumerateFiles(string path, string searchPattern = "*", bool recursive = false) => _inner.EnumerateFiles(path, searchPattern, recursive);
        public long GetFileSize(string path) => _inner.GetFileSize(path);
        public long GetDirectorySize(string path, CancellationToken ct = default) => _inner.GetDirectorySize(path, ct);
        public DateTimeOffset? GetLastWriteTimeUtc(string path) => _inner.GetLastWriteTimeUtc(path);
        public DateTimeOffset? GetLastAccessTimeUtc(string path) => _inner.GetLastAccessTimeUtc(path);
        public void CreateDirectory(string path) => _inner.CreateDirectory(path);
        public void MoveFile(string sourcePath, string destinationPath)
        {
            if (LockedPaths.Contains(sourcePath.TrimEnd('\\'))) throw new IOException("File in use by another process.");
            _inner.MoveFile(sourcePath, destinationPath);
        }
        public void MoveDirectory(string sourcePath, string destinationPath)
        {
            if (LockedPaths.Contains(sourcePath.TrimEnd('\\'))) throw new IOException("Directory locked by running process.");
            _inner.MoveDirectory(sourcePath, destinationPath);
        }
        public void DeleteFile(string path) => _inner.DeleteFile(path);
        public void DeleteDirectory(string path, bool recursive) => _inner.DeleteDirectory(path, recursive);
        public string ReadAllText(string path) => _inner.ReadAllText(path);
        public void WriteAllText(string path, string contents) => _inner.WriteAllText(path, contents);
        public string? ResolveShortcutTarget(string lnkPath) => _inner.ResolveShortcutTarget(lnkPath);
        public string? GetFolderPath(Environment.SpecialFolder folder) => _inner.GetFolderPath(folder);
    }

    [Theory]
    [InlineData(@"C:\App\uninstall.exe", null, null, InstallerFramework.Nsis, "/S")]
    [InlineData(@"C:\Users\u\AppData\Local\Discord\Update.exe --uninstall", null, null, InstallerFramework.Squirrel, "--uninstall -s")]
    [InlineData(@"C:\ProgramData\Package Cache\{abc}\setup.exe /uninstall", null, null, InstallerFramework.WixBurn, "/uninstall /quiet /norestart")]
    [InlineData(@"C:\Program Files\InstallShield Installation Information\{123}\setup.exe", null, null, InstallerFramework.InstallShield, "/s /v\"/qn /norestart\"")]
    public void InstallerDetector_CoversAllMajorFrameworks(
        string uninstallString,
        string? quiet,
        string? productCode,
        InstallerFramework expectedFramework,
        string expectedArgFragment)
    {
        var framework = InstallerDetector.DetectFramework(uninstallString, quiet, productCode, AppSource.Win32Registry64);
        Assert.Equal(expectedFramework, framework);

        var app = new InstalledApp
        {
            Id = "id",
            DisplayName = "Sample",
            Source = AppSource.Win32Registry64,
            Framework = framework,
            UninstallString = uninstallString,
            QuietUninstallString = quiet,
            ProductCode = productCode
        };

        var cmd = InstallerDetector.BuildCommand(app, silent: true);
        Assert.NotNull(cmd);
        Assert.True(cmd!.IsSilent);
        Assert.Contains(expectedArgFragment, cmd.Arguments);
    }

    [Fact]
    public async Task WingetEnumerator_ParsesFixedWidthOutputCleanly()
    {
        const string sampleOutput = """
            Name                Id                        Version   Source
            ----------------------------------------------------------------
            7-Zip 24.08         7zip.7zip                 24.08     winget
            Git                 Git.Git                   2.47.1    winget
            Some Tool           Vendor.SomeTool           1.0.0     winget
            """;

        var enumerator = new WingetEnumerator(new StubProcessRunner(new ProcessExecutionResult(0, sampleOutput, "", false)));
        var map = await enumerator.GetWingetIdMapAsync();

        Assert.Equal("7zip.7zip", map["7-Zip 24.08"]);
        Assert.Equal("Git.Git", map["Git"]);
        Assert.Equal("Vendor.SomeTool", map["Some Tool"]);
    }

    [Theory]
    [InlineData("lsass.exe", true)]
    [InlineData("csrss", true)]
    [InlineData("svchost.exe", true)]
    [InlineData("notepad.exe", false)]
    [InlineData("AcmeUpdater", false)]
    public void SafetyGuard_IdentifiesCriticalSystemProcesses(string procName, bool expectedCritical)
    {
        Assert.Equal(expectedCritical, SafetyGuard.IsCriticalProcess(procName));
    }

    [Fact]
    public void LeftoverScanner_IgnoresGenericStopWords()
    {
        var fs = new MockFileSystem();
        fs.Directories.Add(@"C:\Program Files");
        fs.Directories.Add(@"C:\Program Files\Tools");
        fs.Directories.Add(@"C:\Users\TestUser\AppData\Roaming");
        fs.Directories.Add(@"C:\Users\TestUser\AppData\Roaming\App");

        var app = new InstalledApp { Id = "1", DisplayName = "Tools", Publisher = "App" };
        var scanner = new LeftoverScanner(fs, new MockRegistryStore(), new MockServiceInspector(), new MockScheduledTaskInspector(), new SafetyGuard(new MockSignatureVerifier(), fs));

        var items = scanner.Scan(app, [app]);
        Assert.DoesNotContain(items, i => i.TargetPath.EndsWith(@"\Tools", StringComparison.OrdinalIgnoreCase));
        Assert.DoesNotContain(items, i => i.TargetPath.EndsWith(@"\App", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public void LeftoverScanner_DetectsStartupRunValuesAndManifestItems()
    {
        var fs = new MockFileSystem();
        fs.Files[@"C:\ProgramData\ExtraCache\cache.bin"] = "data";

        var reg = new MockRegistryStore();
        reg.AddKey(RegistryHiveKind.CurrentUser, @"SOFTWARE\Microsoft\Windows\CurrentVersion\Run", new()
        {
            ["AcmeTray"] = "\"C:\\Program Files\\Acme\\tray.exe\" --minimized",
            ["OtherApp"] = "\"C:\\Program Files\\Other\\other.exe\""
        });

        var manifest = new UninstallManifest
        {
            ManifestId = "m-1",
            AppName = "Acme",
            CreatedFiles = [@"C:\ProgramData\ExtraCache\cache.bin"]
        };

        var app = new InstalledApp
        {
            Id = "a-1",
            DisplayName = "Acme",
            InstallLocation = @"C:\Program Files\Acme"
        };

        var scanner = new LeftoverScanner(fs, reg, new MockServiceInspector(), new MockScheduledTaskInspector(), new SafetyGuard(new MockSignatureVerifier(), fs));
        var items = scanner.Scan(app, [app], manifest);

        Assert.Contains(items, i => i.FromInstallMonitor && i.TargetPath == @"C:\ProgramData\ExtraCache\cache.bin" && i.Risk == RiskTier.Safe);
        Assert.Contains(items, i => i.Kind == LeftoverKind.RegistryValue && i.ValueName == "AcmeTray" && i.Risk == RiskTier.Safe);
        Assert.DoesNotContain(items, i => i.ValueName == "OtherApp");
    }

    [Fact]
    public void BatchUninstallQueue_ForceUninstallQueuesRebootWhenDirectoryIsLocked()
    {
        var lockedFs = new LockedOnceFileSystem();
        var lockedDir = @"C:\Program Files\StubbornApp";
        lockedFs.Inner.Directories.Add(@"C:\Program Files");
        lockedFs.Inner.Directories.Add(lockedDir);
        lockedFs.Inner.Files[$"{lockedDir}\\locked.dll"] = "dll";
        lockedFs.LockedPaths.Add(lockedDir);

        var reg = new MockRegistryStore();
        var svc = new MockServiceInspector();
        var tasks = new MockScheduledTaskInspector();
        var rp = new MockRestorePointProvider();
        var safety = new SafetyGuard(new MockSignatureVerifier(), lockedFs);
        var scanner = new LeftoverScanner(lockedFs, reg, svc, tasks, safety);
        var tempRoot = Path.Combine(Path.GetTempPath(), $"ZeroTraceEdge_{Guid.NewGuid():N}");

        try
        {
            var rollback = new RollbackEngine(lockedFs, reg, svc, tasks, rp, safety, Path.Combine(tempRoot, "quarantine"));
            var manifests = new ManifestStore(tempRoot);
            var unlocker = new RebootRequiredUnlocker();
            var queue = new BatchUninstallQueue(
                new NativeUninstallRunner(new StubProcessRunner(new ProcessExecutionResult(0, "", "", false))),
                scanner,
                rollback,
                unlocker,
                rp,
                manifests);

            var app = new InstalledApp
            {
                Id = "force-1",
                DisplayName = "StubbornApp",
                InstallLocation = lockedDir
            };

            var outcome = queue.ForceUninstallFolderOrApp(app, [app], terminateLockingProcesses: true, createRestorePoint: false);

            Assert.True(outcome.RebootRequired);
            Assert.Contains(lockedDir, unlocker.RebootQueuedPaths);
        }
        finally
        {
            if (Directory.Exists(tempRoot)) Directory.Delete(tempRoot, recursive: true);
        }
    }

    [Fact]
    public void ManifestStore_PersistsAndQueriesByAppNameCaseInsensitively()
    {
        var tempRoot = Path.Combine(Path.GetTempPath(), $"ZeroTraceManifest_{Guid.NewGuid():N}");
        try
        {
            var store = new ManifestStore(tempRoot);
            var m = new UninstallManifest
            {
                ManifestId = "mf-001",
                AppName = "MyTrackedApp",
                Publisher = "TrackedPub",
                CreatedFiles = [@"C:\Program Files\MyTrackedApp\app.exe"],
                CreatedRegistryKeys = [@"HKLM\SOFTWARE\MyTrackedApp"]
            };
            store.SaveManifest(m);

            var loaded = store.FindByAppName("mytrackedapp");
            Assert.NotNull(loaded);
            Assert.Equal("mf-001", loaded!.ManifestId);
            Assert.Single(loaded.CreatedFiles);
            Assert.Single(store.ListAll());
        }
        finally
        {
            if (Directory.Exists(tempRoot)) Directory.Delete(tempRoot, recursive: true);
        }
    }
}
