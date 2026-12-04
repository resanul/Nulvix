using System.Drawing;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using Nulvix.Linux.Core.Cli;
using Nulvix.Linux.Core.Ipc;
using Photino.NET;

namespace Nulvix.Linux.App;

internal static class Program
{
    private static readonly string[] CliFlags =
    [
        "--cli", "-h", "--help", "-v", "--version", "--distro", "--list", "--export",
        "--scan-leftovers", "--uninstall", "--quarantine-list", "--quarantine-restore",
        "--startup-list", "--extensions-list", "--who-locks"
    ];

    [STAThread]
    private static async Task<int> Main(string[] args)
    {
        if (args.Length > 0 && CliFlags.Any(f => args[0].Equals(f, StringComparison.Ordinal) || args[0].StartsWith(f + "=", StringComparison.Ordinal)))
        {
            var forwarded = args[0] == "--cli" ? args[1..] : args;
            return await LinuxCliRunner.RunAsync(forwarded).ConfigureAwait(false);
        }

        var wwwroot = ResolveWwwRoot();
        var indexHtml = Path.Combine(wwwroot, "index.html");
        if (!File.Exists(indexHtml))
        {
            Console.Error.WriteLine($"Error: UI bundle not found at '{indexHtml}'. Run Vite build or use 'nulvix-cli --help'.");
            return 1;
        }

        var uiHash = ComputeFileSha256(indexHtml);
        var dispatcher = new LinuxUiIpcDispatcher(embeddedUiSha256: uiHash);

        using var cts = new CancellationTokenSource();
        var port = FindFreeLoopbackPort();
        using var server = StartStaticUiServer(wwwroot, port, cts.Token);
        var baseUrl = $"http://127.0.0.1:{port}/index.html";

        var window = new PhotinoWindow()
            .SetTitle("Nulvix Uninstaller — Linux")
            .SetUseOsDefaultSize(false)
            .SetSize(new Size(1280, 820))
            .SetMinWidth(920)
            .SetMinHeight(620)
            .Center()
            .SetResizable(true)
            .RegisterWebMessageReceivedHandler((sender, message) =>
            {
                if (sender is not PhotinoWindow win)
                {
                    return;
                }

                _ = Task.Run(async () =>
                {
                    var reply = await dispatcher.DispatchAsync(message, cts.Token).ConfigureAwait(false);
                    win.SendWebMessage(reply);
                });
            })
            .Load(baseUrl);

        window.WaitForClose();
        cts.Cancel();
        return 0;
    }

    private static string ResolveWwwRoot()
    {
        var baseCandidate = Path.Combine(AppContext.BaseDirectory, "wwwroot");
        if (Directory.Exists(baseCandidate))
        {
            return baseCandidate;
        }

        var optCandidate = "/opt/nulvix/wwwroot";
        if (Directory.Exists(optCandidate))
        {
            return optCandidate;
        }

        return baseCandidate;
    }

    private static string ComputeFileSha256(string path)
    {
        using var sha = SHA256.Create();
        using var stream = File.OpenRead(path);
        return Convert.ToHexString(sha.ComputeHash(stream)).ToLowerInvariant();
    }

    private static int FindFreeLoopbackPort()
    {
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        var port = ((IPEndPoint)listener.LocalEndpoint).Port;
        listener.Stop();
        return port;
    }

    private static HttpListener StartStaticUiServer(string wwwroot, int port, CancellationToken ct)
    {
        var rootFull = Path.GetFullPath(wwwroot);
        var listener = new HttpListener();
        listener.Prefixes.Add($"http://127.0.0.1:{port}/");
        listener.Start();

        _ = Task.Run(async () =>
        {
            while (!ct.IsCancellationRequested)
            {
                HttpListenerContext? ctx = null;
                try
                {
                    ctx = await listener.GetContextAsync().ConfigureAwait(false);
                    var relPath = (ctx.Request.Url?.AbsolutePath ?? "/index.html").TrimStart('/');
                    if (string.IsNullOrEmpty(relPath))
                    {
                        relPath = "index.html";
                    }

                    var candidate = Path.GetFullPath(Path.Combine(rootFull, relPath));
                    if (!candidate.StartsWith(rootFull, StringComparison.Ordinal) || !File.Exists(candidate))
                    {
                        candidate = Path.Combine(rootFull, "index.html");
                    }

                    var bytes = await File.ReadAllBytesAsync(candidate, ct).ConfigureAwait(false);
                    ctx.Response.ContentType = GetMimeType(candidate);
                    ctx.Response.ContentLength64 = bytes.Length;
                    await ctx.Response.OutputStream.WriteAsync(bytes, ct).ConfigureAwait(false);
                    ctx.Response.OutputStream.Close();
                }
                catch when (ct.IsCancellationRequested)
                {
                    break;
                }
                catch
                {
                    try { ctx?.Response.Abort(); } catch { }
                }
            }
        }, ct);

        return listener;
    }

    private static string GetMimeType(string filePath) => Path.GetExtension(filePath).ToLowerInvariant() switch
    {
        ".html" => "text/html; charset=utf-8",
        ".js" or ".mjs" => "application/javascript; charset=utf-8",
        ".css" => "text/css; charset=utf-8",
        ".svg" => "image/svg+xml",
        ".png" => "image/png",
        ".webp" => "image/webp",
        ".woff2" => "font/woff2",
        ".json" => "application/json; charset=utf-8",
        _ => "application/octet-stream"
    };
}
