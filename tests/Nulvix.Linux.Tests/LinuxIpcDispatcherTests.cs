using System.Text.Json;
using Nulvix.Linux.Core.Ipc;
using Xunit;

namespace Nulvix.Linux.Tests;

public class LinuxIpcDispatcherTests
{
    [Fact]
    public async Task DispatchAsync_GetIntegrityReportAndLaunchContext_ReturnsValidCamelCaseJson()
    {
        var dispatcher = new LinuxUiIpcDispatcher(embeddedUiSha256: "abc123");

        var integrityRaw = await dispatcher.DispatchAsync("""{"id":"req-1","method":"getIntegrityReport","params":null}""");
        using (var doc = JsonDocument.Parse(integrityRaw))
        {
            var root = doc.RootElement;
            Assert.Equal("req-1", root.GetProperty("id").GetString());
            Assert.True(root.GetProperty("ok").GetBoolean());
            var result = root.GetProperty("result");
            Assert.Equal("Mir Resanul Karim", result.GetProperty("creator").GetString());
            Assert.Equal("abc123", result.GetProperty("embeddedUiSha256").GetString());
            Assert.True(result.GetProperty("isAuthentic").GetBoolean());
        }

        var launchRaw = await dispatcher.DispatchAsync("""{"id":"req-2","method":"getLaunchContext"}""");
        using (var doc = JsonDocument.Parse(launchRaw))
        {
            Assert.True(doc.RootElement.GetProperty("ok").GetBoolean());
            Assert.Equal(JsonValueKind.Null, doc.RootElement.GetProperty("result").GetProperty("mode").ValueKind);
        }
    }

    [Fact]
    public async Task DispatchAsync_GetAppsAndUnknownMethod_BehaveAsContracted()
    {
        var dispatcher = new LinuxUiIpcDispatcher();

        var appsRaw = await dispatcher.DispatchAsync("""{"id":"req-apps","method":"getApps","params":{"includeSystemComponents":false}}""");
        using (var doc = JsonDocument.Parse(appsRaw))
        {
            Assert.True(doc.RootElement.GetProperty("ok").GetBoolean());
            Assert.Equal(JsonValueKind.Array, doc.RootElement.GetProperty("result").ValueKind);
        }

        var errRaw = await dispatcher.DispatchAsync("""{"id":"req-bad","method":"nonExistentMethod"}""");
        using (var doc = JsonDocument.Parse(errRaw))
        {
            Assert.False(doc.RootElement.GetProperty("ok").GetBoolean());
            Assert.Contains("Unsupported host method", doc.RootElement.GetProperty("error").GetString());
        }
    }

    [Fact]
    public async Task DispatchAsync_ScanCleanListAndRestoreRoundTrip_WorksInSandbox()
    {
        var sandboxHome = Path.Combine(Path.GetTempPath(), "nulvix-ipc-test-" + Guid.NewGuid().ToString("N"));
        var quarantineRoot = Path.Combine(sandboxHome, ".local", "share", "nulvix", "quarantine");
        try
        {
            var leftoverDir = Path.Combine(sandboxHome, ".config", "demoapp");
            Directory.CreateDirectory(leftoverDir);
            var cfgFile = Path.Combine(leftoverDir, "prefs.ini");
            File.WriteAllText(cfgFile, "dark=true");

            var dispatcher = new LinuxUiIpcDispatcher(sandboxHome, quarantineRoot);

            var scanRaw = await dispatcher.DispatchAsync("""
                {"id":"1","method":"scanLeftovers","params":{"app":{"id":"apt:demoapp","displayName":"demoapp"},"allApps":[]}}
                """);
            string scannedTargetPath;
            using (var scanDoc = JsonDocument.Parse(scanRaw))
            {
                Assert.True(scanDoc.RootElement.GetProperty("ok").GetBoolean());
                var arr = scanDoc.RootElement.GetProperty("result");
                Assert.Equal(1, arr.GetArrayLength());
                scannedTargetPath = arr[0].GetProperty("targetPath").GetString()!;
            }

            var cleanReq = JsonSerializer.Serialize(new
            {
                id = "2",
                method = "cleanLeftovers",
                @params = new
                {
                    app = new { id = "apt:demoapp", displayName = "demoapp" },
                    items = new[] { new { targetPath = scannedTargetPath } },
                    createRestorePoint = false
                }
            });

            var cleanRaw = await dispatcher.DispatchAsync(cleanReq);
            string txId;
            using (var cleanDoc = JsonDocument.Parse(cleanRaw))
            {
                Assert.True(cleanDoc.RootElement.GetProperty("ok").GetBoolean());
                var tx = cleanDoc.RootElement.GetProperty("result");
                txId = tx.GetProperty("transactionId").GetString()!;
                Assert.Equal("Completed", tx.GetProperty("status").GetString());
            }

            Assert.False(File.Exists(cfgFile));

            var listRaw = await dispatcher.DispatchAsync("""{"id":"3","method":"listTransactions"}""");
            using (var listDoc = JsonDocument.Parse(listRaw))
            {
                Assert.True(listDoc.RootElement.GetProperty("ok").GetBoolean());
                Assert.Equal(1, listDoc.RootElement.GetProperty("result").GetArrayLength());
            }

            var restoreReq = JsonSerializer.Serialize(new
            {
                id = "4",
                method = "restoreTransaction",
                @params = new { transactionId = txId }
            });
            var restoreRaw = await dispatcher.DispatchAsync(restoreReq);
            using (var restoreDoc = JsonDocument.Parse(restoreRaw))
            {
                Assert.True(restoreDoc.RootElement.GetProperty("ok").GetBoolean());
                Assert.Equal("Restored", restoreDoc.RootElement.GetProperty("result").GetProperty("status").GetString());
            }

            Assert.True(File.Exists(cfgFile));
            Assert.Equal("dark=true", File.ReadAllText(cfgFile));
        }
        finally
        {
            if (Directory.Exists(sandboxHome))
            {
                Directory.Delete(sandboxHome, recursive: true);
            }
        }
    }
}
