using System.Diagnostics;
using System.Net;
using System.Reflection;
using System.Text.Json;
using System.Text.RegularExpressions;
using Nulvix.Core.Models;

namespace Nulvix.Core.Updates;

/// <summary>
/// Checks GitHub Releases for newer versions of Nulvix Uninstaller,
/// falls back cleanly when the GitHub REST API is rate-limited,
/// and securely downloads & launches the verified Setup installer.
/// </summary>
public sealed class AppUpdateService
{
    public const string RepoOwner = "resanul";
    public const string RepoName = "Nulvix";
    public const string LatestApiUrl = $"https://api.github.com/repos/{RepoOwner}/{RepoName}/releases/latest";
    public const string LatestWebUrl = $"https://github.com/{RepoOwner}/{RepoName}/releases/latest";

    private static readonly HttpClient SharedHttp = CreateHttpClient();

    private static HttpClient CreateHttpClient()
    {
        var handler = new HttpClientHandler { AllowAutoRedirect = true };
        var client = new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(15) };
        client.DefaultRequestHeaders.UserAgent.ParseAdd("Nulvix-Updater/1.0");
        client.DefaultRequestHeaders.Accept.ParseAdd("application/vnd.github+json");
        return client;
    }

    public static string GetCurrentVersion(Assembly? appAssembly = null)
    {
        var target = appAssembly ?? Assembly.GetEntryAssembly() ?? typeof(AppUpdateService).Assembly;
        var infoVer = target.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion;
        if (!string.IsNullOrWhiteSpace(infoVer))
        {
            var clean = NormalizeVersionString(infoVer);
            if (!string.IsNullOrEmpty(clean)) return clean;
        }

        var v = target.GetName().Version;
        return v is not null ? $"{v.Major}.{v.Minor}.{Math.Max(0, v.Build)}" : "1.1.0";
    }

    public static string NormalizeVersionString(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return string.Empty;
        var trimmed = raw.Trim();
        if (trimmed.StartsWith("v", StringComparison.OrdinalIgnoreCase))
        {
            trimmed = trimmed[1..];
        }
        var plusIdx = trimmed.IndexOf('+');
        if (plusIdx >= 0) trimmed = trimmed[..plusIdx];
        var dashIdx = trimmed.IndexOf('-');
        if (dashIdx >= 0) trimmed = trimmed[..dashIdx];
        return trimmed.Trim();
    }

    /// <summary>
    /// Returns negative if current &lt; latest, 0 if equal, positive if current &gt; latest.
    /// </summary>
    public static int CompareVersions(string currentVersion, string latestVersion)
    {
        var a = ParseParts(NormalizeVersionString(currentVersion));
        var b = ParseParts(NormalizeVersionString(latestVersion));
        var len = Math.Max(a.Length, b.Length);
        for (var i = 0; i < len; i++)
        {
            var va = i < a.Length ? a[i] : 0;
            var vb = i < b.Length ? b[i] : 0;
            if (va != vb) return va.CompareTo(vb);
        }
        return 0;
    }

    private static int[] ParseParts(string version)
    {
        if (string.IsNullOrWhiteSpace(version)) return [0, 0, 0];
        var segs = version.Split('.', StringSplitOptions.RemoveEmptyEntries);
        var nums = new int[segs.Length];
        for (var i = 0; i < segs.Length; i++)
        {
            nums[i] = int.TryParse(segs[i], out var val) ? val : 0;
        }
        return nums;
    }

    public static bool IsTrustedDownloadUrl(string? url)
    {
        if (string.IsNullOrWhiteSpace(url)) return false;
        if (!Uri.TryCreate(url, UriKind.Absolute, out var uri)) return false;
        if (!string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase)) return false;

        var host = uri.Host.ToLowerInvariant();
        if (host == "github.com")
        {
            return uri.AbsolutePath.StartsWith($"/{RepoOwner}/{RepoName}/releases/download/", StringComparison.OrdinalIgnoreCase);
        }

        return host == "objects.githubusercontent.com"
            || host == "release-assets.githubusercontent.com"
            || host == "github-releases.githubusercontent.com";
    }

    public static UpdateInfo ParseReleaseFromApiJson(string json, string currentVersion)
    {
        using var doc = JsonDocument.Parse(json);
        var root = doc.RootElement;

        var tagName = root.TryGetProperty("tag_name", out var tagEl) ? tagEl.GetString() ?? string.Empty : string.Empty;
        var htmlUrl = root.TryGetProperty("html_url", out var urlEl) ? urlEl.GetString() ?? LatestWebUrl : LatestWebUrl;
        var body = root.TryGetProperty("body", out var bodyEl) ? bodyEl.GetString() : null;
        var publishedAt = root.TryGetProperty("published_at", out var pubEl) ? pubEl.GetString() : null;

        string? setupUrl = null;
        string? setupName = null;
        long setupSize = 0;

        if (root.TryGetProperty("assets", out var assetsEl) && assetsEl.ValueKind == JsonValueKind.Array)
        {
            foreach (var asset in assetsEl.EnumerateArray())
            {
                var name = asset.TryGetProperty("name", out var nEl) ? nEl.GetString() ?? string.Empty : string.Empty;
                var dl = asset.TryGetProperty("browser_download_url", out var dEl) ? dEl.GetString() : null;
                var size = asset.TryGetProperty("size", out var sEl) && sEl.TryGetInt64(out var s) ? s : 0;

                if (name.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) &&
                    name.Contains("Setup", StringComparison.OrdinalIgnoreCase))
                {
                    setupUrl = dl;
                    setupName = name;
                    setupSize = size;
                    break;
                }
            }
        }

        var latestVersion = NormalizeVersionString(tagName);
        if (string.IsNullOrEmpty(latestVersion)) latestVersion = NormalizeVersionString(currentVersion);
        var updateAvailable = CompareVersions(currentVersion, latestVersion) < 0;

        return new UpdateInfo
        {
            CurrentVersion = NormalizeVersionString(currentVersion),
            LatestVersion = latestVersion,
            UpdateAvailable = updateAvailable,
            ReleaseTag = string.IsNullOrWhiteSpace(tagName) ? $"v{latestVersion}" : tagName,
            ReleaseUrl = htmlUrl,
            DownloadUrl = setupUrl,
            InstallerFileName = setupName,
            InstallerSizeBytes = setupSize,
            ReleaseNotes = body,
            PublishedAt = publishedAt,
            CheckedAtUtc = DateTime.UtcNow,
            Error = null
        };
    }

    public static string? ExtractTagFromReleaseUrl(string? finalUrl)
    {
        if (string.IsNullOrWhiteSpace(finalUrl)) return null;
        var match = Regex.Match(finalUrl, @"/releases/tag/([^/?#]+)", RegexOptions.IgnoreCase);
        return match.Success ? Uri.UnescapeDataString(match.Groups[1].Value) : null;
    }

    public async Task<UpdateInfo> CheckForUpdatesAsync(Assembly? appAssembly = null, CancellationToken ct = default)
    {
        var currentVersion = GetCurrentVersion(appAssembly);

        try
        {
            using var apiReq = new HttpRequestMessage(HttpMethod.Get, LatestApiUrl);
            using var apiResp = await SharedHttp.SendAsync(apiReq, ct);

            if (apiResp.IsSuccessStatusCode)
            {
                var json = await apiResp.Content.ReadAsStringAsync(ct);
                return ParseReleaseFromApiJson(json, currentVersion);
            }

            // Fallback to GitHub Web release redirect when REST API is rate-limited (403/429)
            return await CheckViaWebFallbackAsync(currentVersion, ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            try
            {
                return await CheckViaWebFallbackAsync(currentVersion, ct);
            }
            catch
            {
                return new UpdateInfo
                {
                    CurrentVersion = currentVersion,
                    LatestVersion = currentVersion,
                    UpdateAvailable = false,
                    ReleaseTag = $"v{currentVersion}",
                    ReleaseUrl = LatestWebUrl,
                    CheckedAtUtc = DateTime.UtcNow,
                    Error = $"Unable to check for updates: {ex.Message}"
                };
            }
        }
    }

    public static string? ExtractReleaseNotesFromReleaseHtml(string? html)
    {
        if (string.IsNullOrWhiteSpace(html)) return null;

        var bodyMatch = Regex.Match(
            html,
            @"<div\b[^>]*data-test-selector=[""']body-content[""'][^>]*>(.*?)</div>\s*</div>",
            RegexOptions.IgnoreCase | RegexOptions.Singleline);
        if (!bodyMatch.Success)
        {
            bodyMatch = Regex.Match(
                html,
                @"<div\b[^>]*class=[""'][^""']*markdown-body[^""']*[""'][^>]*>(.*?)</div>",
                RegexOptions.IgnoreCase | RegexOptions.Singleline);
        }
        if (!bodyMatch.Success) return null;

        var raw = bodyMatch.Groups[1].Value;
        raw = Regex.Replace(raw, @"<li[^>]*>", "\n- ", RegexOptions.IgnoreCase);
        raw = Regex.Replace(raw, @"</(?:p|div|h[1-6]|ul|ol|li)>|<br\s*/?>", "\n", RegexOptions.IgnoreCase);
        raw = Regex.Replace(raw, @"<[^>]+>", string.Empty);
        var decoded = WebUtility.HtmlDecode(raw);
        var lines = decoded
            .Split('\n')
            .Select(line => Regex.Replace(line, @"[ \t]+", " ").Trim())
            .Where(line => !string.IsNullOrWhiteSpace(line));

        var formatted = string.Join("\n", lines);
        return string.IsNullOrWhiteSpace(formatted) ? null : formatted;
    }

    private static async Task<UpdateInfo> CheckViaWebFallbackAsync(string currentVersion, CancellationToken ct)
    {
        using var webResp = await SharedHttp.GetAsync(LatestWebUrl, HttpCompletionOption.ResponseContentRead, ct);
        webResp.EnsureSuccessStatusCode();

        var finalUrl = webResp.RequestMessage?.RequestUri?.ToString() ?? LatestWebUrl;
        var tag = ExtractTagFromReleaseUrl(finalUrl);
        if (string.IsNullOrWhiteSpace(tag))
        {
            throw new InvalidOperationException("Could not resolve latest release tag from GitHub.");
        }

        string? releaseNotes = null;
        try
        {
            var releaseHtml = await webResp.Content.ReadAsStringAsync(ct);
            releaseNotes = ExtractReleaseNotesFromReleaseHtml(releaseHtml);
        }
        catch
        {
            // Keep release check functional if HTML body parse fails
        }

        var latestVersion = NormalizeVersionString(tag);
        string? setupUrl = $"https://github.com/{RepoOwner}/{RepoName}/releases/download/{tag}/Nulvix-Setup-{tag}.exe";
        string? setupName = $"Nulvix-Setup-{tag}.exe";

        try
        {
            var assetsPage = await SharedHttp.GetStringAsync(
                $"https://github.com/{RepoOwner}/{RepoName}/releases/expanded_assets/{Uri.EscapeDataString(tag)}",
                ct);
            var assetMatch = Regex.Match(
                assetsPage,
                @"href=""(/[^""]+/releases/download/[^""]+/Nulvix-Setup-[^""]+\.exe)""",
                RegexOptions.IgnoreCase);
            if (assetMatch.Success)
            {
                setupUrl = "https://github.com" + assetMatch.Groups[1].Value;
                setupName = Path.GetFileName(setupUrl);
            }
        }
        catch
        {
            // Keep canonical predicted Setup EXE URL if expanded_assets fetch fails
        }

        return new UpdateInfo
        {
            CurrentVersion = currentVersion,
            LatestVersion = latestVersion,
            UpdateAvailable = CompareVersions(currentVersion, latestVersion) < 0,
            ReleaseTag = tag,
            ReleaseUrl = finalUrl,
            DownloadUrl = setupUrl,
            InstallerFileName = setupName,
            InstallerSizeBytes = 0,
            ReleaseNotes = releaseNotes,
            PublishedAt = null,
            CheckedAtUtc = DateTime.UtcNow,
            Error = null
        };
    }

    public static async Task CopyStreamWithProgressAsync(
        Stream source,
        Stream destination,
        long totalBytes,
        IProgress<UpdateDownloadProgress>? progress = null,
        CancellationToken ct = default)
    {
        var buffer = new byte[81920];
        long totalRead = 0;
        var lastReportTick = Environment.TickCount64;
        var lastReportedPercent = -1.0;

        progress?.Report(new UpdateDownloadProgress
        {
            BytesReceived = 0,
            TotalBytes = totalBytes,
            Percent = 0,
            Stage = "downloading"
        });

        while (true)
        {
            var bytesRead = await source.ReadAsync(buffer.AsMemory(), ct);
            if (bytesRead <= 0) break;

            await destination.WriteAsync(buffer.AsMemory(0, bytesRead), ct);
            totalRead += bytesRead;

            var now = Environment.TickCount64;
            var pct = totalBytes > 0
                ? Math.Round(Math.Min(100.0, totalRead * 100.0 / totalBytes), 1)
                : 0.0;

            if (now - lastReportTick >= 100 || pct - lastReportedPercent >= 1.0)
            {
                lastReportTick = now;
                lastReportedPercent = pct;
                progress?.Report(new UpdateDownloadProgress
                {
                    BytesReceived = totalRead,
                    TotalBytes = totalBytes,
                    Percent = pct,
                    Stage = "downloading"
                });
            }
        }

        progress?.Report(new UpdateDownloadProgress
        {
            BytesReceived = totalRead,
            TotalBytes = totalBytes > 0 ? totalBytes : totalRead,
            Percent = 100,
            Stage = "downloading"
        });
    }

    public async Task<UpdateInstallResult> DownloadAndLaunchInstallerAsync(
        string downloadUrl,
        string? installerFileName = null,
        IProgress<UpdateDownloadProgress>? progress = null,
        CancellationToken ct = default)
    {
        if (!IsTrustedDownloadUrl(downloadUrl))
        {
            return new UpdateInstallResult
            {
                Started = false,
                Error = "Untrusted update download URL rejected by security policy."
            };
        }

        try
        {
            var updateDir = Path.Combine(Path.GetTempPath(), "Nulvix-Updates");
            Directory.CreateDirectory(updateDir);

            var fileName = string.IsNullOrWhiteSpace(installerFileName)
                ? Path.GetFileName(new Uri(downloadUrl).AbsolutePath)
                : Path.GetFileName(installerFileName);
            if (string.IsNullOrWhiteSpace(fileName) || !fileName.EndsWith(".exe", StringComparison.OrdinalIgnoreCase))
            {
                fileName = "Nulvix-Setup-Update.exe";
            }

            var targetPath = Path.Combine(updateDir, fileName);
            var tempPart = targetPath + ".downloading";
            long reportedTotal = 0;

            progress?.Report(new UpdateDownloadProgress
            {
                BytesReceived = 0,
                TotalBytes = 0,
                Percent = 0,
                Stage = "connecting"
            });

            using (var dlClient = new HttpClient(new HttpClientHandler { AllowAutoRedirect = true })
            {
                Timeout = TimeSpan.FromMinutes(10)
            })
            {
                dlClient.DefaultRequestHeaders.UserAgent.ParseAdd("Nulvix-Updater/1.0");
                using var resp = await dlClient.GetAsync(downloadUrl, HttpCompletionOption.ResponseHeadersRead, ct);
                resp.EnsureSuccessStatusCode();

                reportedTotal = resp.Content.Headers.ContentLength ?? 0;

                await using var netStream = await resp.Content.ReadAsStreamAsync(ct);
                await using var fileStream = new FileStream(tempPart, FileMode.Create, FileAccess.Write, FileShare.None, 81920, useAsync: true);
                await CopyStreamWithProgressAsync(netStream, fileStream, reportedTotal, progress, ct);
            }

            progress?.Report(new UpdateDownloadProgress
            {
                BytesReceived = reportedTotal,
                TotalBytes = reportedTotal,
                Percent = 100,
                Stage = "verifying"
            });

            var info = new FileInfo(tempPart);
            if (!info.Exists || info.Length < 1024 * 1024)
            {
                try { File.Delete(tempPart); } catch { }
                return new UpdateInstallResult
                {
                    Started = false,
                    Error = "Downloaded update file is incomplete or invalid."
                };
            }

            // Verify Windows PE 'MZ' header magic bytes
            await using (var verifyFs = File.OpenRead(tempPart))
            {
                var header = new byte[2];
                var read = await verifyFs.ReadAsync(header.AsMemory(0, 2), ct);
                if (read < 2 || header[0] != 0x4D || header[1] != 0x5A)
                {
                    verifyFs.Close();
                    try { File.Delete(tempPart); } catch { }
                    return new UpdateInstallResult
                    {
                        Started = false,
                        Error = "Downloaded update file is not a valid Windows executable."
                    };
                }
            }

            File.Move(tempPart, targetPath, overwrite: true);

            progress?.Report(new UpdateDownloadProgress
            {
                BytesReceived = info.Length,
                TotalBytes = info.Length,
                Percent = 100,
                Stage = "launching"
            });

            Process.Start(new ProcessStartInfo
            {
                FileName = targetPath,
                UseShellExecute = true
            });

            return new UpdateInstallResult
            {
                Started = true,
                InstallerPath = targetPath,
                Error = null
            };
        }
        catch (Exception ex)
        {
            return new UpdateInstallResult
            {
                Started = false,
                Error = $"Failed to download or launch update: {ex.Message}"
            };
        }
    }
}
