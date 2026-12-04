using Xunit;
using Nulvix.Core.Updates;

namespace Nulvix.Tests;

public class AppUpdateServiceTests
{
    [Theory]
    [InlineData("1.0.2", "1.0.3", -1)]
    [InlineData("1.0.2", "1.0.10", -1)]
    [InlineData("1.0.2", "1.1.0", -1)]
    [InlineData("1.0.2", "2.0.0", -1)]
    [InlineData("1.0.2", "v1.0.2", 0)]
    [InlineData("1.0.2+abc123", "v1.0.2", 0)]
    [InlineData("1.0.3", "1.0.2", 1)]
    public void CompareVersions_HandlesSemverProperly(string current, string latest, int expectedSign)
    {
        var cmp = AppUpdateService.CompareVersions(current, latest);
        Assert.Equal(expectedSign, Math.Sign(cmp));
    }

    [Fact]
    public void ParseReleaseFromApiJson_DetectsNewerSetupExeRelease()
    {
        const string sampleJson = """
        {
          "tag_name": "v1.0.5",
          "html_url": "https://github.com/resanul/Nulvix/releases/tag/v1.0.5",
          "body": "- Faster residual cleanup\n- New update popup",
          "published_at": "2026-12-03T02:00:00Z",
          "assets": [
            {
              "name": "Nulvix-win-x64.zip",
              "browser_download_url": "https://github.com/resanul/Nulvix/releases/download/v1.0.5/Nulvix-win-x64.zip",
              "size": 52000000
            },
            {
              "name": "Nulvix-Setup-v1.0.5.exe",
              "browser_download_url": "https://github.com/resanul/Nulvix/releases/download/v1.0.5/Nulvix-Setup-v1.0.5.exe",
              "size": 58100000
            }
          ]
        }
        """;

        var info = AppUpdateService.ParseReleaseFromApiJson(sampleJson, "1.0.2");

        Assert.True(info.UpdateAvailable);
        Assert.Equal("1.0.2", info.CurrentVersion);
        Assert.Equal("1.0.5", info.LatestVersion);
        Assert.Equal("v1.0.5", info.ReleaseTag);
        Assert.Equal("Nulvix-Setup-v1.0.5.exe", info.InstallerFileName);
        Assert.Equal(
            "https://github.com/resanul/Nulvix/releases/download/v1.0.5/Nulvix-Setup-v1.0.5.exe",
            info.DownloadUrl);
        Assert.Equal(58100000, info.InstallerSizeBytes);
    }

    [Fact]
    public void ParseReleaseFromApiJson_ReturnsNoUpdateWhenSameVersion()
    {
        const string sampleJson = """
        {
          "tag_name": "v1.0.2",
          "html_url": "https://github.com/resanul/Nulvix/releases/tag/v1.0.2",
          "assets": []
        }
        """;

        var info = AppUpdateService.ParseReleaseFromApiJson(sampleJson, "1.0.2");
        Assert.False(info.UpdateAvailable);
    }

    [Theory]
    [InlineData("https://github.com/resanul/Nulvix/releases/download/v1.0.3/Nulvix-Setup-v1.0.3.exe", true)]
    [InlineData("https://objects.githubusercontent.com/github-production-release-asset-123/Setup.exe", true)]
    [InlineData("http://github.com/resanul/Nulvix/releases/download/v1.0.3/Nulvix-Setup-v1.0.3.exe", false)]
    [InlineData("https://evil.example.com/Nulvix-Setup.exe", false)]
    [InlineData("https://github.com/otheruser/OtherRepo/releases/download/v1.0/Setup.exe", false)]
    public void IsTrustedDownloadUrl_ValidatesOriginAndHttps(string url, bool expected)
    {
        Assert.Equal(expected, AppUpdateService.IsTrustedDownloadUrl(url));
    }

    [Fact]
    public async Task DownloadAndLaunchInstallerAsync_RejectsUntrustedUrl()
    {
        var svc = new AppUpdateService();
        var res = await svc.DownloadAndLaunchInstallerAsync("https://evil.example.com/bad.exe");

        Assert.False(res.Started);
        Assert.Contains("Untrusted", res.Error);
    }

    [Fact]
    public void ExtractTagFromReleaseUrl_ParsesRedirectTag()
    {
        var tag = AppUpdateService.ExtractTagFromReleaseUrl(
            "https://github.com/resanul/Nulvix/releases/tag/v1.0.4");
        Assert.Equal("v1.0.4", tag);
    }

    [Fact]
    public void ExtractReleaseNotesFromReleaseHtml_ConvertsBulletsAndDecodesText()
    {
        const string html = """
        <div data-pjax="true" data-test-selector="body-content" class="markdown-body">
          <h3>What's New</h3>
          <ul>
            <li><strong>Download Progress:</strong> Live % bar &amp; MB tracker.</li>
            <li>Adaptive Light/Dark contrast fixes.</li>
          </ul>
        </div></div>
        """;

        var parsed = AppUpdateService.ExtractReleaseNotesFromReleaseHtml(html);

        Assert.NotNull(parsed);
        Assert.Contains("What's New", parsed);
        Assert.Contains("- Download Progress: Live % bar & MB tracker.", parsed);
        Assert.Contains("- Adaptive Light/Dark contrast fixes.", parsed);
    }

    [Fact]
    public async Task CopyStreamWithProgressAsync_ReportsProgressFromZeroToHundred()
    {
        var payload = new byte[256 * 1024];
        Random.Shared.NextBytes(payload);
        using var src = new MemoryStream(payload);
        using var dst = new MemoryStream();

        var updates = new List<Nulvix.Core.Models.UpdateDownloadProgress>();
        IProgress<Nulvix.Core.Models.UpdateDownloadProgress> syncProgress =
            new SynchronousProgress<Nulvix.Core.Models.UpdateDownloadProgress>(u => updates.Add(u));

        await AppUpdateService.CopyStreamWithProgressAsync(src, dst, payload.Length, syncProgress);

        Assert.Equal(payload.Length, dst.Length);
        Assert.True(updates.Count >= 2);
        Assert.Equal(0, updates[0].Percent);
        Assert.Equal(100, updates[^1].Percent);
        Assert.Equal(payload.Length, updates[^1].BytesReceived);
        Assert.Equal(payload.Length, updates[^1].TotalBytes);
    }

    private sealed class SynchronousProgress<T>(Action<T> handler) : IProgress<T>
    {
        public void Report(T value) => handler(value);
    }
}
