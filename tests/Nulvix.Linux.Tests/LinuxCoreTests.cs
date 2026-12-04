using Nulvix.Linux.Core.Cli;
using Nulvix.Linux.Core.Discovery;
using Nulvix.Linux.Core.Distro;
using Nulvix.Linux.Core.Models;
using Nulvix.Linux.Core.Quarantine;
using Nulvix.Linux.Core.Residuals;
using Nulvix.Linux.Core.System;
using Nulvix.Linux.Core.Uninstall;
using Xunit;

namespace Nulvix.Linux.Tests;

public class LinuxCoreTests
{
    [Theory]
    [InlineData("ID=ubuntu\nID_LIKE=debian\nPRETTY_NAME=\"Ubuntu 24.04 LTS\"\nVERSION_ID=\"24.04\"", "ubuntu", LinuxDistroFamily.Debian)]
    [InlineData("ID=linuxmint\nID_LIKE=\"ubuntu debian\"\nPRETTY_NAME=\"Linux Mint 22\"\nVERSION_ID=\"22\"", "linuxmint", LinuxDistroFamily.Debian)]
    [InlineData("ID=debian\nPRETTY_NAME=\"Debian GNU/Linux 12 (bookworm)\"\nVERSION_ID=\"12\"", "debian", LinuxDistroFamily.Debian)]
    [InlineData("ID=\"rocky\"\nID_LIKE=\"rhel centos fedora\"\nPRETTY_NAME=\"Rocky Linux 9.4 (Blue Onyx)\"\nVERSION_ID=\"9.4\"", "rocky", LinuxDistroFamily.Rhel)]
    [InlineData("ID=\"rhel\"\nID_LIKE=\"fedora\"\nPRETTY_NAME=\"Red Hat Enterprise Linux 9.4\"\nVERSION_ID=\"9.4\"", "rhel", LinuxDistroFamily.Rhel)]
    [InlineData("ID=fedora\nPRETTY_NAME=\"Fedora Linux 41\"\nVERSION_ID=\"41\"", "fedora", LinuxDistroFamily.Rhel)]
    public void ParseOsRelease_ClassifiesDebianAndRhelDistrosAccurately(
        string osReleaseContent,
        string expectedId,
        LinuxDistroFamily expectedFamily)
    {
        var info = LinuxDistroDetector.ParseOsRelease(osReleaseContent);
        Assert.Equal(expectedId, info.Id);
        Assert.Equal(expectedFamily, info.Family);
    }

    [Fact]
    public void PackageParsers_ParseDpkgRpmFlatpakSnapCorrectly()
    {
        var dpkg = """
            vlc	3.0.20-3	14200	VideoLAN Team <vlc@videolan.org>	install ok installed
            removed-pkg	1.0.0	500	Someone	deinstall ok config-files
            """;
        var aptApps = LinuxPackageEnumerator.ParseDpkgOutput(dpkg);
        Assert.Single(aptApps);
        Assert.Equal("vlc", aptApps[0].Name);
        Assert.Equal(14200L * 1024L, aptApps[0].EstimatedSizeBytes);
        Assert.Equal("VideoLAN Team", aptApps[0].Publisher);
        Assert.Equal(LinuxPackageSource.Apt, aptApps[0].Source);

        var rpm = """
            htop	3.3.0-1.el9	384512	EPEL Project	1710000000
            """;
        var rpmApps = LinuxPackageEnumerator.ParseRpmOutput(rpm);
        Assert.Single(rpmApps);
        Assert.Equal("htop", rpmApps[0].Name);
        Assert.Equal(LinuxPackageSource.Rpm, rpmApps[0].Source);
        Assert.Equal(384512L, rpmApps[0].EstimatedSizeBytes);

        var flatpak = "com.spotify.Client\tSpotify\t1.2.40\tflathub\t420.5 MB\n";
        var flatpakApps = LinuxPackageEnumerator.ParseFlatpakOutput(flatpak);
        Assert.Single(flatpakApps);
        Assert.Equal("Spotify", flatpakApps[0].Name);
        Assert.Equal("flatpak:com.spotify.Client", flatpakApps[0].Id);
        Assert.True(flatpakApps[0].EstimatedSizeBytes > 400_000_000L);

        var snap = """
            Name               Version    Rev    Tracking       Publisher     Notes
            firefox            130.0-1    4848   latest/stable  mozilla✓      -
            """;
        var snapApps = LinuxPackageEnumerator.ParseSnapOutput(snap);
        Assert.Single(snapApps);
        Assert.Equal("firefox", snapApps[0].Name);
        Assert.Equal(LinuxPackageSource.Snap, snapApps[0].Source);
    }

    [Fact]
    public void ScanAppImages_FindsAppImageFilesInSandbox()
    {
        var tempRoot = CreateTempDirectory();
        try
        {
            var appImg = Path.Combine(tempRoot, "Obsidian-1.7.AppImage");
            File.WriteAllText(appImg, "fake-appimage-binary");

            var found = LinuxPackageEnumerator.ScanAppImages([tempRoot]);
            Assert.Single(found);
            Assert.Equal("Obsidian-1.7", found[0].Name);
            Assert.Equal(LinuxPackageSource.AppImage, found[0].Source);
        }
        finally
        {
            Directory.Delete(tempRoot, recursive: true);
        }
    }

    [Theory]
    [InlineData("vlc", true)]
    [InlineData("com.spotify.Client", true)]
    [InlineData("g++", true)]
    [InlineData("python3.12", true)]
    [InlineData("vlc; rm -rf /", false)]
    [InlineData("$(whoami)", false)]
    [InlineData("../etc/passwd", false)]
    [InlineData("", false)]
    public void IsValidPackageName_BlocksInjectionAndTraversal(string name, bool expectedValid)
    {
        Assert.Equal(expectedValid, LinuxUninstallEngine.IsValidPackageName(name));
    }

    [Fact]
    public async Task BuildUninstallCommandAndDryRun_ProduceExpectedCommandsWithoutMutatingSystem()
    {
        var (_, aptArgs) = LinuxUninstallEngine.BuildUninstallCommand("vlc", LinuxPackageSource.Apt, useElevation: true, preferPkexec: false);
        Assert.Equal(["apt-get", "purge", "-y", "--auto-remove", "vlc"], aptArgs);

        var (dnfCmd, dnfArgs) = LinuxUninstallEngine.BuildUninstallCommand("htop", LinuxPackageSource.Rpm, useElevation: false, preferPkexec: false, preferDnf: true);
        Assert.Equal("dnf", dnfCmd);
        Assert.Equal(["remove", "-y", "htop"], dnfArgs);

        var (fpCmd, fpArgs) = LinuxUninstallEngine.BuildUninstallCommand("com.spotify.Client", LinuxPackageSource.Flatpak, useElevation: false, preferPkexec: false);
        Assert.Equal("flatpak", fpCmd);
        Assert.Equal(["uninstall", "-y", "--delete-data", "com.spotify.Client"], fpArgs);

        var dryRunResult = await LinuxUninstallEngine.UninstallAsync(
            "vlc",
            sourceOverride: LinuxPackageSource.Apt,
            purgeLeftovers: false,
            dryRun: true);
        Assert.True(dryRunResult.Success);
        Assert.True(dryRunResult.DryRun);
        Assert.Contains("apt-get purge -y --auto-remove vlc", dryRunResult.CommandPreview);
    }

    [Fact]
    public void ResidualScanner_ProtectsCriticalDirsAndFindsAppLeftovers()
    {
        var sandboxHome = CreateTempDirectory();
        try
        {
            Assert.True(LinuxResidualScanner.IsProtectedPath("/", sandboxHome));
            Assert.True(LinuxResidualScanner.IsProtectedPath("/etc", sandboxHome));
            Assert.True(LinuxResidualScanner.IsProtectedPath(sandboxHome, sandboxHome));
            Assert.True(LinuxResidualScanner.IsProtectedPath(Path.Combine(sandboxHome, ".config"), sandboxHome));
            Assert.True(LinuxResidualScanner.IsProtectedPath(Path.Combine(sandboxHome, ".ssh", "id_ed25519"), sandboxHome));

            var configAppDir = Path.Combine(sandboxHome, ".config", "vlc");
            var cacheAppDir = Path.Combine(sandboxHome, ".cache", "vlc");
            var desktopFile = Path.Combine(sandboxHome, ".local", "share", "applications", "vlc.desktop");
            Directory.CreateDirectory(configAppDir);
            Directory.CreateDirectory(cacheAppDir);
            Directory.CreateDirectory(Path.GetDirectoryName(desktopFile)!);
            File.WriteAllText(Path.Combine(configAppDir, "vlcrc"), "test=1");
            File.WriteAllText(Path.Combine(cacheAppDir, "cache.bin"), "123456");
            File.WriteAllText(desktopFile, "[Desktop Entry]\nName=VLC\nExec=vlc\n");

            var leftovers = LinuxResidualScanner.ScanForApp("vlc", homeOverride: sandboxHome, systemRootsOverride: Array.Empty<string>());
            Assert.Equal(3, leftovers.Count);
            Assert.Contains(leftovers, l => l.Path == configAppDir && l.Confidence == "High");
            Assert.Contains(leftovers, l => l.Path == cacheAppDir);
            Assert.Contains(leftovers, l => l.Path == desktopFile);
        }
        finally
        {
            Directory.Delete(sandboxHome, recursive: true);
        }
    }

    [Fact]
    public async Task QuarantineService_QuarantinesAndRestoresFilesAndDirectories()
    {
        var sandboxHome = CreateTempDirectory();
        var quarantineRoot = Path.Combine(sandboxHome, ".local", "share", "nulvix", "quarantine");
        try
        {
            var appDir = Path.Combine(sandboxHome, ".config", "sampleapp");
            Directory.CreateDirectory(appDir);
            var cfgFile = Path.Combine(appDir, "settings.json");
            File.WriteAllText(cfgFile, "{\"theme\":\"dark\"}");

            var batch = await LinuxQuarantineService.QuarantinePathsAsync(
                "sampleapp",
                [appDir],
                quarantineRootOverride: quarantineRoot,
                homeOverride: sandboxHome);

            Assert.Single(batch.Entries);
            Assert.False(Directory.Exists(appDir));

            var listed = LinuxQuarantineService.ListBatches(quarantineRoot, sandboxHome);
            Assert.Single(listed);
            Assert.Equal(batch.BatchId, listed[0].BatchId);

            var restore = await LinuxQuarantineService.RestoreBatchAsync(batch.BatchId, quarantineRoot, sandboxHome);
            Assert.True(restore.Success);
            Assert.Equal(1, restore.RestoredCount);
            Assert.True(File.Exists(cfgFile));
            Assert.Equal("{\"theme\":\"dark\"}", File.ReadAllText(cfgFile));
        }
        finally
        {
            Directory.Delete(sandboxHome, recursive: true);
        }
    }

    [Fact]
    public void StartupManagerAndBrowserScanner_ParseMockedLinuxArtifacts()
    {
        var sandboxHome = CreateTempDirectory();
        try
        {
            var desktop = """
                [Desktop Entry]
                Type=Application
                Name=Nextcloud Desktop
                Exec=/usr/bin/nextcloud --background
                X-GNOME-Autostart-enabled=true
                """;
            var parsedDesktop = LinuxStartupManager.ParseDesktopAutostart("/home/u/.config/autostart/nextcloud.desktop", desktop);
            Assert.NotNull(parsedDesktop);
            Assert.True(parsedDesktop!.Enabled);
            Assert.Equal("Nextcloud Desktop", parsedDesktop.Name);

            var units = """
                docker.service                             enabled         enabled
                cups.service                               disabled        enabled
                """;
            var parsedUnits = LinuxStartupManager.ParseSystemdUnitFiles(units, isUserScope: false);
            Assert.Equal(2, parsedUnits.Count);
            Assert.True(parsedUnits[0].Enabled);
            Assert.False(parsedUnits[1].Enabled);

            var chromeExtDir = Path.Combine(sandboxHome, ".config", "google-chrome", "Default", "Extensions", "cjpalhdlnbpafiamejdnhcphjbkeiagm", "1.60.0_0");
            Directory.CreateDirectory(chromeExtDir);
            File.WriteAllText(Path.Combine(chromeExtDir, "manifest.json"), """{"name":"uBlock Origin","version":"1.60.0"}""");

            var fxProfile = Path.Combine(sandboxHome, ".mozilla", "firefox", "abc.default-release");
            Directory.CreateDirectory(fxProfile);
            File.WriteAllText(Path.Combine(fxProfile, "extensions.json"), """
                {"addons":[{"id":"uBlock0@rayhill.net","type":"extension","version":"1.60.0","defaultLocale":{"name":"uBlock Origin"}}]}
                """);

            var extensions = LinuxBrowserExtensionScanner.ScanAll(sandboxHome);
            Assert.Equal(2, extensions.Count);
            Assert.Contains(extensions, e => e.Browser == "Google Chrome" && e.Name == "uBlock Origin");
            Assert.Contains(extensions, e => e.Browser == "Firefox" && e.ExtensionId == "uBlock0@rayhill.net");
        }
        finally
        {
            Directory.Delete(sandboxHome, recursive: true);
        }
    }

    [Fact]
    public void CliParser_ParsesFlagsAndRejectsUnknownFlags()
    {
        var listSpec = LinuxCliParser.Parse(["--list", "--source=rpm", "--filter=vim", "--json"]);
        Assert.Null(listSpec.ParseError);
        Assert.Equal("list", listSpec.Command);
        Assert.Equal(LinuxPackageSource.Rpm, listSpec.SourceFilter);
        Assert.Equal("vim", listSpec.FilterText);
        Assert.True(listSpec.JsonOutput);

        var uninstSpec = LinuxCliParser.Parse(["--uninstall", "vlc", "--purge-leftovers", "--dry-run", "--sudo"]);
        Assert.Null(uninstSpec.ParseError);
        Assert.Equal("uninstall", uninstSpec.Command);
        Assert.Equal("vlc", uninstSpec.TargetArgument);
        Assert.True(uninstSpec.PurgeLeftovers);
        Assert.True(uninstSpec.DryRun);
        Assert.True(uninstSpec.UseElevation);

        var errSpec = LinuxCliParser.Parse(["--bogus-flag"]);
        Assert.NotNull(errSpec.ParseError);
    }

    private static string CreateTempDirectory()
    {
        var dir = Path.Combine(Path.GetTempPath(), "nulvix-linux-test-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(dir);
        return dir;
    }
}
