using Nulvix.Core.Models;
using Nulvix.Core.SystemHygiene;
using Xunit;

namespace Nulvix.Tests;

public class HunterModeRegressionTests
{
    private static List<InstalledApp> SampleApps() =>
    [
        new InstalledApp
        {
            Id = "MsiProduct:{11112222-3333-4444-5555-666677778888}",
            DisplayName = "FxSound",
            Publisher = "FxSound LLC",
            Version = "1.1.22",
            Source = AppSource.MsiProduct,
            Framework = InstallerFramework.Msi,
            InstallLocation = @"C:\Program Files\FxSound LLC\FxSound",
            DisplayIcon = @"C:\Windows\Installer\{11112222-3333-4444-5555-666677778888}\icon.ico",
            UninstallString = @"MsiExec.exe /I{11112222-3333-4444-5555-666677778888}"
        },
        new InstalledApp
        {
            Id = "Win32Registry64:ZeroTrace",
            DisplayName = "ZeroTrace Uninstaller",
            Publisher = "ZeroTrace",
            Version = "1.0.0",
            Source = AppSource.Win32Registry64,
            Framework = InstallerFramework.InnoSetup,
            InstallLocation = @"C:\Program Files\ZeroTrace Uninstaller"
        }
    ];

    [Fact]
    public void ExplorerExe_NeverFalselyMatchesMsiOrThirdPartyAppThroughWindowsFolder()
    {
        var apps = SampleApps();

        var matchExplorer = HunterTargetResolver.MatchProcessToInstalledApp(
            executablePath: @"C:\Windows\Explorer.EXE",
            processName: "explorer",
            publisher: "Microsoft Corporation",
            installedApps: apps);

        Assert.Null(matchExplorer);

        var matchNotepad = HunterTargetResolver.MatchProcessToInstalledApp(
            executablePath: @"C:\Windows\System32\notepad.exe",
            processName: "notepad",
            publisher: "Microsoft Corporation",
            installedApps: apps);

        Assert.Null(matchNotepad);
    }

    [Fact]
    public void MatchShortcutOrFileToInstalledApp_ResolvesZeroTraceByTargetPathAndByShortcutLabel()
    {
        var apps = SampleApps();

        var byExe = HunterTargetResolver.MatchShortcutOrFileToInstalledApp(
            targetPath: @"C:\Program Files\ZeroTrace Uninstaller\ZeroTrace.exe",
            shortcutDisplayName: "ZeroTrace Uninstaller",
            publisher: "ZeroTrace",
            installedApps: apps);

        Assert.NotNull(byExe);
        Assert.Equal("Win32Registry64:ZeroTrace", byExe!.Id);

        // Even when .lnk target isn't found on disk, display label resolves cleanly
        var byLabel = HunterTargetResolver.MatchShortcutOrFileToInstalledApp(
            targetPath: null,
            shortcutDisplayName: "ZeroTrace Uninstaller",
            publisher: null,
            installedApps: apps);

        Assert.NotNull(byLabel);
        Assert.Equal("FxSound", apps[0].DisplayName);
        Assert.Equal("ZeroTrace Uninstaller", byLabel!.DisplayName);
    }

    [Fact]
    public void GenericSystemDirectories_AreRejectedAsInstallLocations()
    {
        Assert.True(HunterTargetResolver.IsGenericSystemDirectory(@"C:\Windows"));
        Assert.True(HunterTargetResolver.IsGenericSystemDirectory(@"C:\Windows\System32"));
        Assert.True(HunterTargetResolver.IsGenericSystemDirectory(@"C:\Program Files"));
        Assert.True(HunterTargetResolver.IsGenericSystemDirectory(@"C:\"));
        Assert.False(HunterTargetResolver.IsGenericSystemDirectory(@"C:\Program Files\ZeroTrace Uninstaller"));
    }

    [Fact]
    public void ResolveDesktopShortcutFile_FindsLnkAndUrlShortcutsInDesktopDirs()
    {
        var tempDesktop = Path.Combine(Path.GetTempPath(), "nulvix-desktop-test-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(tempDesktop);
        try
        {
            var lnk = Path.Combine(tempDesktop, "ZeroTrace Uninstaller.lnk");
            var url = Path.Combine(tempDesktop, "Nulvix Web.url");
            File.WriteAllText(lnk, "placeholder");
            File.WriteAllText(url, "[InternetShortcut]\nURL=https://nulvix.vercel.app\n");

            Assert.Equal(lnk, HunterTargetResolver.ResolveDesktopShortcutFile("ZeroTrace Uninstaller", [tempDesktop]));
            Assert.Equal(url, HunterTargetResolver.ResolveDesktopShortcutFile("Nulvix Web", [tempDesktop]));
            Assert.Equal("https://nulvix.vercel.app", HunterTargetResolver.ResolveShortcutTarget(url));
            Assert.Null(HunterTargetResolver.ResolveDesktopShortcutFile("Missing App", [tempDesktop]));
        }
        finally
        {
            Directory.Delete(tempDesktop, recursive: true);
        }
    }
}
