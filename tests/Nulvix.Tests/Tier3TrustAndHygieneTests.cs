using Xunit;
using Nulvix.Core.Hygiene;
using Nulvix.Core.Models;
using Nulvix.Core.Platform;
using Nulvix.Core.Safety;
using Nulvix.Core.Security;
using Nulvix.Core.SystemHygiene;

namespace Nulvix.Tests;

public class Tier3TrustAndHygieneTests
{
    [Fact]
    public void BinaryTrustInspector_DetectsMissingUnsignedAndSignedBinaries()
    {
        var tempDir = Path.Combine(Path.GetTempPath(), $"nulvix-trust-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempDir);

        try
        {
            var unsignedExe = Path.Combine(tempDir, "MyTool.exe");
            File.WriteAllText(unsignedExe, "MZ-DUMMY-UNSIGNED");

            var unsignedApp = new InstalledApp
            {
                Id = "Portable:MyTool",
                DisplayName = "MyTool",
                Source = AppSource.Portable,
                InstallLocation = tempDir
            };
            var unsignedInfo = BinaryTrustInspector.InspectApp(unsignedApp);
            Assert.Equal(BinaryTrustStatus.Unsigned, unsignedInfo.Status);
            Assert.NotNull(unsignedInfo.Sha256);
            Assert.Equal(64, unsignedInfo.Sha256!.Length);

            var missingApp = new InstalledApp
            {
                Id = "Win32:Missing",
                DisplayName = "MissingApp",
                Source = AppSource.Win32Registry64,
                DisplayIcon = Path.Combine(tempDir, "gone.exe")
            };
            var missingInfo = BinaryTrustInspector.InspectApp(missingApp);
            Assert.Equal(BinaryTrustStatus.MissingBinary, missingInfo.Status);

            var signedExe = new[]
            {
                Environment.ProcessPath,
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "dotnet", "dotnet.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Git", "cmd", "git.exe")
            }.FirstOrDefault(p => !string.IsNullOrWhiteSpace(p) && File.Exists(p) && p!.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) && !p.Contains("testhost", StringComparison.OrdinalIgnoreCase));

            if (signedExe is not null)
            {
                var signedApp = new InstalledApp
                {
                    Id = "Win32:Dotnet",
                    DisplayName = ".NET Runtime Host",
                    Source = AppSource.Win32Registry64,
                    DisplayIcon = signedExe
                };
                var signedInfo = BinaryTrustInspector.InspectApp(signedApp);
                Assert.Equal(BinaryTrustStatus.VerifiedSigned, signedInfo.Status);
                Assert.False(string.IsNullOrWhiteSpace(signedInfo.SignerSubject));
                Assert.NotNull(signedInfo.Sha256);
            }
        }
        finally
        {
            if (Directory.Exists(tempDir))
                Directory.Delete(tempDir, recursive: true);
        }
    }

    [Fact]
    public void SafeHygieneScanner_DetectsStaleTempOver7DaysAndEmptyFolders_SkipsFreshTemp()
    {
        var tempRoot = Path.Combine(Path.GetTempPath(), $"nulvix-hygiene-{Guid.NewGuid():N}");
        var fakeTempDir = Path.Combine(tempRoot, "Temp");
        var fakeAppDataDir = Path.Combine(tempRoot, "LocalAppData");
        var fakeEmptyDir = Path.Combine(fakeAppDataDir, "OldVendorLeftover");
        var fakeNonEmptyDir = Path.Combine(fakeAppDataDir, "ActiveVendor");
        Directory.CreateDirectory(fakeTempDir);
        Directory.CreateDirectory(fakeEmptyDir);
        Directory.CreateDirectory(fakeNonEmptyDir);

        try
        {
            var staleFile = Path.Combine(fakeTempDir, "old-setup-cache.tmp");
            File.WriteAllText(staleFile, "stale data");
            File.SetLastWriteTimeUtc(staleFile, DateTime.UtcNow.AddDays(-12));

            var freshFile = Path.Combine(fakeTempDir, "active-download.tmp");
            File.WriteAllText(freshFile, "fresh data");
            File.SetLastWriteTimeUtc(freshFile, DateTime.UtcNow.AddHours(-2));

            File.WriteAllText(Path.Combine(fakeNonEmptyDir, "settings.json"), "{}");

            var safety = new SafetyGuard(new WindowsSignatureVerifier(), new WindowsFileSystem());
            var scanner = new SafeHygieneScanner(safety);
            var items = scanner.Scan(
                tempDirOverride: fakeTempDir,
                shortcutRootsOverride: [],
                emptyFolderRootsOverride: [fakeAppDataDir]);

            Assert.Contains(items, i => i.Kind == SafeHygieneKind.StaleTempFile && i.TargetPath == staleFile);
            Assert.DoesNotContain(items, i => i.TargetPath == freshFile);
            Assert.Contains(items, i => i.Kind == SafeHygieneKind.EmptyFolder && i.TargetPath == fakeEmptyDir);
            Assert.DoesNotContain(items, i => i.TargetPath == fakeNonEmptyDir);
        }
        finally
        {
            if (Directory.Exists(tempRoot))
                Directory.Delete(tempRoot, recursive: true);
        }
    }

    [Fact]
    public void ShellIntegrationService_TogglesIsolatedTestRegistryHiveCleanly()
    {
        var testPrefix = $@"Software\NulvixTest_{Guid.NewGuid():N}\Classes";
        var svc = new ShellIntegrationService(testPrefix);

        try
        {
            Assert.False(svc.GetStatus(@"C:\Program Files\Nulvix\Nulvix.exe").IsEnabled);

            var enabled = svc.SetEnabled(true, @"C:\Program Files\Nulvix\Nulvix.exe");
            Assert.True(enabled.IsEnabled);
            Assert.Null(enabled.Error);

            var disabled = svc.SetEnabled(false, @"C:\Program Files\Nulvix\Nulvix.exe");
            Assert.False(disabled.IsEnabled);
        }
        finally
        {
            Microsoft.Win32.Registry.CurrentUser.DeleteSubKeyTree(
                testPrefix[..testPrefix.LastIndexOf('\\')],
                throwOnMissingSubKey: false);
        }
    }
}
