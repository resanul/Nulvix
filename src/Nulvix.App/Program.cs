using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Security;
using System.Text;
using System.Text.Json;
using Nulvix.Core.Cli;
using Nulvix.Core.Discovery;
using Nulvix.Core.Installers;
using Nulvix.Core.Platform;
using Nulvix.Core.Queue;
using Nulvix.Core.Rollback;
using Nulvix.Core.Safety;
using Nulvix.Core.Scanner;
using Nulvix.Core.Security;
using Nulvix.Core.Storage;
using Nulvix.Core.Unlocker;

namespace Nulvix.App;

internal static class Program
{
    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

    [DllImport("kernel32.dll")]
    private static extern bool AttachConsole(int dwProcessId);

    private const int SW_RESTORE = 9;
    private const int ATTACH_PARENT_PROCESS = -1;

    [STAThread]
    private static void Main(string[] args)
    {
        var cli = NulvixCliParser.Parse(args);
        if (cli.Command != NulvixCliCommand.None)
        {
            AttachConsole(ATTACH_PARENT_PROCESS);
            var exitCode = RunHeadlessCliAsync(cli).GetAwaiter().GetResult();
            Environment.ExitCode = exitCode;
            return;
        }

        var isSmokeTest = args.Any(a => a.Equals("--smoke-test", StringComparison.OrdinalIgnoreCase));
        string? shellMode = null;
        string? shellTarget = null;
        for (int i = 0; i < args.Length - 1; i++)
        {
            if (args[i].Equals("--shell-unlock", StringComparison.OrdinalIgnoreCase))
            {
                shellMode = "unlock";
                shellTarget = args[i + 1];
                break;
            }
            if (args[i].Equals("--shell-uninstall", StringComparison.OrdinalIgnoreCase))
            {
                shellMode = "uninstall";
                shellTarget = args[i + 1];
                break;
            }
        }

        Mutex? mutex = null;
        if (!isSmokeTest)
        {
            mutex = new Mutex(initiallyOwned: true, @"Local\Nulvix.Uninstaller.SingleInstance", out var createdNew);
            if (!createdNew)
            {
                BringExistingInstanceToFront();
                mutex.Dispose();
                return;
            }
        }

        try
        {
            ApplicationConfiguration.Initialize();

            try
            {
                IntegrityGuard.EnforceApplicationIntegrity(typeof(Program).Assembly);
            }
            catch (SecurityException secEx)
            {
                MainForm.Log($"SECURITY BLOCK: {secEx.Message}");
                MessageBox.Show(
                    secEx.Message,
                    "Nulvix Integrity Protection",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Stop);
                return;
            }

            Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
            Application.ThreadException += (_, exArgs) =>
            {
                MainForm.Log($"ThreadException: {exArgs.Exception}");
                MessageBox.Show(
                    $"Unexpected UI error:\n\n{exArgs.Exception.Message}",
                    "Nulvix Uninstaller",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error);
            };
            Application.Run(new MainForm(isSmokeTest, shellMode, shellTarget));
        }
        finally
        {
            mutex?.Dispose();
        }
    }

    private static bool BringExistingInstanceToFront()
    {
        var current = Process.GetCurrentProcess();
        foreach (var proc in Process.GetProcessesByName(current.ProcessName))
        {
            if (proc.Id == current.Id) continue;
            var hwnd = proc.MainWindowHandle;
            if (hwnd != IntPtr.Zero)
            {
                ShowWindow(hwnd, SW_RESTORE);
                SetForegroundWindow(hwnd);
                return true;
            }
        }
        return false;
    }

    private static async Task<int> RunHeadlessCliAsync(NulvixCliOptions cli)
    {
        try
        {
            IntegrityGuard.EnforceApplicationIntegrity(typeof(Program).Assembly);
        }
        catch (SecurityException secEx)
        {
            Console.Error.WriteLine(secEx.Message);
            return 2;
        }

        if (cli.Command == NulvixCliCommand.Help)
        {
            Console.WriteLine("""
            Nulvix Uninstaller CLI
              Nulvix.exe --list [--json]
              Nulvix.exe --export <filePath> [--format json|csv|winget]
              Nulvix.exe --scan-orphans [--json]
              Nulvix.exe --uninstall "<pattern>" [--silent] [--clean-safe] [--json]
            """);
            return 0;
        }

        var fs = new WindowsFileSystem();
        var reg = new WindowsRegistryStore();
        var svc = new WindowsServiceInspector();
        var tasks = new WindowsScheduledTaskInspector();
        var sig = new WindowsSignatureVerifier();
        var rp = new WindowsRestorePointProvider();
        var procRunner = new WindowsProcessRunner();
        var manifests = new ManifestStore();
        var safety = new SafetyGuard(sig, fs);
        var discovery = new AppDiscoveryService(reg, fs, procRunner);
        var scanner = new LeftoverScanner(fs, reg, svc, tasks, safety);
        var orphaned = new OrphanedTracesScanner(safety);
        var rollback = new RollbackEngine(fs, reg, svc, tasks, rp, safety);
        var unlocker = new WindowsLockedFileUnlocker(fs, safety);
        var runner = new NativeUninstallRunner(procRunner);

        var apps = await discovery.DiscoverAllAsync(includeSystemComponents: false, includeWingetEnrichment: true);

        switch (cli.Command)
        {
            case NulvixCliCommand.List:
            {
                if (cli.JsonOutput)
                {
                    Console.WriteLine(NulvixCliParser.FormatAppExport(apps, "json"));
                }
                else
                {
                    foreach (var a in apps)
                    {
                        Console.WriteLine($"{a.DisplayName} | {a.Version} | {a.Source} | {a.Publisher}");
                    }
                }
                return 0;
            }
            case NulvixCliCommand.Export:
            {
                var ext = cli.Format switch
                {
                    "csv" => "csv",
                    _ => "json"
                };
                var outPath = string.IsNullOrWhiteSpace(cli.ExportPath)
                    ? Path.Combine(Environment.CurrentDirectory, $"nulvix-apps.{ext}")
                    : cli.ExportPath;
                var dir = Path.GetDirectoryName(Path.GetFullPath(outPath));
                if (!string.IsNullOrWhiteSpace(dir)) Directory.CreateDirectory(dir);
                var payload = NulvixCliParser.FormatAppExport(apps, cli.Format);
                await File.WriteAllTextAsync(outPath, payload, new UTF8Encoding(encoderShouldEmitUTF8Identifier: false));
                Console.WriteLine($"Exported {apps.Count} apps ({cli.Format}) to {outPath}");
                return 0;
            }
            case NulvixCliCommand.ScanOrphans:
            {
                var items = orphaned.Scan(apps);
                if (cli.JsonOutput)
                {
                    Console.WriteLine(JsonSerializer.Serialize(items, new JsonSerializerOptions
                    {
                        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
                        WriteIndented = true
                    }));
                }
                else
                {
                    foreach (var item in items)
                    {
                        Console.WriteLine($"[{item.Confidence}] {item.Kind}: {item.DisplayName} -> {item.TargetPath}");
                    }
                }
                return 0;
            }
            case NulvixCliCommand.Uninstall:
            {
                if (string.IsNullOrWhiteSpace(cli.Pattern))
                {
                    Console.Error.WriteLine("Missing pattern. Example: Nulvix.exe --uninstall \"McAfee*\" --silent --clean-safe");
                    return 1;
                }

                var targets = apps
                    .Where(a => NulvixCliParser.MatchesWildcard(a.DisplayName, cli.Pattern) ||
                                (!string.IsNullOrWhiteSpace(a.WingetId) && NulvixCliParser.MatchesWildcard(a.WingetId, cli.Pattern)))
                    .ToList();

                if (targets.Count == 0)
                {
                    Console.WriteLine(cli.JsonOutput ? "[]" : $"No installed applications matched '{cli.Pattern}'.");
                    return 0;
                }

                var queue = new BatchUninstallQueue(runner, scanner, rollback, unlocker, rp, manifests);
                var outcomes = await queue.ExecuteBatchAsync(
                    targets,
                    apps,
                    new UninstallQueueOptions(
                        SilentMode: cli.Silent,
                        CreateRestorePointBeforeBatch: true,
                        AutoCleanSafeLeftovers: cli.CleanSafe,
                        TerminateLockingProcesses: true,
                        QueueRebootDeletionOnLock: true));

                if (cli.JsonOutput)
                {
                    Console.WriteLine(JsonSerializer.Serialize(outcomes, new JsonSerializerOptions
                    {
                        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
                        WriteIndented = true
                    }));
                }
                else
                {
                    foreach (var o in outcomes)
                    {
                        Console.WriteLine($"{o.AppName}: Native={(o.NativeUninstallSucceeded ? "OK" : "FAIL")} | Cleaned={o.LeftoversCleaned}/{o.LeftoversFound} | {o.NativeMessage}");
                    }
                }
                return outcomes.All(o => o.NativeUninstallSucceeded) ? 0 : 1;
            }
            default:
                return 0;
        }
    }
}
