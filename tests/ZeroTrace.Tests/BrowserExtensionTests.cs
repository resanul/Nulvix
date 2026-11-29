using System.Text.Json;
using Xunit;
using ZeroTrace.Core.Discovery;
using ZeroTrace.Core.Models;
using ZeroTrace.Core.Platform;

namespace ZeroTrace.Tests;

public sealed class BrowserExtensionTests : IDisposable
{
    private readonly string _tempDir;
    private readonly WindowsFileSystem _fs = new();

    public BrowserExtensionTests()
    {
        _tempDir = Path.Combine(Path.GetTempPath(), "ZeroTraceExtTests_" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(_tempDir);
    }

    public void Dispose()
    {
        try
        {
            if (Directory.Exists(_tempDir))
            {
                Directory.Delete(_tempDir, recursive: true);
            }
        }
        catch { }
    }

    [Fact]
    public async Task DiscoverAllExtensions_ReturnsEmptyOrFoundListWithoutCrashing()
    {
        var service = new BrowserExtensionService(_fs);
        var result = await service.DiscoverAllExtensionsAsync();

        Assert.NotNull(result);
        // Should find existing installed extensions if any browser is installed
        foreach (var ext in result)
        {
            Assert.False(string.IsNullOrWhiteSpace(ext.Id));
            Assert.False(string.IsNullOrWhiteSpace(ext.Browser));
            Assert.False(string.IsNullOrWhiteSpace(ext.Name));
        }
    }

    [Fact]
    public async Task UninstallExtension_QuarantinesAndDeletesDirectory()
    {
        var fakeExtDir = Path.Combine(_tempDir, "FakeExtension", "1.0.0_0");
        Directory.CreateDirectory(fakeExtDir);
        File.WriteAllText(Path.Combine(fakeExtDir, "manifest.json"), "{\"name\":\"Test Ext\",\"version\":\"1.0\"}");
        File.WriteAllText(Path.Combine(fakeExtDir, "script.js"), "console.log('test');");

        var fakeDataDir = Path.Combine(_tempDir, "LocalSettings");
        Directory.CreateDirectory(fakeDataDir);
        File.WriteAllText(Path.Combine(fakeDataDir, "data.log"), "sample settings");

        var ext = new BrowserExtension
        {
            Id = "chrome_Default_FakeExtension",
            ExtensionId = "FakeExtension",
            Browser = "Google Chrome",
            BrowserKey = "chrome",
            ProfileName = "Default",
            ProfilePath = _tempDir,
            Name = "Test Ext",
            Version = "1.0",
            InstallPath = fakeExtDir,
            DataPath = fakeDataDir,
            EstimatedSizeBytes = 1024
        };

        var service = new BrowserExtensionService(_fs);
        var success = await service.UninstallExtensionAsync(ext);

        Assert.True(success);
        // Main directory and settings should be deleted
        Assert.False(Directory.Exists(fakeExtDir));
        Assert.False(Directory.Exists(fakeDataDir));
    }
}
