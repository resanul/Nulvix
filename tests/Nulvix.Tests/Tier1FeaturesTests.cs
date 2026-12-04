using Nulvix.Core.Models;
using Nulvix.Core.Scanner;
using Nulvix.Core.SystemHygiene;
using Xunit;

namespace Nulvix.Tests;

public class Tier1FeaturesTests
{
    [Theory]
    [InlineData("\"C:\\Program Files\\App\\app.exe\" --minimized", @"C:\Program Files\App\app.exe")]
    [InlineData(@"C:\Tools\MyApp.exe /silent", @"C:\Tools\MyApp.exe")]
    [InlineData("", null)]
    public void ExtractExecutablePath_ParsesQuotedAndUnquotedCommands(string command, string? expected)
    {
        var actual = StartupManagerService.ExtractExecutablePath(command);
        Assert.Equal(expected, actual);
    }

    [Fact]
    public void ParseSchtasksCsv_FiltersWindowsTasksByDefaultAndParsesQuotedCommas()
    {
        const string csv = """
        "HostName","TaskName","Next Run Time","Status","Logon Mode","Last Run Time","Last Result","Author","Task To Run","Start In","Comment","Scheduled Task State"
        "PC","\Microsoft\Windows\UpdateOrchestrator\Schedule Scan","N/A","Ready","Interactive only","N/A","0","Microsoft","%systemroot%\system32\usoclient.exe","N/A","N/A","Enabled"
        "PC","\Adobe Acrobat Update Task","10:00 AM","Ready","Interactive only","N/A","0","Adobe, Inc.","C:\Program Files (x86)\Adobe\AdobeARM.exe --quiet","N/A","N/A","Enabled"
        "PC","\MyAppUpdater","N/A","Disabled","Interactive only","N/A","0","Acme Corp","C:\Apps\updater.exe","N/A","N/A","Disabled"
        """;

        var userOnly = StartupManagerService.ParseSchtasksCsv(csv, includeMicrosoftSystem: false);
        Assert.Equal(2, userOnly.Count);
        Assert.DoesNotContain(userOnly, t => t.TaskPath.Contains(@"\Microsoft\Windows\", StringComparison.OrdinalIgnoreCase));

        var adobe = Assert.Single(userOnly, t => t.Name == "Adobe Acrobat Update Task");
        Assert.Equal("Adobe, Inc.", adobe.Author);
        Assert.True(adobe.IsEnabled);
        Assert.False(adobe.IsProtected);

        var disabled = Assert.Single(userOnly, t => t.Name == "MyAppUpdater");
        Assert.False(disabled.IsEnabled);

        var withSystem = StartupManagerService.ParseSchtasksCsv(csv, includeMicrosoftSystem: true);
        Assert.Equal(3, withSystem.Count);
        var winTask = Assert.Single(withSystem, t => t.Name == "Schedule Scan");
        Assert.True(winTask.IsProtected);
        Assert.True(winTask.IsSystemTask);
    }

    [Fact]
    public async Task StartupManager_BlocksProtectedEntriesAndWindowsTasks()
    {
        var svc = new StartupManagerService();

        var protectedStartup = new StartupEntry
        {
            Id = "HKLM:Run:SecurityHealth",
            Name = "SecurityHealth",
            Command = @"C:\Windows\System32\SecurityHealthSystray.exe",
            Location = @"HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Run",
            Scope = "HKLM",
            IsEnabled = true,
            IsProtected = true
        };

        var disableRes = svc.SetStartupEnabled(protectedStartup, false);
        Assert.False(disableRes.Succeeded);
        Assert.Contains("Protected", disableRes.Error);

        var deleteRes = svc.DeleteStartupEntry(protectedStartup);
        Assert.False(deleteRes.Succeeded);
        Assert.Contains("Protected", deleteRes.Error);

        var taskRes = await svc.DeleteScheduledTaskAsync(@"\Microsoft\Windows\Defrag\ScheduledDefrag");
        Assert.False(taskRes.Succeeded);
        Assert.Contains("Protected", taskRes.Error);

        var ctxRes = svc.DeleteContextMenuEntry(new ContextMenuEntry
        {
            Id = "ctx",
            Name = "open",
            TargetScope = "All Files",
            RegistryPath = @"HKLM\SOFTWARE\Classes\*\shell\open",
            HandlerType = "Shell",
            IsEnabled = true,
            IsProtected = true
        });
        Assert.False(ctxRes.Succeeded);
        Assert.Contains("Protected", ctxRes.Error);
    }

    [Fact]
    public void OrphanedTracesScanner_MatchesKnownAppTokensAndFlagsUnmatchedFolders()
    {
        var apps = new[]
        {
            new InstalledApp
            {
                Id = "app-1",
                DisplayName = "Visual Studio Code",
                Publisher = "Microsoft Corporation",
                InstallLocation = @"C:\Users\User\AppData\Local\Programs\Microsoft VS Code",
                Source = AppSource.Win32UserRegistry
            },
            new InstalledApp
            {
                Id = "app-2",
                DisplayName = "Discord",
                Publisher = "Discord Inc.",
                InstallLocation = @"C:\Users\User\AppData\Local\Discord",
                Source = AppSource.Win32UserRegistry
            }
        };

        var tokens = OrphanedTracesScanner.BuildKnownAppTokens(apps);

        Assert.True(OrphanedTracesScanner.MatchesKnownTokens("Discord", tokens));
        Assert.True(OrphanedTracesScanner.MatchesKnownTokens("Code", tokens));
        Assert.False(OrphanedTracesScanner.MatchesKnownTokens("OldRemovedGameLauncher99", tokens));
    }

    [Fact]
    public void HunterTargetResolver_MatchesByInstallDirectoryAndComputesSha256()
    {
        var apps = new[]
        {
            new InstalledApp
            {
                Id = "Win32:VSCode",
                DisplayName = "Microsoft Visual Studio Code",
                Publisher = "Microsoft Corporation",
                InstallLocation = @"C:\Users\User\AppData\Local\Programs\Microsoft VS Code",
                Source = AppSource.Win32UserRegistry
            },
            new InstalledApp
            {
                Id = "Win32:NotepadPP",
                DisplayName = "Notepad++",
                Publisher = "Notepad++ Team",
                InstallLocation = @"C:\Program Files\Notepad++",
                Source = AppSource.Win32Registry64
            }
        };

        var match = HunterTargetResolver.MatchProcessToInstalledApp(
            @"C:\Program Files\Notepad++\notepad++.exe",
            "notepad++",
            "Notepad++ Team",
            apps);

        Assert.NotNull(match);
        Assert.Equal("Win32:NotepadPP", match!.Id);

        var tempFile = Path.GetTempFileName();
        try
        {
            File.WriteAllText(tempFile, "nulvix-hunter-test");
            var sha = HunterTargetResolver.ComputeFileSha256(tempFile);
            Assert.NotNull(sha);
            Assert.Equal(64, sha!.Length);
        }
        finally
        {
            try { File.Delete(tempFile); } catch { }
        }
    }
}
