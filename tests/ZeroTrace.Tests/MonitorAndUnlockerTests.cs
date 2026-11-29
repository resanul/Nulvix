using Xunit;
using ZeroTrace.Core.Abstractions;
using ZeroTrace.Core.Installers;
using ZeroTrace.Core.Models;
using ZeroTrace.Core.Monitor;
using ZeroTrace.Core.Queue;
using ZeroTrace.Core.Rollback;
using ZeroTrace.Core.Safety;
using ZeroTrace.Core.Scanner;
using ZeroTrace.Core.Storage;
using ZeroTrace.Core.Unlocker;
using ZeroTrace.Tests.Mocks;

namespace ZeroTrace.Tests;

public sealed class MonitorAndUnlockerTests
{
    private sealed class MockProcessRunner : IProcessRunner
    {
        public List<(string File, string Args)> Invocations { get; } = [];
        public int ExitCodeToReturn { get; set; } = 0;

        public Task<ProcessExecutionResult> RunAsync(string fileName, string arguments, TimeSpan timeout, CancellationToken ct = default)
        {
            Invocations.Add((fileName, arguments));
            return Task.FromResult(new ProcessExecutionResult(ExitCodeToReturn, string.Empty, string.Empty, TimedOut: false));
        }
    }

    private sealed class MockUnlocker : ILockedFileUnlocker
    {
        public List<string> UnlockedPaths { get; } = [];
        public bool SimulateRebootRequired { get; set; }

        public IReadOnlyList<LockingProcessInfo> FindLockingProcesses(IEnumerable<string> paths) => [];

        public UnlockAndDeleteResult UnlockAndDelete(string path, bool terminateLockingProcesses, bool scheduleRebootFallback = true)
        {
            UnlockedPaths.Add(path);
            return new UnlockAndDeleteResult(!SimulateRebootRequired, SimulateRebootRequired, [], [], null);
        }

        public bool QueueDeleteOnReboot(string path) => true;
    }

    [Fact]
    public void LiveInstallMonitor_DiffSnapshots_CapturesCreatedAssetsAndFiltersTemp()
    {
        var fs = new MockFileSystem();
        var appFile = @"C:\Program Files\DemoApp\demo.exe";
        var tempFile = Path.Combine(Path.GetTempPath(), "installer_tmp_123.tmp");
        fs.Files[appFile] = "bin";
        fs.Files[tempFile] = "tmp";
        fs.Directories.Add(@"C:\Program Files\DemoApp");

        var before = new InstallSnapshot(
            UninstallRegistryKeys: new(StringComparer.OrdinalIgnoreCase) { @"HKLM|Registry64|SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\Existing" },
            ServiceNames: new(StringComparer.OrdinalIgnoreCase) { "ExistingSvc" },
            ScheduledTaskPaths: new(StringComparer.OrdinalIgnoreCase) { @"\ExistingTask" });

        var after = new InstallSnapshot(
            UninstallRegistryKeys: new(StringComparer.OrdinalIgnoreCase)
            {
                @"HKLM|Registry64|SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\Existing",
                @"HKLM|Registry64|SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\DemoApp"
            },
            ServiceNames: new(StringComparer.OrdinalIgnoreCase) { "ExistingSvc", "DemoSvc" },
            ScheduledTaskPaths: new(StringComparer.OrdinalIgnoreCase) { @"\ExistingTask", @"\DemoUpdater" });

        var manifest = LiveInstallMonitor.DiffSnapshots(
            before,
            after,
            "DemoApp",
            "DemoCorp",
            @"C:\Downloads\demo_setup.exe",
            etwCreatedFiles: [appFile, tempFile],
            etwCreatedDirectories: [@"C:\Program Files\DemoApp"],
            etwCreatedRegistryKeys: [@"HKCU\SOFTWARE\DemoApp"],
            fs: fs);

        Assert.Contains(appFile, manifest.CreatedFiles);
        Assert.DoesNotContain(tempFile, manifest.CreatedFiles);
        Assert.Contains(@"C:\Program Files\DemoApp", manifest.CreatedDirectories);
        Assert.Contains(@"HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\DemoApp", manifest.CreatedRegistryKeys);
        Assert.Contains(@"HKCU\SOFTWARE\DemoApp", manifest.CreatedRegistryKeys);
        Assert.Equal(["DemoSvc"], manifest.CreatedServices);
        Assert.Equal([@"\DemoUpdater"], manifest.CreatedScheduledTasks);
    }

    [Theory]
    [InlineData(@"\REGISTRY\MACHINE\SOFTWARE\Acme\App", @"HKLM\SOFTWARE\Acme\App")]
    [InlineData(@"\REGISTRY\USER\S-1-5-21-123456-789\Software\Acme", @"HKCU\Software\Acme")]
    public void LiveInstallMonitor_ConvertsKernelRegistryPaths(string kernelPath, string expected)
    {
        var converted = LiveInstallMonitor.ConvertKernelRegPath(kernelPath);
        Assert.Equal(expected, converted);
    }

    [Fact]
    public void WindowsLockedFileUnlocker_BlocksProtectedSystemPaths()
    {
        var fs = new MockFileSystem();
        var safety = new SafetyGuard(new MockSignatureVerifier(), fs);
        var unlocker = new WindowsLockedFileUnlocker(fs, safety);

        var res = unlocker.UnlockAndDelete(@"C:\Windows\System32\drivers\etc\hosts", terminateLockingProcesses: true);
        Assert.False(res.DeletedImmediately);
        Assert.False(res.QueuedForReboot);
        Assert.Contains("Blocked protected path", res.Error);
        Assert.False(unlocker.QueueDeleteOnReboot(@"C:\Windows\System32\cmd.exe"));
    }

    [Fact]
    public async Task BatchUninstallQueue_RunsSilentUninstallAndCleansSafeLeftovers()
    {
        var fs = new MockFileSystem();
        fs.Directories.Add(@"C:\Program Files");
        fs.Directories.Add(@"C:\Program Files\BatchTool");
        fs.Files[@"C:\Program Files\BatchTool\tool.exe"] = "exe";

        var reg = new MockRegistryStore();
        reg.AddKey(RegistryHiveKind.CurrentUser, @"SOFTWARE\BatchTool", new() { ["Init"] = 1 });

        var svc = new MockServiceInspector();
        var tasks = new MockScheduledTaskInspector();
        var rp = new MockRestorePointProvider();
        var safety = new SafetyGuard(new MockSignatureVerifier(), fs);
        var scanner = new LeftoverScanner(fs, reg, svc, tasks, safety);
        var tempDbRoot = Path.Combine(Path.GetTempPath(), $"ZeroTraceTest_{Guid.NewGuid():N}");

        try
        {
            var rollback = new RollbackEngine(fs, reg, svc, tasks, rp, safety, Path.Combine(tempDbRoot, "quarantine"));
            var manifests = new ManifestStore(tempDbRoot);
            var procRunner = new MockProcessRunner();
            var nativeRunner = new NativeUninstallRunner(procRunner);
            var unlocker = new MockUnlocker();
            var queue = new BatchUninstallQueue(nativeRunner, scanner, rollback, unlocker, rp, manifests);

            var app = new InstalledApp
            {
                Id = "batch-1",
                DisplayName = "BatchTool",
                Source = AppSource.Win32Registry64,
                Framework = InstallerFramework.InnoSetup,
                InstallLocation = @"C:\Program Files\BatchTool",
                UninstallString = @"C:\Program Files\BatchTool\unins000.exe"
            };

            var outcomes = await queue.ExecuteBatchAsync(
                [app],
                [app],
                new UninstallQueueOptions(SilentMode: true, CreateRestorePointBeforeBatch: true, AutoCleanSafeLeftovers: true));

            Assert.Single(outcomes);
            Assert.True(outcomes[0].NativeUninstallSucceeded);
            Assert.Contains("/VERYSILENT", procRunner.Invocations[0].Args);
            Assert.Single(rp.CreatedDescriptions);
            Assert.True(outcomes[0].LeftoversCleaned >= 2);
            Assert.False(fs.DirectoryExists(@"C:\Program Files\BatchTool"));
            Assert.False(reg.KeyExists(RegistryHiveKind.CurrentUser, @"SOFTWARE\BatchTool"));
        }
        finally
        {
            if (Directory.Exists(tempDbRoot)) Directory.Delete(tempDbRoot, recursive: true);
        }
    }
}
