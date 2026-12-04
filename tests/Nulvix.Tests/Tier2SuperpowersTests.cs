using System.Text.Json;
using Xunit;
using Nulvix.Core.Cli;
using Nulvix.Core.Debloat;
using Nulvix.Core.Discovery;
using Nulvix.Core.Installers;
using Nulvix.Core.Models;

namespace Nulvix.Tests;

public class Tier2SuperpowersTests
{
    [Fact]
    public void UnifiedPackageEnumerator_ParsesSteamEpicScoopChocoAndPortable()
    {
        var tempRoot = Path.Combine(Path.GetTempPath(), $"nulvix-tier2-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempRoot);

        try
        {
            // 1. Steam
            var steamRoot = Path.Combine(tempRoot, "Steam");
            var steamApps = Path.Combine(steamRoot, "steamapps");
            var gameDir = Path.Combine(steamApps, "common", "Counter-Strike Global Offensive");
            Directory.CreateDirectory(gameDir);
            File.WriteAllText(Path.Combine(steamApps, "libraryfolders.vdf"), $$"""
            "libraryfolders"
            {
                "0"
                {
                    "path" "{{steamRoot.Replace("\\", "\\\\")}}"
                }
            }
            """);
            File.WriteAllText(Path.Combine(steamApps, "appmanifest_730.acf"), """
            "AppState"
            {
                "appid" "730"
                "name" "Counter-Strike 2"
                "installdir" "Counter-Strike Global Offensive"
                "SizeOnDisk" "34800000000"
                "buildid" "16492014"
            }
            """);

            // 2. Epic
            var epicDir = Path.Combine(tempRoot, "EpicManifests");
            Directory.CreateDirectory(epicDir);
            File.WriteAllText(Path.Combine(epicDir, "Fortnite.item"), """
            {
              "DisplayName": "Fortnite",
              "CatalogItemId": "fn-catalog-1",
              "AppName": "Fortnite",
              "AppVersionString": "31.10",
              "InstallLocation": "C:\\Games\\Fortnite",
              "InstallSize": 62000000000
            }
            """);

            // 3. Scoop
            var scoopApps = Path.Combine(tempRoot, "ScoopApps");
            var rgCurrent = Path.Combine(scoopApps, "ripgrep", "current");
            Directory.CreateDirectory(rgCurrent);
            File.WriteAllText(Path.Combine(rgCurrent, "manifest.json"), """
            { "version": "14.1.1", "description": "Fast search tool" }
            """);
            File.WriteAllText(Path.Combine(rgCurrent, "rg.exe"), "MZ");

            // 4. Chocolatey
            var chocoLib = Path.Combine(tempRoot, "ChocoLib");
            var chocoPkg = Path.Combine(chocoLib, "7zip");
            Directory.CreateDirectory(chocoPkg);
            File.WriteAllText(Path.Combine(chocoPkg, "7zip.nuspec"), """
            <?xml version="1.0" encoding="utf-8"?>
            <package xmlns="http://schemas.microsoft.com/packaging/2015/06/nuspec.xsd">
              <metadata>
                <id>7zip</id>
                <version>24.08</version>
                <title>7-Zip</title>
                <authors>Igor Pavlov</authors>
              </metadata>
            </package>
            """);

            // 5. Portable
            var portableRoot = Path.Combine(tempRoot, "PortableApps");
            var wizDir = Path.Combine(portableRoot, "WizTree");
            Directory.CreateDirectory(wizDir);
            File.WriteAllText(Path.Combine(wizDir, "WizTree64.exe"), "MZ");

            var enumerator = new UnifiedPackageEnumerator();

            var steam = enumerator.EnumerateSteamGames(steamRoot);
            Assert.Single(steam);
            Assert.Equal("Counter-Strike 2", steam[0].DisplayName);
            Assert.Equal(AppSource.Steam, steam[0].Source);
            Assert.Equal("steam://uninstall/730", steam[0].UninstallString);

            var epic = enumerator.EnumerateEpicGames(epicDir);
            Assert.Single(epic);
            Assert.Equal(AppSource.EpicGames, epic[0].Source);
            Assert.Equal(62000000000, epic[0].EstimatedSizeBytes);

            var scoop = enumerator.EnumerateScoopApps(scoopApps);
            Assert.Single(scoop);
            Assert.Equal(AppSource.Scoop, scoop[0].Source);
            Assert.True(scoop[0].SupportsSilentUninstall);
            Assert.Equal("14.1.1", scoop[0].Version);

            var choco = enumerator.EnumerateChocolateyApps(chocoLib);
            Assert.Single(choco);
            Assert.Equal(AppSource.Chocolatey, choco[0].Source);
            Assert.Equal("choco uninstall 7zip -y", choco[0].UninstallString);

            var portable = enumerator.EnumeratePortableApps(new HashSet<string>(), [portableRoot]);
            Assert.Single(portable);
            Assert.Equal(AppSource.Portable, portable[0].Source);
            Assert.Equal("WizTree", portable[0].DisplayName);

            var steamCmd = InstallerDetector.BuildCommand(steam[0], silent: true);
            Assert.NotNull(steamCmd);
            Assert.Equal("cmd.exe", steamCmd!.FileName);
            Assert.Contains("steam://uninstall/730", steamCmd.Arguments);
        }
        finally
        {
            if (Directory.Exists(tempRoot))
                Directory.Delete(tempRoot, recursive: true);
        }
    }

    [Fact]
    public void WindowsDebloatPresetService_MatchesBloatwareAndProtectsCoreOs()
    {
        var installed = new List<InstalledApp>
        {
            new()
            {
                Id = "Appx:Clipchamp.Clipchamp",
                DisplayName = "Microsoft Clipchamp",
                Source = AppSource.AppxUwp,
                Framework = InstallerFramework.Appx,
                PackageFullName = "Clipchamp.Clipchamp_3.1.0_x64__yxz"
            },
            new()
            {
                Id = "Appx:Microsoft.WindowsStore",
                DisplayName = "Microsoft Store",
                Source = AppSource.AppxUwp,
                Framework = InstallerFramework.Appx,
                PackageFamilyName = "Microsoft.WindowsStore_8wekyb3d8bbwe"
            }
        };

        var svc = new WindowsDebloatPresetService();
        var presets = svc.EvaluatePresets(installed);

        Assert.Contains(presets, p => p.Id == "clipchamp" && p.IsInstalled && p.MatchedApp?.Id == "Appx:Clipchamp.Clipchamp");
        Assert.DoesNotContain(presets, p => p.MatchedApp?.Id == "Appx:Microsoft.WindowsStore");
    }

    [Fact]
    public void NulvixCliParser_ParsesFlagsAndFormatsJsonCsvWingetExports()
    {
        var help = NulvixCliParser.Parse(["--help"]);
        Assert.Equal(NulvixCliCommand.Help, help.Command);

        var uninstall = NulvixCliParser.Parse(["--uninstall", "McAfee*", "--silent", "--clean-safe", "--json"]);
        Assert.Equal(NulvixCliCommand.Uninstall, uninstall.Command);
        Assert.Equal("McAfee*", uninstall.Pattern);
        Assert.True(uninstall.Silent);
        Assert.True(uninstall.CleanSafe);
        Assert.True(uninstall.JsonOutput);

        Assert.True(NulvixCliParser.MatchesWildcard("McAfee LiveSafe", "McAfee*"));
        Assert.False(NulvixCliParser.MatchesWildcard("Visual Studio Code", "McAfee*"));

        var sampleApps = new List<InstalledApp>
        {
            new()
            {
                Id = "Win32:VSCode",
                DisplayName = "Visual Studio, Code",
                Publisher = "Microsoft Corporation",
                Version = "1.89.1",
                Source = AppSource.Win32UserRegistry,
                Framework = InstallerFramework.InnoSetup,
                WingetId = "Microsoft.VisualStudioCode",
                EstimatedSizeBytes = 392_000_000
            }
        };

        var csv = NulvixCliParser.FormatAppExport(sampleApps, "csv");
        Assert.Contains("\"Visual Studio, Code\"", csv);

        var json = NulvixCliParser.FormatAppExport(sampleApps, "json");
        using var jsonDoc = JsonDocument.Parse(json);
        Assert.Equal("Win32:VSCode", jsonDoc.RootElement[0].GetProperty("id").GetString());

        var winget = NulvixCliParser.FormatAppExport(sampleApps, "winget");
        Assert.Contains("Microsoft.VisualStudioCode", winget);
    }
}
