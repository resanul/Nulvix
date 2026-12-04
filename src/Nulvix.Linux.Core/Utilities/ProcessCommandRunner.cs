using System.Diagnostics;
using System.Text;

namespace Nulvix.Linux.Core.Utilities;

internal sealed record ProcessCommandOutput(int ExitCode, string StdOut, string StdErr);

internal static class ProcessCommandRunner
{
    public static async Task<ProcessCommandOutput> RunAsync(
        string fileName,
        IEnumerable<string> arguments,
        CancellationToken ct = default)
    {
        var psi = new ProcessStartInfo
        {
            FileName = fileName,
            UseShellExecute = false,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            CreateNoWindow = true,
            StandardOutputEncoding = Encoding.UTF8,
            StandardErrorEncoding = Encoding.UTF8,
        };

        foreach (var arg in arguments)
        {
            psi.ArgumentList.Add(arg);
        }

        try
        {
            using var process = Process.Start(psi);
            if (process is null)
            {
                return new ProcessCommandOutput(-1, string.Empty, $"Failed to start {fileName}");
            }

            var stdOutTask = process.StandardOutput.ReadToEndAsync(ct);
            var stdErrTask = process.StandardError.ReadToEndAsync(ct);

            await process.WaitForExitAsync(ct).ConfigureAwait(false);

            var stdOut = await stdOutTask.ConfigureAwait(false);
            var stdErr = await stdErrTask.ConfigureAwait(false);
            return new ProcessCommandOutput(process.ExitCode, stdOut, stdErr);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            return new ProcessCommandOutput(-1, string.Empty, ex.Message);
        }
    }

    public static bool IsExecutableOnPath(string commandName, string? pathEnvOverride = null)
    {
        if (string.IsNullOrWhiteSpace(commandName))
        {
            return false;
        }

        if (Path.IsPathRooted(commandName))
        {
            return File.Exists(commandName);
        }

        var pathEnv = pathEnvOverride ?? Environment.GetEnvironmentVariable("PATH") ?? string.Empty;
        if (string.IsNullOrWhiteSpace(pathEnv))
        {
            return false;
        }

        foreach (var dir in pathEnv.Split(Path.PathSeparator, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            var candidate = Path.Combine(dir, commandName);
            if (File.Exists(candidate))
            {
                return true;
            }
        }

        return false;
    }

    public static string FormatCommandPreview(string fileName, IEnumerable<string> arguments)
    {
        var parts = new List<string> { EscapePreviewArg(fileName) };
        parts.AddRange(arguments.Select(EscapePreviewArg));
        return string.Join(' ', parts);
    }

    private static string EscapePreviewArg(string arg)
    {
        if (string.IsNullOrEmpty(arg))
        {
            return "\"\"";
        }

        return arg.Any(ch => char.IsWhiteSpace(ch) || ch == '"' || ch == '\'')
            ? $"\"{arg.Replace("\"", "\\\"")}\""
            : arg;
    }
}
