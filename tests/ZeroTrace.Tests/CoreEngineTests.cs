using Xunit;
using ZeroTrace.Core.Abstractions;
using ZeroTrace.Core.Discovery;
using ZeroTrace.Core.Installers;
using ZeroTrace.Core.Models;
using ZeroTrace.Core.Rollback;
using ZeroTrace.Core.Safety;
using ZeroTrace.Core.Scanner;
using ZeroTrace.Tests.Mocks;

namespace ZeroTrace.Tests;

public sealed class CoreEngineTests
{
    [Theory]
    [InlineData(@"C:\Windows\System32\notepad.exe", true)]
    [InlineData(@"C:\Program Files", true)]
    [InlineData(@"C:\", true)]
    [InlineData(@"C:\Users\TestUser\AppData\Roaming", true)]
    [InlineData(@"C:\Program Files\AcmeWidget", false)]
    [InlineData(@"C:\Users\TestUser\AppData\Roaming\AcmeWidget", false)]
    public void SafetyGuard_ProtectsCriticalFileSystemPaths(string path, bool expectedProtected)
    {
        var fs = new MockFileSystem();
        var sig = new MockSignatureVerifier();
        var guard = new SafetyGuard(sig, fs);

        var eval = guard.EvaluateFileSystemPath(path);
        Assert.Equal(expectedProtected, eval.IsProtected);
    }

    [Theory]
    [InlineData(@"HKLM\SYSTEM\CurrentControlSet\Services\Tcpip", true)]
    [InlineData(@"HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon", true)]
    [InlineData(@"HKLM\SOFTWARE", true)]
    [InlineData(@"HKCU\SOFTWARE\AcmeCorp\AcmeWidget", false)]
    public void SafetyGuard_ProtectsCriticalRegistryPaths(string regPath, bool expectedProtected)
    {
        var guard = new SafetyGuard(new MockSignatureVerifier(), new MockFileSystem());
        var eval = guard.EvaluateRegistryPath(regPath);
        Assert.Equal(expectedProtected, eval.IsProtected);
    }

    [Fact]
    public void SafetyGuard_ProtectsMicrosoftOsSignedBinaries()
    {
        var fs = new MockFileSystem();
        var signedPath = @"C:\Program Files\SomeTool\msvcp_os.dll";
        fs.Files[signedPath] = "binary";
        var sig = new MockSignatureVerifier();
        sig.MicrosoftSignedPaths.Add(signedPath);

        var guard = new SafetyGuard(sig, fs);
        var eval = guard.EvaluateFileSystemPath(signedPath);

        Assert.True(eval.IsProtected);
        Assert.Contains("Microsoft Windows OS", eval.ProtectionReason);
    }

    [Fact]
    public void InstallerDetector_DetectsFrameworksAndSilentFlags()
    {
        var msiApp = new InstalledApp
        {
            Id = "1",
            DisplayName = "Test MSI",
            Source = AppSource.Win32Registry64,
            Framework = InstallerFramework.Msi,
            ProductCode = "{11111111-2222-3333-4444-555555555555}",
            UninstallString = "MsiExec.exe /I{11111111-2222-3333-4444-555555555555}"
        };
        var msiCmd = InstallerDetector.BuildCommand(msiApp, silent: true);
        Assert.NotNull(msiCmd);
        Assert.Equal("msiexec.exe", msiCmd!.FileName);
        Assert.Contains("/x {11111111-2222-3333-4444-555555555555} /qn /norestart", msiCmd.Arguments);

        var innoFramework = InstallerDetector.DetectFramework(@"C:\Program Files\Demo\unins000.exe", null, null, AppSource.Win32Registry64);
        Assert.Equal(InstallerFramework.InnoSetup, innoFramework);
    }

    [Fact]
    public void Win32RegistryEnumerator_DiscoversAppsAndFiltersSystemComponents()
    {
        var reg = new MockRegistryStore();
        reg.AddKey(RegistryHiveKind.LocalMachine, @"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\AcmeApp", new()
        {
            ["DisplayName"] = "Acme Studio",
            ["Publisher"] = "Acme Corp",
            ["DisplayVersion"] = "2.1.0",
            ["InstallLocation"] = @"C:\Program Files\Acme Studio",
            ["UninstallString"] = @"C:\Program Files\Acme Studio\unins000.exe",
            ["EstimatedSize"] = 102400,
            ["InstallDate"] = "20261101"
        });
        reg.AddKey(RegistryHiveKind.LocalMachine, @"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\HiddenSys", new()
        {
            ["DisplayName"] = "Hidden Component",
            ["SystemComponent"] = 1,
            ["UninstallString"] = "msiexec /x {00000000-0000-0000-0000-000000000000}"
        });

        var enumerator = new Win32RegistryEnumerator(reg, new MockFileSystem());
        var apps = enumerator.Enumerate(includeSystemComponents: false);

        Assert.Single(apps);
        Assert.Equal("Acme Studio", apps[0].DisplayName);
        Assert.Equal(InstallerFramework.InnoSetup, apps[0].Framework);
        Assert.Equal(102400L * 1024L, apps[0].EstimatedSizeBytes);
    }

    [Fact]
    public void LeftoverScanner_ScoresSafeReviewAndProtectedCorrectly()
    {
        var fs = new MockFileSystem();
        fs.Directories.Add(@"C:\Program Files");
        fs.Directories.Add(@"C:\Program Files\Acme Studio");
        fs.Files[@"C:\Program Files\Acme Studio\app.exe"] = "exe";
        fs.Directories.Add(@"C:\Users\TestUser\AppData\Roaming");
        fs.Directories.Add(@"C:\Users\TestUser\AppData\Roaming\Acme Corp");
        fs.Directories.Add(@"C:\Users\TestUser\Desktop");
        fs.Files[@"C:\Users\TestUser\Desktop\Acme.lnk"] = "lnk";
        fs.Shortcuts[@"C:\Users\TestUser\Desktop\Acme.lnk"] = @"C:\Program Files\Acme Studio\app.exe";

        var reg = new MockRegistryStore();
        reg.AddKey(RegistryHiveKind.CurrentUser, @"SOFTWARE\Acme Studio", new() { ["Theme"] = "Dark" });

        var svc = new MockServiceInspector();
        svc.Services.Add(new ServiceEntry("AcmeSvc", "Acme Service", @"C:\Program Files\Acme Studio\svc.exe", "Running"));

        var tasks = new MockScheduledTaskInspector();
        tasks.Tasks.Add(new ScheduledTaskEntry(@"\AcmeUpdater", "AcmeUpdater", [@"C:\Program Files\Acme Studio\updater.exe"]));

        var targetApp = new InstalledApp
        {
            Id = "app-1",
            DisplayName = "Acme Studio",
            Publisher = "Acme Corp",
            InstallLocation = @"C:\Program Files\Acme Studio"
        };
        var siblingApp = new InstalledApp
        {
            Id = "app-2",
            DisplayName = "Acme Cloud",
            Publisher = "Acme Corp"
        };

        var scanner = new LeftoverScanner(fs, reg, svc, tasks, new SafetyGuard(new MockSignatureVerifier(), fs));
        var leftovers = scanner.Scan(targetApp, [targetApp, siblingApp]);

        Assert.Contains(leftovers, l => l.Kind == LeftoverKind.Directory && l.TargetPath == @"C:\Program Files\Acme Studio" && l.Risk == RiskTier.Safe);
        Assert.Contains(leftovers, l => l.Kind == LeftoverKind.Shortcut && l.Risk == RiskTier.Safe);
        Assert.Contains(leftovers, l => l.Kind == LeftoverKind.WindowsService && l.TargetPath == "AcmeSvc" && l.Risk == RiskTier.Safe);
        Assert.Contains(leftovers, l => l.Kind == LeftoverKind.ScheduledTask && l.TargetPath == @"\AcmeUpdater" && l.Risk == RiskTier.Safe);
        Assert.Contains(leftovers, l => l.Kind == LeftoverKind.RegistryKey && l.TargetPath == @"HKCU\SOFTWARE\Acme Studio" && l.Risk == RiskTier.Safe);
        // Shared publisher folder must NOT be marked Safe!
        Assert.Contains(leftovers, l => l.TargetPath == @"C:\Users\TestUser\AppData\Roaming\Acme Corp" && l.Risk != RiskTier.Safe);
    }

    [Fact]
    public void RollbackEngine_QuarantinesBacksUpRegistryAndRestoresOnUndo()
    {
        var fs = new MockFileSystem();
        var reg = new MockRegistryStore();
        var svc = new MockServiceInspector();
        var tasks = new MockScheduledTaskInspector();
        var rp = new MockRestorePointProvider();
        var safety = new SafetyGuard(new MockSignatureVerifier(), fs);

        var file = @"C:\Program Files\Acme Studio\config.ini";
        fs.Files[file] = "setting=1";
        reg.AddKey(RegistryHiveKind.CurrentUser, @"SOFTWARE\Acme Studio", new() { ["Key"] = "Val" });

        var engine = new RollbackEngine(fs, reg, svc, tasks, rp, safety, @"C:\ZeroTraceTestQuarantine");
        var app = new InstalledApp { Id = "app-1", DisplayName = "Acme Studio" };

        var items = new[]
        {
            new LeftoverItem { Id = "1", Kind = LeftoverKind.File, TargetPath = file, ConfidenceScore = 95, Risk = RiskTier.Safe, Reason = "Test" },
            new LeftoverItem { Id = "2", Kind = LeftoverKind.RegistryKey, TargetPath = @"HKCU\SOFTWARE\Acme Studio", ConfidenceScore = 90, Risk = RiskTier.Safe, Reason = "Test" },
            // Attempt to sneak a protected OS path past the UI -> must be blocked server-side!
            new LeftoverItem { Id = "3", Kind = LeftoverKind.File, TargetPath = @"C:\Windows\System32\kernel32.dll", ConfidenceScore = 99, Risk = RiskTier.Safe, Reason = "Malicious test" }
        };

        var tx = engine.ExecuteCleanup(app, items, createRestorePoint: true);

        Assert.Single(rp.CreatedDescriptions);
        Assert.False(fs.FileExists(file));
        Assert.False(reg.KeyExists(RegistryHiveKind.CurrentUser, @"SOFTWARE\Acme Studio"));
        Assert.NotNull(tx.RegistryBackupFile);
        Assert.Contains(tx.Errors, e => e.Contains("Blocked protected item"));

        // Now perform One-Click Undo
        var restored = engine.RestoreTransaction(tx.TransactionId);
        Assert.Equal(TransactionStatus.Restored, restored.Status);
        Assert.True(fs.FileExists(file));
        Assert.Single(reg.ImportedRegFiles);
    }
}
