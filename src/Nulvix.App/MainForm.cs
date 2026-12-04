using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Principal;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Nulvix.App.Services;
using Nulvix.Core.Abstractions;
using Nulvix.Core.Cli;
using Nulvix.Core.Debloat;
using Nulvix.Core.Discovery;
using Nulvix.Core.Hygiene;
using Nulvix.Core.Installers;
using Nulvix.Core.Ipc;
using Nulvix.Core.Models;
using Nulvix.Core.Platform;
using Nulvix.Core.Queue;
using Nulvix.Core.Rollback;
using Nulvix.Core.Safety;
using Nulvix.Core.Scanner;
using Nulvix.Core.Storage;
using Nulvix.Core.SystemHygiene;
using Nulvix.Core.Unlocker;
using Nulvix.Core.Updates;

namespace Nulvix.App;

public sealed class MainForm : Form
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true
    };

    private readonly WebView2 _webView = new() { Dock = DockStyle.Fill };
    private readonly WindowsFileSystem _fs = new();
    private readonly WindowsRegistryStore _reg = new();
    private readonly WindowsServiceInspector _svc = new();
    private readonly WindowsScheduledTaskInspector _tasks = new();
    private readonly WindowsSignatureVerifier _sig = new();
    private readonly WindowsRestorePointProvider _rp = new();
    private readonly WindowsProcessRunner _procRunner = new();
    private readonly ManifestStore _manifestStore = new();
    private readonly SafetyGuard _safety;
    private readonly AppDiscoveryService _discovery;
    private readonly LeftoverScanner _scanner;
    private readonly RollbackEngine _rollback;
    private readonly WindowsLockedFileUnlocker _unlocker;
    private readonly ElevatedHelperClient _helper;
    private readonly BrowserExtensionService _browserExt;
    private readonly StartupManagerService _startupManager = new();
    private readonly OrphanedTracesScanner _orphanedScanner;
    private readonly WindowsDebloatPresetService _debloatPresets = new();
    private readonly SafeHygieneScanner _safeHygiene;
    private readonly ShellIntegrationService _shellIntegration = new();
    private readonly AppUpdateService _updater = new();
    private readonly bool _smokeTestMode;
    private string? _initialShellMode;
    private string? _initialShellTarget;

    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int attrValue, int attrSize);

    public MainForm(bool smokeTestMode = false, string? initialShellMode = null, string? initialShellTarget = null)
    {
        _smokeTestMode = smokeTestMode;
        _initialShellMode = initialShellMode;
        _initialShellTarget = initialShellTarget;
        Text = "Nulvix Uninstaller";
        Width = 1240;
        Height = 800;
        MinimumSize = new Size(920, 620);
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(17, 19, 24);
        _webView.DefaultBackgroundColor = Color.FromArgb(17, 19, 24);

        var iconPath = Path.Combine(AppContext.BaseDirectory, "Assets", "nulvix.ico");
        if (File.Exists(iconPath))
        {
            try { Icon = new Icon(iconPath); } catch { }
        }

        _safety = new SafetyGuard(_sig, _fs);
        _discovery = new AppDiscoveryService(_reg, _fs, _procRunner);
        _browserExt = new BrowserExtensionService(_fs);
        _scanner = new LeftoverScanner(_fs, _reg, _svc, _tasks, _safety);
        _orphanedScanner = new OrphanedTracesScanner(_safety);
        _safeHygiene = new SafeHygieneScanner(_safety);
        _rollback = new RollbackEngine(_fs, _reg, _svc, _tasks, _rp, _safety);
        _unlocker = new WindowsLockedFileUnlocker(_fs, _safety);

        var helperPath = Path.Combine(AppContext.BaseDirectory, "Nulvix.Helper.exe");
        _helper = new ElevatedHelperClient(helperPath);

        Controls.Add(_webView);
        Load += OnFormLoad;
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        // Enable immersive dark titlebar on Windows 10/11 when OS uses dark mode
        int useDark = 1;
        _ = DwmSetWindowAttribute(Handle, 20, ref useDark, sizeof(int));
    }

    internal static void Log(string msg)
    {
        try
        {
            var logPath = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "Nulvix",
                "app.log");
            Directory.CreateDirectory(Path.GetDirectoryName(logPath)!);
            File.AppendAllText(logPath, $"[{DateTimeOffset.Now:HH:mm:ss.fff}] {msg}{Environment.NewLine}");
        }
        catch { }
    }

    private async void OnFormLoad(object? sender, EventArgs e)
    {
        Log($"OnFormLoad started (PID={Environment.ProcessId})");
        try
        {
            await InitializeWebViewAsync();

            _webView.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
            _webView.CoreWebView2.Settings.IsStatusBarEnabled = false;
            _webView.CoreWebView2.WebMessageReceived += OnWebMessageReceived;
            _webView.CoreWebView2.NavigationCompleted += (_, navArgs) =>
            {
                Log($"NavigationCompleted: IsSuccess={navArgs.IsSuccess}, Status={navArgs.WebErrorStatus}");
            };

            var embeddedMap = BuildEmbeddedUiResourceMap();
            var uiDir = Path.Combine(AppContext.BaseDirectory, "ui");
            Log($"Embedded UI entries={embeddedMap.Count}, Disk UI exists={Directory.Exists(uiDir)}");
            if (embeddedMap.ContainsKey("index.html"))
            {
                _webView.CoreWebView2.AddWebResourceRequestedFilter(
                    "https://app.nulvix.local/*",
                    CoreWebView2WebResourceContext.All);
                _webView.CoreWebView2.WebResourceRequested += (_, reqArgs) =>
                    ServeEmbeddedUiResource(reqArgs, embeddedMap);
                _webView.CoreWebView2.Navigate("https://app.nulvix.local/index.html");
            }
            else if (Directory.Exists(uiDir) && File.Exists(Path.Combine(uiDir, "index.html")))
            {
                _webView.CoreWebView2.SetVirtualHostNameToFolderMapping(
                    "app.nulvix.local",
                    uiDir,
                    CoreWebView2HostResourceAccessKind.Allow);
                _webView.CoreWebView2.Navigate("https://app.nulvix.local/index.html");
            }
            else
            {
                _webView.CoreWebView2.Navigate("http://localhost:5173/");
            }
        }
        catch (Exception ex)
        {
            Log($"OnFormLoad ERROR: {ex}");
            MessageBox.Show(
                $"Failed to initialize WebView2 runtime:\n\n{ex.Message}",
                "Nulvix Uninstaller",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
        }
    }

    private static Dictionary<string, string> BuildEmbeddedUiResourceMap()
    {
        const string prefix = "Nulvix.UI.";
        var map = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        var asm = typeof(MainForm).Assembly;
        foreach (var resName in asm.GetManifestResourceNames())
        {
            if (!resName.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)) continue;
            var relative = resName.Substring(prefix.Length).Replace('\\', '/').TrimStart('/');
            map[relative] = resName;
        }
        return map;
    }

    private void ServeEmbeddedUiResource(
        CoreWebView2WebResourceRequestedEventArgs reqArgs,
        IReadOnlyDictionary<string, string> embeddedMap)
    {
        if (!Uri.TryCreate(reqArgs.Request.Uri, UriKind.Absolute, out var uri)) return;
        if (!string.Equals(uri.Host, "app.nulvix.local", StringComparison.OrdinalIgnoreCase)) return;

        var path = uri.AbsolutePath.TrimStart('/');
        if (string.IsNullOrEmpty(path)) path = "index.html";

        if (!embeddedMap.TryGetValue(path, out var resName))
        {
            reqArgs.Response = _webView.CoreWebView2.Environment.CreateWebResourceResponse(
                null, 404, "Not Found", "Content-Type: text/plain");
            return;
        }

        using var stream = typeof(MainForm).Assembly.GetManifestResourceStream(resName);
        if (stream is null) return;

        var mem = new MemoryStream();
        stream.CopyTo(mem);
        mem.Position = 0;

        var mime = Path.GetExtension(path).ToLowerInvariant() switch
        {
            ".html" => "text/html; charset=utf-8",
            ".js" or ".mjs" => "application/javascript; charset=utf-8",
            ".css" => "text/css; charset=utf-8",
            ".svg" => "image/svg+xml",
            ".png" => "image/png",
            ".jpg" or ".jpeg" => "image/jpeg",
            ".ico" => "image/x-icon",
            ".json" => "application/json; charset=utf-8",
            ".woff2" => "font/woff2",
            _ => "application/octet-stream"
        };

        reqArgs.Response = _webView.CoreWebView2.Environment.CreateWebResourceResponse(
            mem,
            200,
            "OK",
            $"Content-Type: {mime}\r\nCache-Control: no-store");
    }

    private async Task InitializeWebViewAsync()
    {
        var baseUserData = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "Nulvix",
            "WebView2");
        Directory.CreateDirectory(baseUserData);

        try
        {
            var env = await CoreWebView2Environment.CreateAsync(null, baseUserData);
            await _webView.EnsureCoreWebView2Async(env);
            return;
        }
        catch (Exception ex) when (IsFolderInUseException(ex))
        {
            Log($"Primary WebView2 user data folder in use ({ex.Message}), falling back to isolated session folder.");
        }

        var sessionDir = Path.Combine(baseUserData, $"session_{Environment.ProcessId}");
        try
        {
            if (Directory.Exists(sessionDir))
            {
                try { Directory.Delete(sessionDir, recursive: true); } catch { }
            }
        }
        catch { }
        Directory.CreateDirectory(sessionDir);
        var sessionEnv = await CoreWebView2Environment.CreateAsync(null, sessionDir);
        await _webView.EnsureCoreWebView2Async(sessionEnv);
    }

    private static bool IsFolderInUseException(Exception ex)
    {
        if (ex.HResult == unchecked((int)0x800700AA)) return true;
        if (ex.InnerException != null && IsFolderInUseException(ex.InnerException)) return true;
        var msg = ex.Message ?? string.Empty;
        return msg.Contains("0x800700AA", StringComparison.OrdinalIgnoreCase) ||
               msg.Contains("resource is in use", StringComparison.OrdinalIgnoreCase);
    }

    private async void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs args)
    {
        string? id = null;
        string method = string.Empty;
        try
        {
            using var rawDoc = JsonDocument.Parse(args.WebMessageAsJson);
            using var doc = rawDoc.RootElement.ValueKind == JsonValueKind.String
                ? JsonDocument.Parse(rawDoc.RootElement.GetString() ?? "{}")
                : null;
            var root = doc is not null ? doc.RootElement : rawDoc.RootElement;

            id = root.GetProperty("id").GetString();
            method = root.GetProperty("method").GetString() ?? string.Empty;
            var hasParams = root.TryGetProperty("params", out var pElem);
            Log($"IPC <- {method}");

            object? result = method switch
            {
                "getApps" => await HandleGetAppsAsync(hasParams ? pElem : default),
                "scanLeftovers" => HandleScanLeftovers(pElem),
                "runBatchUninstall" => await HandleRunBatchUninstallAsync(pElem),
                "cleanLeftovers" => await HandleCleanLeftoversAsync(pElem),
                "forceUninstall" => await HandleForceUninstallAsync(pElem),
                "findLocks" => HandleFindLocks(pElem),
                "unlockAndDelete" => await HandleUnlockAndDeleteAsync(pElem),
                "monitorInstall" => await HandleMonitorInstallAsync(pElem),
                "listManifests" => _manifestStore.ListAll(),
                "listTransactions" => _rollback.ListTransactions(),
                "getBrowserExtensions" => await HandleGetBrowserExtensionsAsync(),
                "removeBrowserExtension" => await HandleRemoveBrowserExtensionAsync(pElem),
                "batchRemoveBrowserExtensions" => await HandleBatchRemoveBrowserExtensionsAsync(pElem),
                "restoreTransaction" => await HandleRestoreTransactionAsync(pElem),
                "purgeTransaction" => HandlePurgeTransaction(pElem),
                "pickFile" => HandlePickFile(hasParams ? pElem : default),
                "pickFolder" => HandlePickFolder(),
                "saveSettings" => true,
                "getIntegrityReport" => Nulvix.Core.Security.IntegrityGuard.VerifyIntegrity(typeof(MainForm).Assembly),
                "checkForUpdates" => await _updater.CheckForUpdatesAsync(typeof(MainForm).Assembly),
                "installUpdate" => await HandleInstallUpdateAsync(pElem),
                "getStartupEntries" => await Task.Run(() => _startupManager.GetStartupEntries()),
                "setStartupEnabled" => HandleSetStartupEnabled(pElem),
                "deleteStartupEntry" => HandleDeleteStartupEntry(pElem),
                "getScheduledTasks" => await HandleGetScheduledTasksAsync(hasParams ? pElem : default),
                "setScheduledTaskEnabled" => await HandleSetScheduledTaskEnabledAsync(pElem),
                "deleteScheduledTask" => await HandleDeleteScheduledTaskAsync(pElem),
                "getContextMenuEntries" => await Task.Run(() => _startupManager.GetContextMenuEntries()),
                "setContextMenuEnabled" => HandleSetContextMenuEnabled(pElem),
                "deleteContextMenuEntry" => HandleDeleteContextMenuEntry(pElem),
                "scanOrphanedTraces" => await HandleScanOrphanedTracesAsync(pElem),
                "cleanOrphanedTraces" => await HandleCleanOrphanedTracesAsync(pElem),
                "launchHunterMode" => await HandleLaunchHunterModeAsync(pElem),
                "terminateHunterProcess" => HandleTerminateHunterProcess(pElem),
                "openPathInExplorer" => HandleOpenPathInExplorer(pElem),
                "getDebloatPresets" => HandleGetDebloatPresets(pElem),
                "exportAppList" => HandleExportAppList(pElem),
                "inspectAppTrust" => HandleInspectAppTrust(pElem),
                "getShellIntegrationStatus" => _shellIntegration.GetStatus(Environment.ProcessPath),
                "setShellIntegrationEnabled" => HandleSetShellIntegrationEnabled(pElem),
                "scanSafeHygiene" => await Task.Run(() => _safeHygiene.Scan()),
                "cleanSafeHygiene" => await HandleCleanSafeHygieneAsync(pElem),
                "getLaunchContext" => HandleGetLaunchContext(),
                _ => throw new InvalidOperationException($"Unknown host method '{method}'.")
            };

            if (result is IReadOnlyCollection<InstalledApp> appList)
            {
                Log($"IPC -> {method} returned {appList.Count} apps");
            }
            else
            {
                Log($"IPC -> {method} OK");
            }

            PostReply(id, ok: true, result: result, error: null);

            if (_smokeTestMode && method == "getApps")
            {
                Log("Smoke test passed (React + WebView2 + getApps). Exiting.");
                BeginInvoke(Close);
            }
        }
        catch (Exception ex)
        {
            Log($"IPC -> {method} ERROR: {ex}");
            PostReply(id, ok: false, result: null, error: ex.Message);
        }
    }

    private async Task<IReadOnlyList<InstalledApp>> HandleGetAppsAsync(JsonElement p)
    {
        var includeSys = p.ValueKind == JsonValueKind.Object
            && p.TryGetProperty("includeSystemComponents", out var v)
            && v.GetBoolean();

        var apps = await _discovery.DiscoverAllAsync(includeSys, includeWingetEnrichment: true);
        var monitoredNames = _manifestStore.ListAll()
            .Select(m => m.AppName)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        var marked = apps.Select(a => monitoredNames.Contains(a.DisplayName)
            ? a with { HasInstallMonitorManifest = true }
            : a).ToList();

        return AppIconExtractor.EnrichWithIcons(marked);
    }

    private IReadOnlyList<LeftoverItem> HandleScanLeftovers(JsonElement p)
    {
        var app = p.GetProperty("app").Deserialize<InstalledApp>(JsonOpts)!;
        var allApps = p.GetProperty("allApps").Deserialize<List<InstalledApp>>(JsonOpts) ?? [];
        var manifest = _manifestStore.FindByAppName(app.DisplayName);
        return _scanner.Scan(app, allApps, manifest);
    }

    private static bool IsAdministrator()
    {
        try
        {
            using var identity = WindowsIdentity.GetCurrent();
            var principal = new WindowsPrincipal(identity);
            return principal.IsInRole(WindowsBuiltInRole.Administrator);
        }
        catch
        {
            return false;
        }
    }

    private async Task<IReadOnlyList<AppUninstallOutcome>> RunBatchUninstallInProcessAsync(
        IReadOnlyList<InstalledApp> targets,
        IReadOnlyList<InstalledApp> allApps,
        UninstallQueueOptions opts)
    {
        var nativeRunner = new NativeUninstallRunner(_procRunner);
        var queue = new BatchUninstallQueue(nativeRunner, _scanner, _rollback, _unlocker, _rp, _manifestStore);
        return await queue.ExecuteBatchAsync(targets, allApps, opts);
    }

    private RollbackTransaction CleanLeftoversInProcess(
        InstalledApp app,
        IReadOnlyList<LeftoverItem> items,
        bool createRestorePoint,
        bool terminateLockingProcesses)
    {
        return _rollback.ExecuteCleanup(
            app,
            items,
            createRestorePoint,
            onFileLockedFallback: (lockedPath, _) =>
            {
                _unlocker.UnlockAndDelete(lockedPath, terminateLockingProcesses, scheduleRebootFallback: true);
            });
    }

    private async Task<IReadOnlyList<AppUninstallOutcome>> HandleRunBatchUninstallAsync(JsonElement p)
    {
        var targets = p.GetProperty("targets").Deserialize<List<InstalledApp>>(JsonOpts) ?? [];
        var allApps = p.GetProperty("allApps").Deserialize<List<InstalledApp>>(JsonOpts) ?? [];
        var opts = p.GetProperty("options").Deserialize<UninstallQueueOptions>(JsonOpts) ?? new UninstallQueueOptions();

        if (IsAdministrator())
        {
            Log("Nulvix is running elevated (Administrator): executing batch uninstall in-process.");
            return await RunBatchUninstallInProcessAsync(targets, allApps, opts);
        }

        try
        {
            Log("Nulvix is running as standard user: attempting elevated helper.");
            return await _helper.InvokeElevatedAsync<RunUninstallBatchPayload, List<AppUninstallOutcome>>(
                "RunUninstallBatch",
                new RunUninstallBatchPayload(targets, allApps, opts));
        }
        catch (Exception ex)
        {
            Log($"Elevated helper failed ({ex.Message}). Falling back to direct in-process execution.");
            return await RunBatchUninstallInProcessAsync(targets, allApps, opts);
        }
    }

    private async Task<RollbackTransaction> HandleCleanLeftoversAsync(JsonElement p)
    {
        var app = p.GetProperty("app").Deserialize<InstalledApp>(JsonOpts)!;
        var items = p.GetProperty("items").Deserialize<List<LeftoverItem>>(JsonOpts) ?? [];
        var rp = p.GetProperty("createRestorePoint").GetBoolean();
        var term = p.GetProperty("terminateLockingProcesses").GetBoolean();

        if (IsAdministrator())
        {
            Log("Nulvix is running elevated: executing clean leftovers in-process.");
            return CleanLeftoversInProcess(app, items, rp, term);
        }

        try
        {
            return await _helper.InvokeElevatedAsync<CleanLeftoversPayload, RollbackTransaction>(
                "CleanLeftovers",
                new CleanLeftoversPayload(app, items, rp, term));
        }
        catch (Exception ex)
        {
            Log($"Elevated helper failed ({ex.Message}), falling back to direct in-process clean.");
            return CleanLeftoversInProcess(app, items, rp, term);
        }
    }

    private async Task<AppUninstallOutcome> HandleForceUninstallAsync(JsonElement p)
    {
        var targetPath = p.GetProperty("targetPath").GetString() ?? string.Empty;
        var appName = p.GetProperty("appName").GetString() ?? "Stubborn App";
        var allApps = p.GetProperty("allApps").Deserialize<List<InstalledApp>>(JsonOpts) ?? [];
        var term = p.GetProperty("terminateLockingProcesses").GetBoolean();
        var rp = p.GetProperty("createRestorePoint").GetBoolean();

        var syntheticApp = new InstalledApp
        {
            Id = $"Force:{Guid.NewGuid():N}",
            DisplayName = appName,
            InstallLocation = Directory.Exists(targetPath) ? targetPath : Path.GetDirectoryName(targetPath),
            Source = AppSource.Win32Registry64
        };

        var leftovers = _scanner.Scan(syntheticApp, allApps, _manifestStore.FindByAppName(appName))
            .Where(l => l.Risk == RiskTier.Safe)
            .ToList();

        RollbackTransaction tx;
        if (IsAdministrator())
        {
            tx = CleanLeftoversInProcess(syntheticApp, leftovers, rp, term);
        }
        else
        {
            try
            {
                tx = await _helper.InvokeElevatedAsync<CleanLeftoversPayload, RollbackTransaction>(
                    "CleanLeftovers",
                    new CleanLeftoversPayload(syntheticApp, leftovers, rp, term));
            }
            catch (Exception ex)
            {
                Log($"Elevated helper failed for force uninstall ({ex.Message}), falling back to direct in-process clean.");
                tx = CleanLeftoversInProcess(syntheticApp, leftovers, rp, term);
            }
        }

        return new AppUninstallOutcome(
            syntheticApp.Id,
            appName,
            true,
            "Force uninstall executed.",
            leftovers.Count,
            tx.Entries.Count,
            tx.Status == TransactionStatus.CompletedRebootRequired,
            tx.TransactionId,
            tx.Errors);
    }

    private IReadOnlyList<LockingProcessInfo> HandleFindLocks(JsonElement p)
    {
        var path = p.GetProperty("path").GetString() ?? string.Empty;
        return _unlocker.FindLockingProcesses([path]);
    }

    private async Task<UnlockAndDeleteResult> HandleUnlockAndDeleteAsync(JsonElement p)
    {
        var path = p.GetProperty("path").GetString() ?? string.Empty;
        var term = p.GetProperty("terminateLockingProcesses").GetBoolean();

        if (IsAdministrator())
        {
            return _unlocker.UnlockAndDelete(path, term, scheduleRebootFallback: true);
        }

        try
        {
            return await _helper.InvokeElevatedAsync<UnlockDeletePayload, UnlockAndDeleteResult>(
                "UnlockAndDelete",
                new UnlockDeletePayload(path, term, true));
        }
        catch (Exception ex)
        {
            Log($"Elevated helper failed for unlock and delete ({ex.Message}), falling back to direct in-process unlock.");
            return _unlocker.UnlockAndDelete(path, term, scheduleRebootFallback: true);
        }
    }

    private async Task<UninstallManifest> HandleMonitorInstallAsync(JsonElement p)
    {
        var installerPath = p.GetProperty("installerPath").GetString() ?? string.Empty;
        var hint = p.TryGetProperty("appNameHint", out var h) ? h.GetString() : null;
        return await _helper.InvokeElevatedAsync<MonitorInstallPayload, UninstallManifest>(
            "MonitorInstall",
            new MonitorInstallPayload(installerPath, null, hint));
    }

    private async Task<IReadOnlyList<BrowserExtension>> HandleGetBrowserExtensionsAsync()
    {
        return await _browserExt.DiscoverAllExtensionsAsync();
    }

    private async Task<bool> HandleRemoveBrowserExtensionAsync(JsonElement p)
    {
        var ext = JsonSerializer.Deserialize<BrowserExtension>(p.GetRawText(), JsonOpts)
            ?? throw new ArgumentException("Invalid BrowserExtension payload.");
        return await _browserExt.UninstallExtensionAsync(ext);
    }

    private async Task<int> HandleBatchRemoveBrowserExtensionsAsync(JsonElement p)
    {
        var list = JsonSerializer.Deserialize<List<BrowserExtension>>(p.GetRawText(), JsonOpts)
            ?? throw new ArgumentException("Invalid BrowserExtension list.");
        int removed = 0;
        foreach (var ext in list)
        {
            if (await _browserExt.UninstallExtensionAsync(ext))
            {
                removed++;
            }
        }
        return removed;
    }

    private async Task<RollbackTransaction> HandleRestoreTransactionAsync(JsonElement p)
    {
        var txId = p.GetProperty("transactionId").GetString() ?? string.Empty;
        return await _helper.InvokeElevatedAsync<string, RollbackTransaction>("RollbackTransaction", txId);
    }

    private bool HandlePurgeTransaction(JsonElement p)
    {
        var txId = p.GetProperty("transactionId").GetString() ?? string.Empty;
        _rollback.PurgeTransaction(txId);
        return true;
    }

    private string? HandlePickFile(JsonElement p)
    {
        using var dlg = new OpenFileDialog
        {
            Filter = p.ValueKind == JsonValueKind.Object && p.TryGetProperty("filter", out var f)
                ? f.GetString() ?? "All files (*.*)|*.*"
                : "All files (*.*)|*.*"
        };
        return dlg.ShowDialog(this) == DialogResult.OK ? dlg.FileName : null;
    }

    private string? HandlePickFolder()
    {
        using var dlg = new FolderBrowserDialog();
        return dlg.ShowDialog(this) == DialogResult.OK ? dlg.SelectedPath : null;
    }

    private async Task<UpdateInstallResult> HandleInstallUpdateAsync(JsonElement p)
    {
        var downloadUrl = p.TryGetProperty("downloadUrl", out var urlEl) ? urlEl.GetString() ?? string.Empty : string.Empty;
        var fileName = p.TryGetProperty("installerFileName", out var nameEl) ? nameEl.GetString() : null;

        var progress = new Progress<UpdateDownloadProgress>(prog =>
            PostEvent("updateDownloadProgress", prog));

        var result = await _updater.DownloadAndLaunchInstallerAsync(downloadUrl, fileName, progress);
        if (result.Started)
        {
            _ = Task.Delay(600).ContinueWith(_ =>
            {
                try { BeginInvoke(Close); } catch { }
            });
        }
        return result;
    }

    private SystemHygieneActionResult HandleSetStartupEnabled(JsonElement p)
    {
        var entry = p.GetProperty("entry").Deserialize<StartupEntry>(JsonOpts)!;
        var enabled = p.GetProperty("enabled").GetBoolean();
        return _startupManager.SetStartupEnabled(entry, enabled);
    }

    private SystemHygieneActionResult HandleDeleteStartupEntry(JsonElement p)
    {
        var entry = p.GetProperty("entry").Deserialize<StartupEntry>(JsonOpts)!;
        return _startupManager.DeleteStartupEntry(entry);
    }

    private Task<IReadOnlyList<ManagedScheduledTask>> HandleGetScheduledTasksAsync(JsonElement p)
    {
        var includeSystem = p.ValueKind == JsonValueKind.Object
            && p.TryGetProperty("includeSystem", out var v)
            && v.GetBoolean();
        return _startupManager.GetScheduledTasksAsync(includeSystem);
    }

    private Task<SystemHygieneActionResult> HandleSetScheduledTaskEnabledAsync(JsonElement p)
    {
        var taskPath = p.GetProperty("taskPath").GetString() ?? string.Empty;
        var enabled = p.GetProperty("enabled").GetBoolean();
        return _startupManager.SetScheduledTaskEnabledAsync(taskPath, enabled);
    }

    private Task<SystemHygieneActionResult> HandleDeleteScheduledTaskAsync(JsonElement p)
    {
        var taskPath = p.GetProperty("taskPath").GetString() ?? string.Empty;
        return _startupManager.DeleteScheduledTaskAsync(taskPath);
    }

    private SystemHygieneActionResult HandleSetContextMenuEnabled(JsonElement p)
    {
        var entry = p.GetProperty("entry").Deserialize<ContextMenuEntry>(JsonOpts)!;
        var enabled = p.GetProperty("enabled").GetBoolean();
        return _startupManager.SetContextMenuEnabled(entry, enabled);
    }

    private SystemHygieneActionResult HandleDeleteContextMenuEntry(JsonElement p)
    {
        var entry = p.GetProperty("entry").Deserialize<ContextMenuEntry>(JsonOpts)!;
        return _startupManager.DeleteContextMenuEntry(entry);
    }

    private Task<IReadOnlyList<OrphanedTraceItem>> HandleScanOrphanedTracesAsync(JsonElement p)
    {
        var allApps = p.TryGetProperty("allApps", out var aEl)
            ? aEl.Deserialize<List<InstalledApp>>(JsonOpts) ?? []
            : [];
        return Task.Run(() => _orphanedScanner.Scan(allApps));
    }

    private async Task<RollbackTransaction> HandleCleanOrphanedTracesAsync(JsonElement p)
    {
        var items = p.GetProperty("items").Deserialize<List<OrphanedTraceItem>>(JsonOpts) ?? [];
        var rp = p.TryGetProperty("createRestorePoint", out var rpEl) && rpEl.GetBoolean();

        var leftoverItems = items.Select(item => new LeftoverItem
        {
            Id = item.Id,
            Kind = item.Kind == "BrokenRegistryEntry" ? LeftoverKind.RegistryKey : LeftoverKind.Directory,
            TargetPath = item.TargetPath,
            Risk = item.Confidence,
            ConfidenceScore = item.Confidence == RiskTier.Safe ? 90 : 65,
            Reason = item.Reason,
            SizeBytes = item.SizeBytes
        }).ToList();

        var syntheticApp = new InstalledApp
        {
            Id = $"OrphanCleanup:{Guid.NewGuid():N}",
            DisplayName = $"Orphaned Traces ({leftoverItems.Count} item(s))",
            Publisher = "Nulvix Hygiene",
            Source = AppSource.Win32UserRegistry
        };

        if (IsAdministrator())
            return CleanLeftoversInProcess(syntheticApp, leftoverItems, rp, false);

        try
        {
            return await _helper.InvokeElevatedAsync<CleanLeftoversPayload, RollbackTransaction>(
                "CleanLeftovers",
                new CleanLeftoversPayload(syntheticApp, leftoverItems, rp, false));
        }
        catch (Exception ex)
        {
            Log($"Elevated helper failed during orphan cleanup ({ex.Message}), falling back to in-process.");
            return CleanLeftoversInProcess(syntheticApp, leftoverItems, rp, false);
        }
    }

    private Task<HunterTargetInfo?> HandleLaunchHunterModeAsync(JsonElement p)
    {
        var allApps = p.TryGetProperty("allApps", out var aEl)
            ? aEl.Deserialize<List<InstalledApp>>(JsonOpts) ?? []
            : [];

        var tcs = new TaskCompletionSource<HunterTargetInfo?>();
        BeginInvoke(() =>
        {
            var prevState = WindowState;
            try
            {
                WindowState = FormWindowState.Minimized;
                using var overlay = new HunterOverlayForm(allApps);
                var dr = overlay.ShowDialog();
                tcs.TrySetResult(dr == DialogResult.OK ? overlay.CapturedTarget : null);
            }
            catch (Exception ex)
            {
                Log($"Hunter mode error: {ex}");
                tcs.TrySetResult(null);
            }
            finally
            {
                WindowState = prevState == FormWindowState.Minimized ? FormWindowState.Normal : prevState;
                Activate();
            }
        });
        return tcs.Task;
    }

    private static SystemHygieneActionResult HandleTerminateHunterProcess(JsonElement p)
    {
        var pid = p.GetProperty("processId").GetInt32();
        var procName = p.TryGetProperty("processName", out var nEl) ? nEl.GetString() ?? string.Empty : string.Empty;

        if (SafetyGuard.IsCriticalProcess(procName))
            return new SystemHygieneActionResult { Succeeded = false, Error = $"Protected critical Windows process '{procName}' cannot be terminated." };

        try
        {
            using var proc = System.Diagnostics.Process.GetProcessById(pid);
            if (SafetyGuard.IsCriticalProcess(proc.ProcessName))
                return new SystemHygieneActionResult { Succeeded = false, Error = $"Protected critical Windows process '{proc.ProcessName}' cannot be terminated." };

            proc.Kill(entireProcessTree: true);
            return new SystemHygieneActionResult { Succeeded = true, Message = $"Terminated '{proc.ProcessName}' (PID {pid})." };
        }
        catch (Exception ex)
        {
            return new SystemHygieneActionResult { Succeeded = false, Error = ex.Message };
        }
    }

    private static bool HandleOpenPathInExplorer(JsonElement p)
    {
        var path = p.GetProperty("path").GetString();
        if (string.IsNullOrWhiteSpace(path)) return false;
        try
        {
            if (File.Exists(path))
            {
                System.Diagnostics.Process.Start("explorer.exe", $"/select,\"{path}\"");
                return true;
            }
            if (Directory.Exists(path))
            {
                System.Diagnostics.Process.Start("explorer.exe", $"\"{path}\"");
                return true;
            }
            return false;
        }
        catch
        {
            return false;
        }
    }

    private IReadOnlyList<DebloatPresetItem> HandleGetDebloatPresets(JsonElement p)
    {
        var allApps = p.ValueKind == JsonValueKind.Object && p.TryGetProperty("allApps", out var el)
            ? el.Deserialize<List<InstalledApp>>(JsonOpts) ?? []
            : [];
        return _debloatPresets.EvaluatePresets(allApps);
    }

    private ExportAppListResult HandleExportAppList(JsonElement p)
    {
        var apps = p.ValueKind == JsonValueKind.Object && p.TryGetProperty("apps", out var appsEl)
            ? appsEl.Deserialize<List<InstalledApp>>(JsonOpts) ?? []
            : [];
        var format = p.ValueKind == JsonValueKind.Object && p.TryGetProperty("format", out var fmtEl)
            ? (fmtEl.GetString() ?? "json").Trim().ToLowerInvariant()
            : "json";

        if (format is not ("json" or "csv" or "winget")) format = "json";

        var ext = format == "csv" ? "csv" : "json";
        var defaultName = format == "winget"
            ? $"nulvix-winget-export.{ext}"
            : $"nulvix-installed-apps.{ext}";

        using var dlg = new SaveFileDialog
        {
            Title = "Export Installed Applications",
            FileName = defaultName,
            Filter = format == "csv"
                ? "CSV Files (*.csv)|*.csv|All Files (*.*)|*.*"
                : "JSON Files (*.json)|*.json|All Files (*.*)|*.*",
            DefaultExt = ext,
            OverwritePrompt = true
        };

        if (dlg.ShowDialog(this) != DialogResult.OK || string.IsNullOrWhiteSpace(dlg.FileName))
        {
            return new ExportAppListResult(Saved: false, Path: null, Format: format, AppCount: apps.Count);
        }

        var content = NulvixCliParser.FormatAppExport(apps, format);
        File.WriteAllText(dlg.FileName, content, new System.Text.UTF8Encoding(encoderShouldEmitUTF8Identifier: false));
        return new ExportAppListResult(Saved: true, Path: dlg.FileName, Format: format, AppCount: apps.Count);
    }

    private BinaryTrustInfo HandleInspectAppTrust(JsonElement p)
    {
        var app = p.GetProperty("app").Deserialize<InstalledApp>(JsonOpts)!;
        return Nulvix.Core.Security.BinaryTrustInspector.InspectApp(app);
    }

    private ShellIntegrationStatus HandleSetShellIntegrationEnabled(JsonElement p)
    {
        var enabled = p.TryGetProperty("enabled", out var enEl) && enEl.GetBoolean();
        return _shellIntegration.SetEnabled(enabled, Environment.ProcessPath);
    }

    private Task<RollbackTransaction> HandleCleanSafeHygieneAsync(JsonElement p)
    {
        var items = p.GetProperty("items").Deserialize<List<SafeHygieneItem>>(JsonOpts) ?? [];
        var createRestore = p.TryGetProperty("createRestorePoint", out var rpEl) && rpEl.GetBoolean();

        return Task.Run(() => _safeHygiene.Clean(items, _rollback, createRestore));
    }

    private ShellLaunchContext HandleGetLaunchContext()
    {
        var ctx = new ShellLaunchContext(_initialShellMode, _initialShellTarget);
        _initialShellMode = null;
        _initialShellTarget = null;
        return ctx;
    }

    private void PostEvent(string eventName, object? data)
    {
        var envelope = new Dictionary<string, object?>
        {
            ["event"] = eventName,
            ["data"] = data
        };
        var payload = JsonSerializer.Serialize(envelope, JsonOpts);
        if (InvokeRequired)
        {
            BeginInvoke(() => _webView.CoreWebView2.PostWebMessageAsJson(payload));
        }
        else
        {
            _webView.CoreWebView2.PostWebMessageAsJson(payload);
        }
    }

    private void PostReply(string? id, bool ok, object? result, string? error)
    {
        if (id is null) return;
        var envelope = new Dictionary<string, object?>
        {
            ["id"] = id,
            ["ok"] = ok,
            ["result"] = result,
            ["error"] = error
        };
        var payload = JsonSerializer.Serialize(envelope, JsonOpts);
        BeginInvoke(() => _webView.CoreWebView2.PostWebMessageAsJson(payload));
    }
}
